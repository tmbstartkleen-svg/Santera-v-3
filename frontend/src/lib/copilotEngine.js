import { rankFacilityOpportunities } from './opportunityEngine'
import { buildCompanyIntelligence } from './companyIntelligence'

function normalize(value) {
  return String(value ?? '').trim().toLowerCase()
}

function includesAny(text, terms) {
  return terms.some(term => text.includes(term))
}

function parseState(query) {
  const states = {
    alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO',
    connecticut: 'CT', delaware: 'DE', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID',
    illinois: 'IL', indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA',
    maine: 'ME', maryland: 'MD', massachusetts: 'MA', michigan: 'MI', minnesota: 'MN',
    mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV',
    'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY',
    'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR',
    pennsylvania: 'PA', 'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD',
    tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT', virginia: 'VA', washington: 'WA',
    'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY',
  }

  const lower = normalize(query)
  const named = Object.entries(states).find(([name]) => lower.includes(name))
  if (named) return named[1]

  const abbreviation = lower.match(/\b([a-z]{2})\b/g)?.map(item => item.toUpperCase())
    .find(item => Object.values(states).includes(item))
  return abbreviation || null
}

function parseIndustry(query) {
  const industries = ['poultry', 'beef', 'pork', 'dairy', 'bakery', 'produce', 'pet food', 'beverage', 'frozen', 'seafood']
  return industries.find(industry => normalize(query).includes(industry)) || null
}

function facilityText(facility) {
  return normalize([
    facility.name,
    facility.parent,
    facility.parent_company,
    facility.company,
    facility.city,
    facility.state,
    facility.industry,
    facility.segment,
    facility.category,
    facility.notes,
  ].filter(Boolean).join(' '))
}

function formatMoney(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Number(value || 0))
}

function actionResult({ title, summary, items = [], navigation = null, meta = {} }) {
  return { title, summary, items, navigation, meta }
}

export function runCopilotQuery({
  query,
  facilities = [],
  recalls = [],
  projects = [],
}) {
  const text = normalize(query)
  if (!text) {
    return actionResult({
      title: 'Ask Santera',
      summary: 'Ask about facilities, recalls, construction, companies, contacts, routes, or priority opportunities.',
      items: [],
    })
  }

  const ranked = rankFacilityOpportunities({ facilities, recalls, projects })
  const companies = buildCompanyIntelligence({ facilities, recalls, projects })
  const state = parseState(text)
  const industry = parseIndustry(text)

  if (includesAny(text, ['who should i call', 'what should i do', 'top opportunity', 'highest priority', 'best prospect'])) {
    const items = ranked.slice(0, 10).map(({ facility, opportunity }) => ({
      type: 'facility',
      id: facility.id,
      title: facility.name || facility.facility_name || 'Unnamed facility',
      subtitle: `${opportunity.label} · ${opportunity.recommendedAction}`,
      score: opportunity.score,
      facility,
    }))
    return actionResult({
      title: 'Highest-priority facilities',
      summary: `${items.length} facilities ranked using recall, construction, workforce, contact, relationship, and follow-up signals.`,
      items,
      navigation: 'facilities',
    })
  }

  if (includesAny(text, ['company', 'companies', 'corporate', 'account'])) {
    let filtered = companies
    const terms = text.split(/\s+/).filter(term => term.length > 3 && !['company', 'companies', 'corporate', 'account', 'show', 'find'].includes(term))
    if (terms.length) {
      const matches = companies.filter(company => terms.some(term => normalize(company.name).includes(term)))
      if (matches.length) filtered = matches
    }

    const items = filtered.slice(0, 10).map(company => ({
      type: 'company',
      title: company.name,
      subtitle: `${company.metrics.facilityCount} facilities · ${company.metrics.activeOpportunities} qualified opportunities · ${formatMoney(company.metrics.estimatedAnnualOpportunity)}`,
      score: company.metrics.averageScore,
      company,
    }))
    return actionResult({
      title: 'Corporate account intelligence',
      summary: `${items.length} corporate accounts ranked by estimated opportunity and average facility score.`,
      items,
      navigation: 'facilities',
    })
  }

  if (includesAny(text, ['recall', 'fda', 'usda'])) {
    const filtered = recalls.filter(item => {
      const recordText = normalize(JSON.stringify(item))
      if (state && normalize(item.state) !== normalize(state)) return false
      if (industry && !recordText.includes(industry)) return false
      return true
    }).slice(0, 25)

    return actionResult({
      title: 'Recall intelligence',
      summary: `${filtered.length} matching recall records${state ? ` in ${state}` : ''}${industry ? ` for ${industry}` : ''}.`,
      items: filtered.map(item => ({
        type: 'recall',
        id: item.id,
        title: item.firm || item.company || 'Recall facility',
        subtitle: `${item.source || 'Recall'} · ${item.priority || 'Medium'} · ${item.product || item.reason || ''}`,
        score: Number(item.score || 0),
        record: item,
      })),
      navigation: 'recalls',
    })
  }

  if (includesAny(text, ['construction', 'expansion', 'opening', 'project'])) {
    const filtered = projects.filter(item => {
      const recordText = normalize(JSON.stringify(item))
      if (state && !recordText.includes(normalize(state))) return false
      if (industry && !recordText.includes(industry)) return false
      return true
    }).slice(0, 25)

    return actionResult({
      title: 'Construction intelligence',
      summary: `${filtered.length} matching construction or expansion signals${state ? ` in ${state}` : ''}${industry ? ` for ${industry}` : ''}.`,
      items: filtered.map(item => ({
        type: 'project',
        id: item.id,
        title: item.title || 'Construction project',
        subtitle: `${item.stage || 'Project'} · ${item.priority || 'Medium'} · ${item.description || ''}`,
        score: Number(item.score || 0),
        record: item,
      })),
      navigation: 'construction',
    })
  }

  let filteredFacilities = ranked.filter(({ facility }) => {
    const haystack = facilityText(facility)
    if (state && normalize(facility.state) !== normalize(state)) return false
    if (industry && !haystack.includes(industry)) return false
    return true
  })

  const meaningfulTerms = text.split(/[^a-z0-9]+/).filter(term => term.length >= 3 && ![
    'show', 'find', 'facility', 'facilities', 'plant', 'plants', 'near', 'with', 'that', 'have', 'where',
    'high', 'priority', 'opportunity', 'opportunities', 'prospect', 'prospects',
  ].includes(term))

  if (meaningfulTerms.length && !state && !industry) {
    const directMatches = filteredFacilities.filter(({ facility }) => meaningfulTerms.some(term => facilityText(facility).includes(term)))
    if (directMatches.length) filteredFacilities = directMatches
  }

  if (includesAny(text, ['high priority', 'critical', 'score 80', 'score 85'])) {
    const threshold = text.includes('85') ? 85 : 70
    filteredFacilities = filteredFacilities.filter(item => item.opportunity.score >= threshold)
  }

  const items = filteredFacilities.slice(0, 25).map(({ facility, opportunity }) => ({
    type: 'facility',
    id: facility.id,
    title: facility.name || facility.facility_name || 'Unnamed facility',
    subtitle: `${facility.city || ''}${facility.city && facility.state ? ', ' : ''}${facility.state || ''} · ${opportunity.recommendedAction}`,
    score: opportunity.score,
    facility,
  }))

  return actionResult({
    title: 'Facility intelligence',
    summary: `${items.length} matching facilities${state ? ` in ${state}` : ''}${industry ? ` in ${industry}` : ''}, ranked by opportunity score.`,
    items,
    navigation: 'facilities',
    meta: { state, industry },
  })
}

export const COPILOT_EXAMPLES = [
  'Who should I call today?',
  'Show high-priority poultry plants in Kentucky',
  'Find USDA recalls in Tennessee',
  'Show construction projects in Ohio',
  'Show Tyson corporate account intelligence',
  'Find facilities with the strongest opportunity scores',
]
