function text(value) {
  return String(value ?? '').trim()
}

function lower(value) {
  return text(value).toLowerCase()
}

function number(value, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function stateOf(record) {
  return text(
    record?.state ??
    record?.location_state ??
    record?.state_code ??
    record?.stateCode
  ).toUpperCase()
}

function facilityName(facility) {
  return text(
    facility?.name ??
    facility?.facility_name ??
    facility?.company ??
    facility?.legal_name
  )
}

function opportunityFacilityName(opportunity) {
  return lower(opportunity?.facility ?? opportunity?.facility_name)
}

function recallName(recall) {
  return lower(recall?.firm ?? recall?.firm_name ?? recall?.company)
}

function projectText(project) {
  return lower([project?.title, project?.description, project?.company].filter(Boolean).join(' '))
}

function estimateFacilityAnnualValue(facility) {
  const employees = number(facility?.employee_count ?? facility?.employees)
  if (employees >= 1000) return 1_500_000
  if (employees >= 500) return 950_000
  if (employees >= 250) return 650_000
  if (employees >= 100) return 375_000
  return 180_000
}

function facilityMatchesSignal(facility, signalText) {
  const name = lower(facilityName(facility))
  const parent = lower(facility?.parent ?? facility?.parent_company)

  if (!signalText) return false
  if (name && (signalText.includes(name) || name.includes(signalText))) return true
  if (parent && parent.length > 3 && signalText.includes(parent)) return true

  const words = name.split(/[^a-z0-9]+/).filter(word => word.length >= 4)
  return words.length >= 2 && words.filter(word => signalText.includes(word)).length >= 2
}

function priorityWeight(priority) {
  const normalized = lower(priority)
  if (normalized === 'critical') return 4
  if (normalized === 'high') return 3
  if (normalized === 'medium') return 2
  return 1
}

export function buildTerritorySummaries({
  facilities = [],
  recalls = [],
  projects = [],
  opportunities = [],
} = {}) {
  const summaries = new Map()

  function get(state) {
    const key = text(state || 'Unknown').toUpperCase() || 'Unknown'
    if (!summaries.has(key)) {
      summaries.set(key, {
        state: key,
        facilities: [],
        recalls: [],
        projects: [],
        opportunities: [],
        estimatedWhitespace: 0,
        annualPipeline: 0,
        weightedPipeline: 0,
        score: 0,
        nextAction: 'Build territory facility coverage and qualify priority accounts.',
      })
    }
    return summaries.get(key)
  }

  facilities.forEach(facility => {
    const summary = get(stateOf(facility))
    summary.facilities.push(facility)
    summary.estimatedWhitespace += estimateFacilityAnnualValue(facility)
  })

  recalls.forEach(recall => {
    const recallState = stateOf(recall)
    const recallText = recallName(recall)
    const matchedFacility = facilities.find(facility =>
      facilityMatchesSignal(facility, recallText)
    )
    get(recallState || stateOf(matchedFacility)).recalls.push(recall)
  })

  projects.forEach(project => {
    const projectState = stateOf(project)
    const signalText = projectText(project)
    const matchedFacility = facilities.find(facility =>
      facilityMatchesSignal(facility, signalText)
    )
    get(projectState || stateOf(matchedFacility)).projects.push(project)
  })

  opportunities.forEach(opportunity => {
    const name = opportunityFacilityName(opportunity)
    const matchedFacility = facilities.find(facility =>
      lower(facilityName(facility)) === name
    )
    const summary = get(stateOf(matchedFacility) || text(opportunity.state).toUpperCase())
    const annualValue = number(opportunity.annualValue ?? opportunity.annual_value)
    const probability = number(opportunity.probability, 0)

    summary.opportunities.push(opportunity)
    summary.annualPipeline += annualValue
    summary.weightedPipeline += annualValue * (probability / 100)
  })

  return [...summaries.values()]
    .map(summary => {
      const recallPressure = summary.recalls.reduce(
        (total, item) => total + priorityWeight(item.priority),
        0
      )
      const constructionPressure = summary.projects.reduce(
        (total, item) => total + Math.max(1, Math.ceil(number(item.score, 50) / 25)),
        0
      )
      const pipelinePressure = Math.min(18, Math.round(summary.weightedPipeline / 100_000))
      const whitespacePressure = Math.min(18, Math.round(summary.estimatedWhitespace / 250_000))
      const score = Math.min(
        100,
        summary.facilities.length * 3 +
        recallPressure * 5 +
        constructionPressure * 4 +
        pipelinePressure +
        whitespacePressure
      )

      let nextAction = 'Build territory facility coverage and qualify priority accounts.'
      if (summary.recalls.some(item => ['Critical', 'High'].includes(item.priority))) {
        nextAction = 'Review recall-linked facilities and prepare food-safety focused outreach.'
      } else if (summary.projects.length) {
        nextAction = 'Contact construction and expansion leads before sanitation scope is awarded.'
      } else if (summary.opportunities.length) {
        nextAction = 'Advance open opportunities and schedule next executive follow-ups.'
      } else if (summary.facilities.length) {
        nextAction = 'Convert high-fit facilities into CRM opportunities.'
      }

      return {
        ...summary,
        score,
        nextAction,
        highPrioritySignals:
          summary.recalls.filter(item => ['Critical', 'High'].includes(item.priority)).length +
          summary.projects.filter(item => number(item.score, 0) >= 70).length,
      }
    })
    .sort((a, b) => b.score - a.score || a.state.localeCompare(b.state))
}

export function buildTerritoryOptions(facilities = []) {
  return [...new Set(facilities.map(stateOf).filter(Boolean))].sort()
}
