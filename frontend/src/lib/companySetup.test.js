import assert from 'node:assert/strict'
import test from 'node:test'
import { companySetupProgress, facilitySetupProgress, organizationSetupProgress } from './companySetup.js'

test('company setup reports missing required fields without inventing data', () => {
  const result = companySetupProgress({ operating_name: 'Startkleen', main_email: 'ops@example.com' })
  assert.equal(result.complete, 2)
  assert.equal(result.missing.includes('Legal name'), true)
})

test('facility setup accepts either a USDA or FDA regulatory identifier', () => {
  const base = {
    regulatory_jurisdiction: 'USDA FSIS', facility_type: 'Meat processing', operating_shifts: '2',
    production_areas: 'Raw, RTE', products: 'Prepared foods', sanitation_model: 'Contract',
    fsqa_owner_user_id: 'one', sanitation_owner_user_id: 'two', sales_owner_user_id: 'three',
  }
  assert.equal(facilitySetupProgress({ ...base, usda_establishment_number: 'M123' }).percent, 100)
  assert.equal(facilitySetupProgress({ ...base, fda_registration_number: 'FDA-456' }).percent, 100)
})

test('organization readiness balances company and facility onboarding', () => {
  const company = Object.fromEntries([
    ['operating_name', 'Startkleen'], ['legal_name', 'Startkleen LLC'], ['headquarters_address', '1 Main'],
    ['city', 'Nashville'], ['state', 'TN'], ['main_phone', '555'], ['main_email', 'a@b.com'],
    ['regulatory_contact_name', 'Alex'], ['emergency_contact_name', 'Morgan'],
  ])
  assert.equal(organizationSetupProgress(company, [{}]), 50)
})
