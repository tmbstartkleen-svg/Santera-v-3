const DAY_MS = 24 * 60 * 60 * 1000

function asText(value) {
  return String(value ?? '').trim().toLowerCase()
}

function asNumber(value, fallback = 0) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function normalizeDate(value) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function daysSince(value, now = new Date()) {
  const date = normalizeDate(value)
  if (!date) return null
  return Math.max(0, Math.floor((now.getTime() - date.getTime()) / DAY_MS))
}

function includesCompany(record, facility) {
  const facilityName = asText(facility.name || facility.facility_name || facility.company)
  const parentName = asText(facility.parent || facility.parent_company)
  const recordText = asText([
    record.firm,
    record.firm_name,
    record.facility_name,
    record.company,
    record.title,
    record.description,
  ].filter(Boolean).join(' '))

  if (!recordText) return false
  if (facilityName && recordText.includes(facilityName)) return true
  if (parentName && parentName.length > 3 && recordText.includes(parentName)) return true

  const meaningfulWords = facilityName
    .split(/[^a-z0-9]+/)
    .filter(word => word.length >= 4)

  return meaningfulWords.length >= 2 && meaningfulWords.filter(word => recordText.includes(word)).length >= 2
}

function classify(score) {
  if (score >= 85) return { label: 'Critical opportunity', priority: 'Critical' }
  if (score >= 70) return { label: 'High opportunity', priority: 'High' }
  if (score >= 50) return { label: 'Qualified opportunity', priority: 'Medium' }
  return { label: 'Monitor', priority: 'Low' }
}

function recommendedAction(factors, facility) {
  const names = new Set(factors.filter(item => item.points > 0).map(item => item.key))
  const status = asText(facility.status || facility.stage)

  if (names.has('sanitation-concern') && names.has('recent-recall')) {
    return 'Prepare a food-safety and sanitation-risk briefing, then request a plant visit with FSQA and Operations.'
  }
  if (names.has('sanitation-concern')) {
    return 'Qualify sanitation pain points and propose an assessment focused on risk reduction and execution control.'
  }
  if (names.has('recent-recall') && names.has('verified-contacts')) {
    return 'Contact the highest-confidence operations or FSQA decision maker and request a plant visit.'
  }
  if (names.has('recent-recall')) {
    return 'Research plant leadership, verify decision-maker emails, and prepare a food-safety focused introduction.'
  }
  if (names.has('construction')) {
    return 'Identify the project owner and operations leadership before sanitation decisions are finalized.'
  }
  if (names.has('large-workforce')) {
    return 'Qualify sanitation scope, shifts, headcount, and incumbent-provider status.'
  }
  if (status.includes('customer')) {
    return 'Review expansion potential, additional shifts, chemicals, and nearby sister facilities.'
  }
  return 'Complete facility qualification and identify Plant, Operations, and FSQA leadership.'
}

export function scoreFacilityOpportunity({
  facility,
  recalls = [],
  projects = [],
  now = new Date(),
}) {
  if (!facility) return null

  const matchingRecalls = recalls.filter(record => includesCompany(record, facility))
  const matchingProjects = projects.filter(record => includesCompany(record, facility))
  const contacts = Array.isArray(facility.contacts) ? facility.contacts : []
  const verifiedContacts = contacts.filter(contact => {
    const status = asText(contact.verification_status || contact.status)
    const confidence = asNumber(contact.confidence || contact.confidence_score)
    return status.includes('verified') || confidence >= 80
  })

  const latestRecallDays = matchingRecalls
    .map(record => daysSince(record.date || record.report_date || record.published_date, now))
    .filter(value => value !== null)
    .sort((a, b) => a - b)[0]

  const latestProjectDays = matchingProjects
    .map(record => daysSince(record.date || record.project_date || record.published_date, now))
    .filter(value => value !== null)
    .sort((a, b) => a - b)[0]

  const employeeCount = asNumber(
    facility.employee_count || facility.employees || facility.estimated_employees
  )
  const sanitationHealthScore = asNumber(
    facility.sanitation_health_score ?? facility.sanitation_score,
    100
  )
  const foodSafetyScore = asNumber(
    facility.food_safety_score ?? facility.foodSafetyScore,
    100
  )
  const auditReadinessScore = asNumber(
    facility.audit_readiness_score ?? facility.auditReadinessScore,
    100
  )
  const openSanitationRecords =
    asNumber(facility.open_nrs) +
    asNumber(facility.open_capas) +
    asNumber(facility.overdue_mss_tasks) +
    asNumber(facility.open_sanitation_concerns)
  const status = asText(facility.status || facility.stage)
  const lastContactDays = daysSince(
    facility.last_contact_at || facility.last_contact_date || facility.updated_at,
    now
  )
  const strategicPriority = asNumber(
    facility.strategic_priority || facility.manual_priority || facility.priority_score
  )

  const factors = []
  const add = (key, label, points, detail) => {
    if (points <= 0) return
    factors.push({ key, label, points, detail })
  }

  if (latestRecallDays !== undefined) {
    const points = latestRecallDays <= 30 ? 25 : latestRecallDays <= 90 ? 20 : latestRecallDays <= 180 ? 14 : 8
    add('recent-recall', 'Recall intelligence', points, `${matchingRecalls.length} matching recall record${matchingRecalls.length === 1 ? '' : 's'}; latest ${latestRecallDays} days ago`)
  }

  if (latestProjectDays !== undefined) {
    const points = latestProjectDays <= 90 ? 20 : latestProjectDays <= 365 ? 15 : 8
    add('construction', 'Construction or expansion', points, `${matchingProjects.length} matching project signal${matchingProjects.length === 1 ? '' : 's'}`)
  }

  if (openSanitationRecords >= 10) {
    add('sanitation-concern', 'Sanitation concern load', 18, `${openSanitationRecords} open NRs, CAPAs, MSS, or sanitation concerns`)
  } else if (openSanitationRecords >= 4) {
    add('sanitation-concern', 'Sanitation concern load', 13, `${openSanitationRecords} open sanitation records`)
  } else if (openSanitationRecords > 0) {
    add('sanitation-concern', 'Sanitation concern load', 7, `${openSanitationRecords} open sanitation record${openSanitationRecords === 1 ? '' : 's'}`)
  }

  const weakestProgramScore = Math.min(
    sanitationHealthScore,
    foodSafetyScore,
    auditReadinessScore
  )
  if (weakestProgramScore < 70) {
    add('sanitation-concern', 'Program risk score', 14, `Weakest sanitation or food-safety score is ${weakestProgramScore}`)
  } else if (weakestProgramScore < 82) {
    add('sanitation-concern', 'Program risk score', 8, `Weakest sanitation or food-safety score is ${weakestProgramScore}`)
  }

  if (employeeCount >= 1000) add('large-workforce', 'Large workforce', 18, `${employeeCount.toLocaleString()} employees`)
  else if (employeeCount >= 500) add('large-workforce', 'Large workforce', 14, `${employeeCount.toLocaleString()} employees`)
  else if (employeeCount >= 250) add('large-workforce', 'Meaningful workforce', 10, `${employeeCount.toLocaleString()} employees`)
  else if (employeeCount >= 100) add('large-workforce', 'Qualified workforce', 6, `${employeeCount.toLocaleString()} employees`)

  if (verifiedContacts.length >= 4) add('verified-contacts', 'Verified decision makers', 15, `${verifiedContacts.length} verified contacts`)
  else if (verifiedContacts.length >= 2) add('verified-contacts', 'Verified decision makers', 11, `${verifiedContacts.length} verified contacts`)
  else if (verifiedContacts.length === 1) add('verified-contacts', 'Verified decision maker', 7, '1 verified contact')
  else if (contacts.length > 0) add('contact-coverage', 'Contact coverage', 3, `${contacts.length} unverified contact${contacts.length === 1 ? '' : 's'}`)

  if (!status || status.includes('prospect') || status.includes('lead')) {
    add('new-relationship', 'Open relationship opportunity', 8, 'No active customer relationship recorded')
  }

  if (lastContactDays === null || lastContactDays >= 180) add('stale-activity', 'No recent activity', 7, lastContactDays === null ? 'No contact history recorded' : `${lastContactDays} days since recorded activity`)
  else if (lastContactDays >= 60) add('stale-activity', 'Follow-up due', 4, `${lastContactDays} days since recorded activity`)

  if (strategicPriority >= 80) add('strategic-priority', 'Strategic priority', 7, 'Leadership-designated strategic account')
  else if (strategicPriority >= 50) add('strategic-priority', 'Strategic priority', 4, 'Elevated user-defined priority')

  const rawScore = factors.reduce((total, factor) => total + factor.points, 0)
  const score = Math.max(0, Math.min(100, Math.round(rawScore)))
  const classification = classify(score)

  return {
    facilityId: facility.id,
    score,
    rawScore,
    ...classification,
    recommendedAction: recommendedAction(factors, facility),
    factors: factors.sort((a, b) => b.points - a.points),
    evidence: {
      matchingRecalls,
      matchingProjects,
      verifiedContacts,
      employeeCount,
      lastContactDays,
      openSanitationRecords,
      sanitationHealthScore,
      foodSafetyScore,
      auditReadinessScore,
    },
  }
}

export function rankFacilityOpportunities({
  facilities = [],
  recalls = [],
  projects = [],
  now = new Date(),
}) {
  return facilities
    .map(facility => ({
      facility,
      opportunity: scoreFacilityOpportunity({ facility, recalls, projects, now }),
    }))
    .sort((a, b) => {
      const scoreDifference = b.opportunity.score - a.opportunity.score
      if (scoreDifference) return scoreDifference
      return asText(a.facility.name).localeCompare(asText(b.facility.name))
    })
}
