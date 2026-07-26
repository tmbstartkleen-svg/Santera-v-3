import { scoreFacilityOpportunity } from './opportunityEngine'

function text(value) {
  return String(value ?? '').trim()
}

function companyName(facility) {
  return text(
    facility.parent ||
    facility.parent_company ||
    facility.company ||
    facility.organization ||
    facility.name ||
    'Independent / Unknown'
  )
}

function normalized(value) {
  return text(value).toLowerCase()
}

function matchesCompany(record, company, facilities) {
  const haystack = normalized([
    record.firm,
    record.firm_name,
    record.facility_name,
    record.company,
    record.title,
    record.description,
  ].filter(Boolean).join(' '))

  if (!haystack) return false
  if (haystack.includes(normalized(company))) return true

  return facilities.some(facility => {
    const name = normalized(facility.name || facility.facility_name)
    return name.length > 3 && haystack.includes(name)
  })
}

export function buildCompanyIntelligence({
  facilities = [],
  recalls = [],
  projects = [],
}) {
  const groups = new Map()

  facilities.forEach(facility => {
    const name = companyName(facility)
    const key = normalized(name)
    const current = groups.get(key) || { name, facilities: [] }
    current.facilities.push(facility)
    groups.set(key, current)
  })

  return [...groups.values()].map(group => {
    const companyRecalls = recalls.filter(record => matchesCompany(record, group.name, group.facilities))
    const companyProjects = projects.filter(record => matchesCompany(record, group.name, group.facilities))
    const scoredFacilities = group.facilities.map(facility => ({
      facility,
      opportunity: scoreFacilityOpportunity({
        facility,
        recalls: companyRecalls,
        projects: companyProjects,
      }),
    })).sort((a, b) => b.opportunity.score - a.opportunity.score)

    const contacts = group.facilities.flatMap(facility => Array.isArray(facility.contacts) ? facility.contacts : [])
    const activeCustomers = group.facilities.filter(facility => normalized(facility.status).includes('customer')).length
    const activeOpportunities = scoredFacilities.filter(item => item.opportunity.score >= 50).length
    const criticalOpportunities = scoredFacilities.filter(item => item.opportunity.score >= 85).length
    const averageScore = scoredFacilities.length
      ? Math.round(scoredFacilities.reduce((sum, item) => sum + item.opportunity.score, 0) / scoredFacilities.length)
      : 0
    const employeeCount = group.facilities.reduce((sum, facility) => sum + Number(facility.employee_count || facility.employees || 0), 0)
    const estimatedAnnualOpportunity = group.facilities.reduce((sum, facility) => {
      const explicit = Number(facility.estimated_annual_opportunity || facility.annual_opportunity || 0)
      if (explicit > 0) return sum + explicit
      const employees = Number(facility.employee_count || facility.employees || 0)
      return sum + Math.max(0, employees * 2400)
    }, 0)

    return {
      ...group,
      recalls: companyRecalls,
      projects: companyProjects,
      scoredFacilities,
      contacts,
      metrics: {
        facilityCount: group.facilities.length,
        activeCustomers,
        activeOpportunities,
        criticalOpportunities,
        recallCount: companyRecalls.length,
        projectCount: companyProjects.length,
        contactCount: contacts.length,
        employeeCount,
        averageScore,
        estimatedAnnualOpportunity,
      },
    }
  }).sort((a, b) => {
    const opportunityDifference = b.metrics.estimatedAnnualOpportunity - a.metrics.estimatedAnnualOpportunity
    if (opportunityDifference) return opportunityDifference
    const scoreDifference = b.metrics.averageScore - a.metrics.averageScore
    if (scoreDifference) return scoreDifference
    return a.name.localeCompare(b.name)
  })
}
