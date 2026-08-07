const present = value => String(value ?? '').trim().length > 0

export const COMPANY_SETUP_FIELDS = [
  ['operating_name', 'Operating name'],
  ['legal_name', 'Legal name'],
  ['headquarters_address', 'Headquarters address'],
  ['city', 'Headquarters city'],
  ['state', 'Headquarters state'],
  ['main_phone', 'Main phone'],
  ['main_email', 'Main email'],
  ['regulatory_contact_name', 'Regulatory contact'],
  ['emergency_contact_name', 'Emergency contact'],
]

export const FACILITY_SETUP_FIELDS = [
  ['regulatory_id', 'USDA or FDA identifier'],
  ['regulatory_jurisdiction', 'Regulatory jurisdiction'],
  ['facility_type', 'Facility type'],
  ['operating_shifts', 'Operating shifts'],
  ['production_areas', 'Production areas'],
  ['products', 'Products'],
  ['sanitation_model', 'Sanitation model'],
  ['fsqa_owner_user_id', 'FSQA owner'],
  ['sanitation_owner_user_id', 'Sanitation owner'],
  ['sales_owner_user_id', 'Sales owner'],
]

export function companySetupProgress(profile = {}) {
  const complete = COMPANY_SETUP_FIELDS.filter(([key]) => present(profile[key])).length
  return {
    percent: Math.round((complete / COMPANY_SETUP_FIELDS.length) * 100),
    complete,
    total: COMPANY_SETUP_FIELDS.length,
    missing: COMPANY_SETUP_FIELDS.filter(([key]) => !present(profile[key])).map(([, label]) => label),
  }
}

export function facilitySetupProgress(profile = {}) {
  const values = {
    ...profile,
    regulatory_id: profile.usda_establishment_number || profile.establishment_number || profile.fda_registration_number,
  }
  const complete = FACILITY_SETUP_FIELDS.filter(([key]) => present(values[key])).length
  return {
    percent: Math.round((complete / FACILITY_SETUP_FIELDS.length) * 100),
    complete,
    total: FACILITY_SETUP_FIELDS.length,
    missing: FACILITY_SETUP_FIELDS.filter(([key]) => !present(values[key])).map(([, label]) => label),
  }
}

export function organizationSetupProgress(profile = {}, facilities = []) {
  const company = companySetupProgress(profile).percent
  if (!facilities.length) return company
  const facilityAverage = facilities.reduce((total, facility) => total + facilitySetupProgress(facility).percent, 0) / facilities.length
  return Math.round((company + facilityAverage) / 2)
}
