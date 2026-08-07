const PRIORITY_WEIGHT = { Critical: 28, High: 20, Medium: 10, Low: 3 }
const SOURCE_WEIGHT = { sanitation: 30, recall: 24, construction: 16, facility: 10 }

function asDate(value) {
  const text = String(value || '')
  const compact = text.match(/^(20\d{2})(\d{2})(\d{2})$/)
  const parsed = new Date(compact ? `${compact[1]}-${compact[2]}-${compact[3]}T12:00:00Z` : value || 0).getTime()
  return Number.isFinite(parsed) ? parsed : 0
}

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(Number(value) || 0)))
}

function recencyPoints(value, now = new Date()) {
  const timestamp = asDate(value)
  if (!timestamp) return 0
  const ageDays = Math.max(0, (now.getTime() - timestamp) / 86_400_000)
  if (ageDays <= 3) return 18
  if (ageDays <= 14) return 13
  if (ageDays <= 30) return 8
  if (ageDays <= 90) return 4
  return 0
}

function priorityFor(score) {
  if (score >= 85) return 'Critical'
  if (score >= 70) return 'High'
  if (score >= 45) return 'Medium'
  return 'Low'
}

function recommendedAction(type, record = {}) {
  if (type === 'sanitation') {
    const module = String(record.module || '').toLowerCase()
    if (['atp', 'apc', 'environmental', 'verification', 'preop'].includes(module)) {
      return 'Open corrective action, assign reclean or containment, require retest, and verify release.'
    }
    if (module === 'mss') return 'Assign recovery task, complete overdue work, and document supervisor verification.'
    if (module === 'loto') return 'Assign the open LOTO item and require authorized-person verification before release.'
    return 'Open a sanitation workflow, assign an owner, and preserve verification evidence.'
  }
  if (type === 'recall') return 'Review the official source, assess facility fit, assign an owner, and create a qualified CRM opportunity when appropriate.'
  if (type === 'construction') return 'Verify the project, identify the territory owner, create a CRM opportunity, and schedule an introductory visit.'
  return 'Assign an owner and record the next verified action.'
}

function titleFor(type, record) {
  if (type === 'recall') return record.title || `${record.firm || record.firm_name || 'Facility'} recall review`
  if (type === 'construction') return record.title || 'Construction opportunity'
  return record.title || record.task || record.finding || record.location || `${String(record.module || 'Sanitation').toUpperCase()} exception`
}

export function scoreActionSignal({ type, record = {}, now = new Date() }) {
  const existingScore = clamp(record.score, 0, 100)
  const priority = record.priority || record.severity || 'Medium'
  const source = type === 'recall' ? (record.source || 'FDA') : type === 'construction' ? (record.source || record.source_name || 'Public source') : 'Sanitation OS'
  const date = record.date || record.report_date || record.project_date || record.recordDate || record.record_date || record.updatedAt || record.updated_at || record.createdAt || record.created_at
  const severityText = `${record.status || ''} ${record.result || ''} ${record.severity || ''} ${record.priority || ''}`.toLowerCase()
  const failurePoints = type === 'sanitation' && /critical|positive|fail|failed|overdue|open|hold|exceed|out of spec|nonconform/.test(severityText) ? 18 : 0
  const businessPoints = type === 'construction' ? Math.min(12, Math.round(existingScore / 10)) : type === 'recall' ? 8 : 0
  const normalizedBase = existingScore ? Math.round(existingScore * 0.28) : 0
  const score = clamp(
    SOURCE_WEIGHT[type] + normalizedBase + (PRIORITY_WEIGHT[priority] || 8) + recencyPoints(date, now) + failurePoints + businessPoints
  )
  const sourceRecordId = String(record.sourceRecordId || record.source_record_id || record.id || '')
  const signalType = type === 'sanitation' ? String(record.module || 'sanitation').toLowerCase() : type

  return {
    id: record.signalId || `${type}:${sourceRecordId || titleFor(type, record).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)}`,
    sourceType: type,
    signalType,
    source,
    sourceRecordId,
    facilityId: record.facilityId || record.facility_id || '',
    facility: record.facility || record.facility_name || record.firm || record.firm_name || '',
    city: record.city || '',
    state: record.state || '',
    title: titleFor(type, record),
    summary: record.summary || record.reason || record.description || record.notes || `${record.status || record.result || 'Review required'}`,
    sourceUrl: record.sourceUrl || record.source_url || record.url || '',
    date: date || '',
    score,
    priority: priorityFor(score),
    status: record.actionStatus || record.action_status || 'Open',
    assignedTo: record.assignedTo || record.assigned_to || '',
    recommendation: record.recommendation || recommendedAction(type, record),
    outcome: record.outcome || '',
  }
}

function sanitationNeedsAction(record = {}) {
  const module = String(record.module || '').toLowerCase()
  const state = `${record.status || ''} ${record.result || ''} ${record.severity || ''} ${record.priority || ''}`.toLowerCase()
  const due = asDate(record.due || record.due_at)
  const overdue = module === 'mss' && due && due < Date.now() && !/complete|closed|verified/.test(state)
  return overdue || /critical|positive|fail|failed|overdue|open|hold|exceed|out of spec|nonconform/.test(state)
}

export function buildActionSignals({ recalls = [], projects = [], sanitationRecords = {}, now = new Date() } = {}) {
  const sanitation = Array.isArray(sanitationRecords)
    ? sanitationRecords
    : Object.entries(sanitationRecords || {}).flatMap(([module, records]) =>
        (Array.isArray(records) ? records : []).map(record => ({ ...record, module: record.module || module })))

  return [
    ...recalls.map(record => scoreActionSignal({ type: 'recall', record, now })),
    ...projects.map(record => scoreActionSignal({ type: 'construction', record, now })),
    ...sanitation.filter(sanitationNeedsAction).map(record => scoreActionSignal({ type: 'sanitation', record, now })),
  ].sort((a, b) => b.score - a.score || asDate(b.date) - asDate(a.date))
}

export function mergeActionState(signals = [], savedActions = []) {
  const byId = new Map((savedActions || []).map(action => [action.signalId || action.id, action]))
  return signals.map(signal => ({ ...signal, ...(byId.get(signal.id) || {}) }))
}

export function filterActionSignals(signals = [], { source = 'all', status = 'active', query = '' } = {}) {
  const needle = query.trim().toLowerCase()
  return signals.filter(signal => {
    const sourceMatch = source === 'all' || signal.sourceType === source || String(signal.source).toLowerCase() === source.toLowerCase()
    const statusMatch = status === 'all' || (status === 'active' ? !/completed|verified|dismissed|converted/i.test(signal.status) : signal.status.toLowerCase() === status.toLowerCase())
    const queryMatch = !needle || JSON.stringify(signal).toLowerCase().includes(needle)
    return sourceMatch && statusMatch && queryMatch
  })
}
