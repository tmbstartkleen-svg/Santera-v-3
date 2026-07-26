const DAY = 24 * 60 * 60 * 1000

function text(value) {
  return String(value ?? '').trim()
}

function normalize(value) {
  return text(value).toLowerCase()
}

function asNumber(value, fallback = 0) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function parseDate(value) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function daysSince(value, now = new Date()) {
  const date = parseDate(value)
  if (!date) return null
  return Math.max(0, Math.floor((now.getTime() - date.getTime()) / DAY))
}

function clamp(value, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value))
}

function inferDepartment(contact) {
  const source = normalize([
    contact.department,
    contact.role,
    contact.title,
    contact.position,
  ].filter(Boolean).join(' '))

  if (/fsqa|quality|food safety|qa manager|qc manager/.test(source)) return 'Food Safety & Quality'
  if (/operations|plant manager|general manager|production/.test(source)) return 'Operations'
  if (/maintenance|engineering|reliability/.test(source)) return 'Engineering & Maintenance'
  if (/purchasing|procurement|sourcing|buyer/.test(source)) return 'Procurement'
  if (/human resources|\bhr\b|people/.test(source)) return 'Human Resources'
  if (/sanitation|hygiene/.test(source)) return 'Sanitation'
  if (/executive|president|vice president|\bvp\b|chief/.test(source)) return 'Executive'
  return text(contact.department) || 'Unassigned'
}

function inferAuthority(contact) {
  const explicit = normalize(contact.decision_authority || contact.authority)
  if (['final', 'decision maker', 'high'].includes(explicit)) return 100
  if (['influencer', 'medium'].includes(explicit)) return 70
  if (['user', 'low'].includes(explicit)) return 40

  const title = normalize(contact.title || contact.role || contact.position)
  if (/owner|president|chief|vice president|\bvp\b|general manager|plant manager/.test(title)) return 95
  if (/director|site manager|operations manager|fsqa manager|quality manager/.test(title)) return 82
  if (/manager|superintendent|lead/.test(title)) return 68
  if (/supervisor|coordinator|specialist|engineer/.test(title)) return 48
  return 30
}

function inferInfluence(contact) {
  const explicit = asNumber(contact.influence_level || contact.influence)
  if (explicit > 0) return clamp(explicit <= 5 ? explicit * 20 : explicit)

  const authority = inferAuthority(contact)
  const interactions = asNumber(contact.interaction_count || contact.meeting_count || contact.activity_count)
  return clamp(Math.round(authority * 0.72 + Math.min(interactions * 4, 28)))
}

function contactCompleteness(contact) {
  const fields = [
    contact.name || [contact.first_name, contact.last_name].filter(Boolean).join(' '),
    contact.title || contact.role,
    contact.email,
    contact.phone || contact.mobile,
    contact.linkedin_url || contact.linkedin,
  ]
  return Math.round((fields.filter(value => text(value)).length / fields.length) * 100)
}

function relationshipStrength(contact, now = new Date()) {
  const explicit = asNumber(contact.relationship_strength)
  if (explicit > 0) return clamp(explicit <= 5 ? explicit * 20 : explicit)

  const recency = daysSince(
    contact.last_contact_at || contact.last_contact || contact.last_interaction_at,
    now
  )
  const interactions = asNumber(contact.interaction_count || contact.activity_count || contact.meeting_count)
  const replied = Boolean(contact.has_replied || contact.last_reply_at || contact.response_status === 'responded')
  const met = Boolean(contact.met_in_person || asNumber(contact.meeting_count) > 0)

  let score = 12
  if (recency !== null) {
    if (recency <= 14) score += 36
    else if (recency <= 30) score += 28
    else if (recency <= 90) score += 18
    else if (recency <= 180) score += 9
  }
  score += Math.min(interactions * 4, 24)
  if (replied) score += 12
  if (met) score += 16

  return clamp(score)
}

function riskLevel(score) {
  if (score >= 75) return 'Low'
  if (score >= 50) return 'Moderate'
  if (score >= 30) return 'High'
  return 'Critical'
}

function recommendedAction({ contact, strength, authority, recencyDays, completeness }) {
  if (!text(contact.email) && !text(contact.phone || contact.mobile)) return 'Find verified contact information'
  if (completeness < 60) return 'Complete and verify the contact profile'
  if (recencyDays === null) return 'Introduce StartKleen and establish first contact'
  if (recencyDays > 180) return 'Re-engage with a personalized executive message'
  if (recencyDays > 90) return 'Schedule a relationship renewal follow-up'
  if (authority >= 80 && strength < 55) return 'Build direct decision-maker engagement'
  if (strength >= 75) return 'Request a strategic introduction or plant visit'
  return 'Continue consistent value-based follow-up'
}

export function scoreContactRelationship(contact, { now = new Date(), facility = null } = {}) {
  const name = text(contact.name) || [contact.first_name, contact.last_name].filter(Boolean).join(' ') || 'Unnamed contact'
  const recencyDays = daysSince(
    contact.last_contact_at || contact.last_contact || contact.last_interaction_at,
    now
  )
  const authority = inferAuthority(contact)
  const influence = inferInfluence(contact)
  const strength = relationshipStrength(contact, now)
  const completeness = contactCompleteness(contact)
  const verified = Boolean(contact.verified || contact.email_verified || contact.phone_verified)

  const score = clamp(Math.round(
    strength * 0.38 +
    authority * 0.24 +
    influence * 0.2 +
    completeness * 0.12 +
    (verified ? 6 : 0)
  ))

  return {
    contact,
    facility,
    name,
    title: text(contact.title || contact.role || contact.position) || 'Role unknown',
    department: inferDepartment(contact),
    score,
    strength,
    authority,
    influence,
    completeness,
    verified,
    recencyDays,
    risk: riskLevel(score),
    recommendedAction: recommendedAction({ contact, strength, authority, recencyDays, completeness }),
  }
}

export function buildRelationshipIntelligence(facilities = [], options = {}) {
  const scored = facilities.flatMap(facility => {
    const contacts = Array.isArray(facility.contacts) ? facility.contacts : []
    return contacts.map(contact => scoreContactRelationship(contact, { ...options, facility }))
  }).sort((a, b) => b.score - a.score)

  const byFacility = facilities.map(facility => {
    const contacts = scored.filter(item => String(item.facility?.id) === String(facility.id))
    const departments = new Set(contacts.map(item => item.department))
    const decisionMakers = contacts.filter(item => item.authority >= 80)
    const verifiedContacts = contacts.filter(item => item.verified)
    const averageScore = contacts.length
      ? Math.round(contacts.reduce((sum, item) => sum + item.score, 0) / contacts.length)
      : 0
    const strongest = contacts[0] || null
    const singleThreaded = contacts.filter(item => item.strength >= 55).length <= 1

    return {
      facility,
      contacts,
      metrics: {
        contactCount: contacts.length,
        verifiedCount: verifiedContacts.length,
        decisionMakerCount: decisionMakers.length,
        departmentCoverage: departments.size,
        averageScore,
        singleThreaded,
      },
      strongest,
      gaps: {
        noVerifiedContact: verifiedContacts.length === 0,
        noDecisionMaker: decisionMakers.length === 0,
        noFoodSafetyContact: !contacts.some(item => item.department === 'Food Safety & Quality'),
        noOperationsContact: !contacts.some(item => item.department === 'Operations'),
        staleRelationships: contacts.filter(item => item.recencyDays === null || item.recencyDays > 90).length,
      },
    }
  }).sort((a, b) => {
    if (a.metrics.singleThreaded !== b.metrics.singleThreaded) return a.metrics.singleThreaded ? -1 : 1
    if (a.metrics.averageScore !== b.metrics.averageScore) return a.metrics.averageScore - b.metrics.averageScore
    return text(a.facility.name).localeCompare(text(b.facility.name))
  })

  const atRisk = scored.filter(item => item.risk === 'Critical' || item.risk === 'High')
  const decisionMakers = scored.filter(item => item.authority >= 80)
  const strongestRelationships = scored.filter(item => item.score >= 70)

  return {
    contacts: scored,
    facilities: byFacility,
    strongestRelationships,
    atRisk,
    decisionMakers,
    metrics: {
      totalContacts: scored.length,
      verifiedContacts: scored.filter(item => item.verified).length,
      decisionMakers: decisionMakers.length,
      strongRelationships: strongestRelationships.length,
      atRiskRelationships: atRisk.length,
      singleThreadedFacilities: byFacility.filter(item => item.metrics.singleThreaded).length,
      missingFsqaCoverage: byFacility.filter(item => item.gaps.noFoodSafetyContact).length,
      missingOperationsCoverage: byFacility.filter(item => item.gaps.noOperationsContact).length,
    },
  }
}

export function getRelationshipPriorities(facilities = [], options = {}) {
  const intelligence = buildRelationshipIntelligence(facilities, options)

  return intelligence.facilities.map(item => {
    const gapCount = Object.values(item.gaps).filter(value => value === true).length
    const stalePenalty = Math.min(item.gaps.staleRelationships * 8, 24)
    const urgency = clamp(
      100 - item.metrics.averageScore +
      (item.metrics.singleThreaded ? 18 : 0) +
      gapCount * 10 +
      stalePenalty
    )

    let action = 'Maintain relationship coverage'
    if (item.gaps.noVerifiedContact) action = 'Find and verify a decision-maker contact'
    else if (item.gaps.noDecisionMaker) action = 'Add a plant or corporate decision maker'
    else if (item.gaps.noFoodSafetyContact) action = 'Establish FSQA relationship coverage'
    else if (item.gaps.noOperationsContact) action = 'Establish Operations relationship coverage'
    else if (item.metrics.singleThreaded) action = 'Build a second relationship to reduce account risk'
    else if (item.gaps.staleRelationships > 0) action = 'Re-engage stale contacts'

    return {
      ...item,
      urgency,
      action,
    }
  }).sort((a, b) => b.urgency - a.urgency)
}
