export const SEARCH_ENTITY_TYPES = Object.freeze({
  FACILITY: 'facility',
  COMPANY: 'company',
  CONTACT: 'contact',
  EQUIPMENT: 'equipment',
  PRODUCTION_LINE: 'production-line',
  DOCUMENT: 'document',
  CORRECTIVE_ACTION: 'corrective-action',
  RECALL: 'recall',
  CONSTRUCTION_PROJECT: 'construction-project',
  PROPOSAL: 'proposal',
  CONTRACT: 'contract',
  WORKFLOW: 'workflow',
  NOTIFICATION: 'notification',
  TIMELINE_EVENT: 'timeline-event',
  ATP_RESULT: 'atp-result',
  ENVIRONMENTAL_RESULT: 'environmental-result',
})

const DEFAULT_FIELD_WEIGHTS = Object.freeze({
  title: 8,
  name: 8,
  code: 7,
  externalId: 7,
  companyName: 6,
  facilityName: 6,
  description: 4,
  tags: 4,
  city: 3,
  state: 3,
  industry: 3,
  status: 2,
  content: 1,
})

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tokenize(value) {
  return normalizeText(value)
    .split(' ')
    .filter(Boolean)
}

function levenshteinDistance(a, b) {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length

  const previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  const current = new Array(b.length + 1)

  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const substitutionCost = a[i - 1] === b[j - 1] ? 0 : 1
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + substitutionCost
      )
    }

    for (let j = 0; j <= b.length; j += 1) previous[j] = current[j]
  }

  return previous[b.length]
}

function fuzzySimilarity(a, b) {
  if (!a || !b) return 0
  if (a === b) return 1
  const distance = levenshteinDistance(a, b)
  return 1 - distance / Math.max(a.length, b.length)
}

function toSearchableValue(value) {
  if (Array.isArray(value)) return value.join(' ')
  if (value && typeof value === 'object') return Object.values(value).join(' ')
  return value ?? ''
}

function createDocumentKey(type, id) {
  return `${type}:${String(id)}`
}

function createSearchId() {
  return `search-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export class SearchEngine {
  constructor({ fieldWeights = DEFAULT_FIELD_WEIGHTS, maxSavedSearches = 100 } = {}) {
    this.documents = new Map()
    this.fieldWeights = { ...fieldWeights }
    this.savedSearches = []
    this.maxSavedSearches = maxSavedSearches
    this.indexedAt = null
  }

  index(document) {
    if (!document?.type) throw new Error('Search document requires a type')
    if (document.id === undefined || document.id === null) {
      throw new Error('Search document requires an id')
    }

    const fields = { ...(document.fields || {}) }
    const normalizedFields = {}
    const fieldTokens = {}

    Object.entries(fields).forEach(([field, value]) => {
      const normalized = normalizeText(toSearchableValue(value))
      normalizedFields[field] = normalized
      fieldTokens[field] = tokenize(normalized)
    })

    const indexedDocument = {
      key: createDocumentKey(document.type, document.id),
      id: document.id,
      type: document.type,
      title: document.title || fields.title || fields.name || String(document.id),
      subtitle: document.subtitle || '',
      fields,
      normalizedFields,
      fieldTokens,
      tags: document.tags || fields.tags || [],
      facilityId: document.facilityId || fields.facilityId || null,
      companyId: document.companyId || fields.companyId || null,
      module: document.module || document.type,
      severity: document.severity || fields.severity || null,
      status: document.status || fields.status || null,
      occurredAt:
        document.occurredAt || document.updatedAt || document.createdAt || fields.occurredAt || null,
      deepLink: document.deepLink || null,
      payload: document.payload || document,
      indexedAt: new Date().toISOString(),
    }

    this.documents.set(indexedDocument.key, indexedDocument)
    this.indexedAt = indexedDocument.indexedAt
    return indexedDocument
  }

  indexMany(documents = []) {
    return documents.map(document => this.index(document))
  }

  remove(type, id) {
    return this.documents.delete(createDocumentKey(type, id))
  }

  clear(type) {
    if (!type) {
      this.documents.clear()
      this.indexedAt = null
      return
    }

    for (const [key, document] of this.documents.entries()) {
      if (document.type === type) this.documents.delete(key)
    }
  }

  scoreField(query, queryTokens, field, value, tokens, fuzzy) {
    if (!value) return { score: 0, matches: [] }

    const weight = this.fieldWeights[field] || 1
    let score = 0
    const matches = []

    if (value === query) {
      score += 15 * weight
      matches.push({ field, kind: 'exact', value: query })
    } else if (value.startsWith(query)) {
      score += 10 * weight
      matches.push({ field, kind: 'prefix', value: query })
    } else if (value.includes(query)) {
      score += 7 * weight
      matches.push({ field, kind: 'contains', value: query })
    }

    queryTokens.forEach(queryToken => {
      if (tokens.includes(queryToken)) {
        score += 4 * weight
        matches.push({ field, kind: 'token', value: queryToken })
        return
      }

      const prefixMatch = tokens.find(token => token.startsWith(queryToken))
      if (prefixMatch) {
        score += 2.5 * weight
        matches.push({ field, kind: 'token-prefix', value: prefixMatch })
        return
      }

      if (fuzzy && queryToken.length >= 4) {
        let bestToken = null
        let bestSimilarity = 0

        tokens.forEach(token => {
          const similarity = fuzzySimilarity(queryToken, token)
          if (similarity > bestSimilarity) {
            bestSimilarity = similarity
            bestToken = token
          }
        })

        if (bestSimilarity >= 0.72) {
          score += bestSimilarity * 1.75 * weight
          matches.push({
            field,
            kind: 'fuzzy',
            value: bestToken,
            similarity: bestSimilarity,
          })
        }
      }
    })

    return { score, matches }
  }

  scoreDocument(document, query, queryTokens, { fuzzy = true, recencyWeight = 1 } = {}) {
    let score = 0
    const matches = []

    Object.entries(document.normalizedFields).forEach(([field, value]) => {
      const fieldResult = this.scoreField(
        query,
        queryTokens,
        field,
        value,
        document.fieldTokens[field] || [],
        fuzzy
      )

      score += fieldResult.score
      matches.push(...fieldResult.matches)
    })

    if (document.occurredAt && recencyWeight > 0) {
      const timestamp = new Date(document.occurredAt).getTime()
      if (!Number.isNaN(timestamp)) {
        const ageDays = Math.max(0, (Date.now() - timestamp) / 86400000)
        score += Math.max(0, 6 - Math.log2(ageDays + 1)) * recencyWeight
      }
    }

    if (document.severity === 'Critical') score += 5
    else if (document.severity === 'High') score += 3

    return { score, matches }
  }

  search(queryValue, options = {}) {
    const query = normalizeText(queryValue)
    const queryTokens = tokenize(query)
    const {
      types,
      modules,
      facilityIds,
      companyIds,
      statuses,
      severities,
      dateFrom,
      dateTo,
      fuzzy = true,
      recencyWeight = 1,
      limit = 50,
      offset = 0,
    } = options

    if (!query) return { query: queryValue, total: 0, results: [], facets: {} }

    const results = []

    for (const document of this.documents.values()) {
      if (types?.length && !types.includes(document.type)) continue
      if (modules?.length && !modules.includes(document.module)) continue
      if (facilityIds?.length && !facilityIds.map(String).includes(String(document.facilityId))) continue
      if (companyIds?.length && !companyIds.map(String).includes(String(document.companyId))) continue
      if (statuses?.length && !statuses.includes(document.status)) continue
      if (severities?.length && !severities.includes(document.severity)) continue

      const occurredAt = document.occurredAt ? new Date(document.occurredAt).getTime() : null
      if (dateFrom && occurredAt && occurredAt < new Date(dateFrom).getTime()) continue
      if (dateTo && occurredAt && occurredAt > new Date(dateTo).getTime()) continue

      const scored = this.scoreDocument(document, query, queryTokens, {
        fuzzy,
        recencyWeight,
      })

      if (scored.score <= 0) continue

      results.push({
        ...document,
        score: Number(scored.score.toFixed(4)),
        matches: scored.matches,
      })
    }

    results.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      const bTime = b.occurredAt ? new Date(b.occurredAt).getTime() : 0
      const aTime = a.occurredAt ? new Date(a.occurredAt).getTime() : 0
      return bTime - aTime
    })

    return {
      query: queryValue,
      total: results.length,
      results: results.slice(offset, offset + limit),
      facets: this.buildFacets(results),
    }
  }

  buildFacets(results) {
    const facets = {
      types: {},
      modules: {},
      statuses: {},
      severities: {},
      facilities: {},
      companies: {},
    }

    results.forEach(result => {
      facets.types[result.type] = (facets.types[result.type] || 0) + 1
      facets.modules[result.module] = (facets.modules[result.module] || 0) + 1
      if (result.status) facets.statuses[result.status] = (facets.statuses[result.status] || 0) + 1
      if (result.severity) {
        facets.severities[result.severity] = (facets.severities[result.severity] || 0) + 1
      }
      if (result.facilityId) {
        facets.facilities[result.facilityId] = (facets.facilities[result.facilityId] || 0) + 1
      }
      if (result.companyId) {
        facets.companies[result.companyId] = (facets.companies[result.companyId] || 0) + 1
      }
    })

    return facets
  }

  suggest(queryValue, { limit = 8, types } = {}) {
    const query = normalizeText(queryValue)
    if (!query) return []

    return this.search(query, {
      types,
      fuzzy: true,
      recencyWeight: 0.25,
      limit: limit * 3,
    }).results
      .map(result => ({
        id: result.id,
        type: result.type,
        title: result.title,
        subtitle: result.subtitle,
        deepLink: result.deepLink,
        score: result.score,
      }))
      .filter((result, index, values) => {
        const key = `${result.type}:${result.title}`
        return values.findIndex(item => `${item.type}:${item.title}` === key) === index
      })
      .slice(0, limit)
  }

  saveSearch({ name, query, filters = {}, userId = null }) {
    if (!name || !query) throw new Error('Saved search requires a name and query')

    const savedSearch = {
      id: createSearchId(),
      name,
      query,
      filters,
      userId,
      createdAt: new Date().toISOString(),
      lastRunAt: null,
    }

    this.savedSearches.unshift(savedSearch)
    if (this.savedSearches.length > this.maxSavedSearches) {
      this.savedSearches.length = this.maxSavedSearches
    }

    return savedSearch
  }

  runSavedSearch(id) {
    const savedSearch = this.savedSearches.find(item => item.id === id)
    if (!savedSearch) return null

    savedSearch.lastRunAt = new Date().toISOString()
    return {
      savedSearch,
      ...this.search(savedSearch.query, savedSearch.filters),
    }
  }

  deleteSavedSearch(id) {
    const index = this.savedSearches.findIndex(item => item.id === id)
    if (index < 0) return false
    this.savedSearches.splice(index, 1)
    return true
  }

  getSavedSearches(userId = null) {
    return this.savedSearches.filter(item => !userId || item.userId === userId)
  }

  attachEventBus(eventBus) {
    return eventBus.subscribe('*', event => {
      const payload = event.payload || {}
      const entityType = payload.searchEntityType || payload.entityType
      const entityId = payload.searchEntityId || payload.entityId || payload.id

      if (!entityType || entityId === undefined || entityId === null) return

      this.index({
        id: entityId,
        type: entityType,
        title: payload.title || payload.name || event.type,
        subtitle: payload.subtitle || '',
        fields: {
          title: payload.title || payload.name || event.type,
          description: payload.description || payload.message || '',
          status: payload.status || '',
          severity: payload.severity || payload.priority || '',
          tags: payload.tags || [],
          content: payload.content || '',
          facilityId: event.metadata?.facilityId || payload.facilityId || '',
          companyId: event.metadata?.companyId || payload.companyId || '',
        },
        facilityId: event.metadata?.facilityId || payload.facilityId,
        companyId: event.metadata?.companyId || payload.companyId,
        module: payload.module || event.metadata?.source || entityType,
        severity: payload.severity || payload.priority || null,
        status: payload.status || null,
        occurredAt: event.occurredAt,
        deepLink: payload.deepLink || null,
        payload,
      })
    })
  }

  getStats() {
    const byType = {}
    for (const document of this.documents.values()) {
      byType[document.type] = (byType[document.type] || 0) + 1
    }

    return {
      totalDocuments: this.documents.size,
      byType,
      savedSearches: this.savedSearches.length,
      indexedAt: this.indexedAt,
    }
  }
}

export function createSearchEngine(options) {
  return new SearchEngine(options)
}

export const searchEngine = createSearchEngine()
