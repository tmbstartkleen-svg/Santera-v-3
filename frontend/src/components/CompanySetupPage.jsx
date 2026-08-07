import { useEffect, useMemo, useState } from 'react'
import { companySetupProgress, facilitySetupProgress, organizationSetupProgress } from '../lib/companySetup'
import './CompanySetupPage.css'

const EMPTY_COMPANY = {
  legal_name: '', operating_name: '', logo_url: '', website: '', main_phone: '', main_email: '',
  headquarters_address: '', city: '', state: '', postal_code: '', country: 'United States', timezone: 'America/Chicago',
  regulatory_contact_name: '', regulatory_contact_email: '', regulatory_contact_phone: '',
  emergency_contact_name: '', emergency_contact_phone: '', insurance_provider: '', insurance_policy_number: '',
  insurance_expiration: '', certifications: '',
}

const EMPTY_FACILITY = {
  facility_id: '', fda_registration_number: '', usda_establishment_number: '', regulatory_jurisdiction: '',
  facility_type: '', operating_shifts: '', production_areas: '', production_lines: '', allergens: '', products: '',
  certification_standard: '', certification_level: '', fsqa_owner_user_id: '', sanitation_owner_user_id: '',
  sales_owner_user_id: '', sanitation_model: '', sanitation_provider: '',
}

function ProgressRing({ value, size = 'large' }) {
  return <div className={`setup-ring setup-ring--${size}`} style={{ '--progress': `${value * 3.6}deg` }}><span><strong>{value}%</strong><small>ready</small></span></div>
}

function Field({ label, children, wide = false, hint = '' }) {
  return <label className={wide ? 'setup-field setup-field--wide' : 'setup-field'}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
}

function EmptyState({ children }) { return <div className="setup-empty">{children}</div> }

async function setupRequest(options) {
  const response = await fetch('/api/company-setup', options)
  const payload = await response.json()
  if (!response.ok) throw new Error(payload.error || 'Company setup request failed')
  return payload
}

function hydrateFacility(facility) {
  if (!facility) return { ...EMPTY_FACILITY }
  return {
    ...EMPTY_FACILITY,
    ...facility,
    facility_id: facility.id,
    usda_establishment_number: facility.usda_establishment_number || facility.establishment_number || '',
    products: facility.products || facility.core_products || '',
    sanitation_model: facility.sanitation_model || facility.core_sanitation_model || '',
    sanitation_provider: facility.sanitation_provider || facility.core_sanitation_provider || '',
  }
}

export default function CompanySetupPage() {
  const [active, setActive] = useState('overview')
  const [data, setData] = useState({ profile: {}, departments: [], territories: [], users: [], facilities: [] })
  const [companyForm, setCompanyForm] = useState(EMPTY_COMPANY)
  const [facilityForm, setFacilityForm] = useState(EMPTY_FACILITY)
  const [departmentForm, setDepartmentForm] = useState({ name: '', code: '', leader_user_id: '' })
  const [territoryForm, setTerritoryForm] = useState({ name: '', states: '', manager_user_id: '' })
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  async function load(preferredFacilityId = '') {
    try {
      const payload = await setupRequest()
      setData(payload)
      setCompanyForm({ ...EMPTY_COMPANY, ...(payload.profile || {}) })
      const selected = payload.facilities?.find(item => item.id === (preferredFacilityId || facilityForm.facility_id)) || payload.facilities?.[0]
      setFacilityForm(hydrateFacility(selected))
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let current = true
    setupRequest().then(payload => {
      if (!current) return
      setData(payload)
      setCompanyForm({ ...EMPTY_COMPANY, ...(payload.profile || {}) })
      setFacilityForm(hydrateFacility(payload.facilities?.[0]))
    }).catch(error => {
      if (current) setMessage(error.message)
    }).finally(() => {
      if (current) setLoading(false)
    })
    return () => { current = false }
  }, [])

  async function save(action, values, successMessage) {
    setBusy(true); setMessage('')
    try {
      await setupRequest({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...values }) })
      setMessage(successMessage)
      await load(values.facility_id)
      return true
    } catch (error) {
      setMessage(error.message)
      return false
    } finally { setBusy(false) }
  }

  async function saveDepartment(event) {
    event.preventDefault()
    if (await save('save_department', departmentForm, 'Department saved.')) setDepartmentForm({ name: '', code: '', leader_user_id: '' })
  }

  async function saveTerritory(event) {
    event.preventDefault()
    if (await save('save_territory', territoryForm, 'Territory saved.')) setTerritoryForm({ name: '', states: '', manager_user_id: '' })
  }

  function chooseFacility(id) {
    const selected = data.facilities.find(item => item.id === id)
    setFacilityForm(hydrateFacility(selected))
  }

  const companyProgress = companySetupProgress(companyForm)
  const facilityProgress = facilitySetupProgress(facilityForm)
  const readiness = organizationSetupProgress(data.profile, data.facilities)
  const completedFacilities = data.facilities.filter(item => facilitySetupProgress(item).percent === 100).length
  const regulatoryFacilities = data.facilities.filter(item => item.usda_establishment_number || item.establishment_number || item.fda_registration_number).length
  const assignedFacilities = data.facilities.filter(item => item.fsqa_owner_user_id && item.sanitation_owner_user_id && item.sales_owner_user_id).length
  const selectedFacility = data.facilities.find(item => item.id === facilityForm.facility_id)
  const userOptions = useMemo(() => data.users.filter(user => user.status !== 'Inactive'), [data.users])

  if (loading) return <div className="setup-loading">Loading company setup…</div>

  const tabs = [['overview', 'Readiness'], ['company', 'Company profile'], ['structure', 'Departments & territories'], ['facilities', 'Facility onboarding']]

  return <div className="company-setup">
    <section className="setup-hero">
      <div className="setup-hero__copy">
        <p className="eyebrow">BUILD 27 · OPERATING FOUNDATION</p>
        <h2>Set up the company once. Run every workspace from the same truth.</h2>
        <p>Complete the organization record, name accountable owners, and onboard each facility for FSQA, sanitation, sales, planning, and regulatory intelligence.</p>
        <div className="setup-hero__actions">
          <button onClick={() => setActive(companyProgress.percent < 100 ? 'company' : 'facilities')}>Continue setup <span>→</span></button>
          <span>{companyProgress.complete + data.facilities.reduce((sum, facility) => sum + facilitySetupProgress(facility).complete, 0)} verified setup fields</span>
        </div>
      </div>
      <div className="setup-hero__score"><ProgressRing value={readiness}/><div><span>Organization readiness</span><strong>{data.profile?.operating_name || data.organization?.name || 'Company profile'}</strong><small>{readiness === 100 ? 'Foundation complete' : 'Complete missing records to activate every workspace'}</small></div></div>
    </section>

    <section className="setup-metrics">
      <article><span>Company profile</span><strong>{companySetupProgress(data.profile).percent}%</strong><small>{companySetupProgress(data.profile).missing.length} required fields remaining</small></article>
      <article><span>Facilities ready</span><strong>{completedFacilities}<em>/{data.facilities.length}</em></strong><small>Fully assigned and documented</small></article>
      <article><span>Regulatory IDs</span><strong>{regulatoryFacilities}</strong><small>USDA or FDA identifiers recorded</small></article>
      <article><span>Named ownership</span><strong>{assignedFacilities}</strong><small>FSQA, sanitation, and sales owners</small></article>
    </section>

    {message && <div className={`setup-message ${message.includes('saved') ? 'is-success' : ''}`}>{message}</div>}
    <div className="setup-tabs">{tabs.map(([id, label]) => <button key={id} className={active === id ? 'active' : ''} onClick={() => setActive(id)}>{label}</button>)}</div>

    {active === 'overview' && <div className="setup-overview">
      <section className="setup-panel setup-panel--priority">
        <div className="setup-heading"><div><p className="eyebrow">NEXT BEST ACTION</p><h3>{companyProgress.percent < 100 ? 'Finish the company identity record' : completedFacilities < data.facilities.length ? 'Complete the next facility' : 'Your operating foundation is ready'}</h3></div><span>{readiness}% overall</span></div>
        <p>{companyProgress.percent < 100 ? `${companyProgress.missing.slice(0, 3).join(', ')}${companyProgress.missing.length > 3 ? ` and ${companyProgress.missing.length - 3} more` : ''} still need attention.` : `${data.facilities.length - completedFacilities} facilities still need regulatory details or accountable owners.`}</p>
        <button onClick={() => setActive(companyProgress.percent < 100 ? 'company' : 'facilities')}>Open required fields →</button>
      </section>
      <section className="setup-panel">
        <div className="setup-heading"><div><p className="eyebrow">OPERATING STRUCTURE</p><h3>Company architecture</h3></div></div>
        <div className="setup-architecture">
          <article><strong>{data.users.length}</strong><span>People</span><small>Team & Admin records</small></article>
          <article><strong>{data.departments.length}</strong><span>Departments</span><small>Functional ownership</small></article>
          <article><strong>{data.territories.length}</strong><span>Territories</span><small>Market responsibility</small></article>
          <article><strong>{data.facilities.length}</strong><span>Facilities</span><small>Operating locations</small></article>
        </div>
      </section>
      <section className="setup-panel setup-panel--wide">
        <div className="setup-heading"><div><p className="eyebrow">FACILITY READINESS</p><h3>Onboarding portfolio</h3></div><button className="setup-link" onClick={() => setActive('facilities')}>Manage facilities</button></div>
        <div className="setup-facility-list">{data.facilities.slice(0, 8).map(facility => { const progress = facilitySetupProgress(facility); return <button key={facility.id} onClick={() => { chooseFacility(facility.id); setActive('facilities') }}><ProgressRing value={progress.percent} size="small"/><span><strong>{facility.name}</strong><small>{facility.city}, {facility.state} · {progress.missing[0] || 'Onboarding complete'}</small></span><em>→</em></button> })}</div>
      </section>
    </div>}

    {active === 'company' && <form className="setup-workspace" onSubmit={event => { event.preventDefault(); save('save_company', companyForm, 'Company profile saved.') }}>
      <section className="setup-panel setup-form-panel">
        <div className="setup-heading"><div><p className="eyebrow">COMPANY IDENTITY</p><h3>Organization profile</h3></div><ProgressRing value={companyProgress.percent} size="small"/></div>
        <div className="setup-form-grid">
          <Field label="Operating name"><input value={companyForm.operating_name} onChange={e => setCompanyForm({ ...companyForm, operating_name: e.target.value })}/></Field>
          <Field label="Legal name"><input value={companyForm.legal_name} onChange={e => setCompanyForm({ ...companyForm, legal_name: e.target.value })}/></Field>
          <Field label="Website"><input type="url" value={companyForm.website} onChange={e => setCompanyForm({ ...companyForm, website: e.target.value })}/></Field>
          <Field label="Logo URL" hint="Secure file storage can replace this when Microsoft or Box is connected."><input type="url" value={companyForm.logo_url} onChange={e => setCompanyForm({ ...companyForm, logo_url: e.target.value })}/></Field>
          <Field label="Main phone"><input value={companyForm.main_phone} onChange={e => setCompanyForm({ ...companyForm, main_phone: e.target.value })}/></Field>
          <Field label="Main email"><input type="email" value={companyForm.main_email} onChange={e => setCompanyForm({ ...companyForm, main_email: e.target.value })}/></Field>
        </div>
      </section>
      <section className="setup-panel setup-form-panel">
        <div className="setup-heading"><div><p className="eyebrow">HEADQUARTERS</p><h3>Primary business address</h3></div></div>
        <div className="setup-form-grid">
          <Field label="Street address" wide><input value={companyForm.headquarters_address} onChange={e => setCompanyForm({ ...companyForm, headquarters_address: e.target.value })}/></Field>
          <Field label="City"><input value={companyForm.city} onChange={e => setCompanyForm({ ...companyForm, city: e.target.value })}/></Field>
          <Field label="State"><input value={companyForm.state} onChange={e => setCompanyForm({ ...companyForm, state: e.target.value })}/></Field>
          <Field label="Postal code"><input value={companyForm.postal_code} onChange={e => setCompanyForm({ ...companyForm, postal_code: e.target.value })}/></Field>
          <Field label="Timezone"><select value={companyForm.timezone} onChange={e => setCompanyForm({ ...companyForm, timezone: e.target.value })}><option>America/New_York</option><option>America/Chicago</option><option>America/Denver</option><option>America/Los_Angeles</option></select></Field>
        </div>
      </section>
      <section className="setup-panel setup-form-panel setup-panel--wide">
        <div className="setup-heading"><div><p className="eyebrow">RISK + REGULATORY</p><h3>Company contacts and coverage</h3></div></div>
        <div className="setup-form-grid setup-form-grid--three">
          <Field label="Regulatory contact"><input value={companyForm.regulatory_contact_name} onChange={e => setCompanyForm({ ...companyForm, regulatory_contact_name: e.target.value })}/></Field>
          <Field label="Regulatory email"><input type="email" value={companyForm.regulatory_contact_email} onChange={e => setCompanyForm({ ...companyForm, regulatory_contact_email: e.target.value })}/></Field>
          <Field label="Regulatory phone"><input value={companyForm.regulatory_contact_phone} onChange={e => setCompanyForm({ ...companyForm, regulatory_contact_phone: e.target.value })}/></Field>
          <Field label="Emergency contact"><input value={companyForm.emergency_contact_name} onChange={e => setCompanyForm({ ...companyForm, emergency_contact_name: e.target.value })}/></Field>
          <Field label="Emergency phone"><input value={companyForm.emergency_contact_phone} onChange={e => setCompanyForm({ ...companyForm, emergency_contact_phone: e.target.value })}/></Field>
          <Field label="Insurance provider"><input value={companyForm.insurance_provider} onChange={e => setCompanyForm({ ...companyForm, insurance_provider: e.target.value })}/></Field>
          <Field label="Policy number"><input value={companyForm.insurance_policy_number} onChange={e => setCompanyForm({ ...companyForm, insurance_policy_number: e.target.value })}/></Field>
          <Field label="Policy expiration"><input type="date" value={companyForm.insurance_expiration} onChange={e => setCompanyForm({ ...companyForm, insurance_expiration: e.target.value })}/></Field>
          <Field label="Company certifications"><input value={companyForm.certifications} onChange={e => setCompanyForm({ ...companyForm, certifications: e.target.value })} placeholder="SQF, BRCGS, ISO…"/></Field>
        </div>
        <div className="setup-savebar"><span>{companyProgress.missing.length ? `Required next: ${companyProgress.missing.slice(0, 2).join(' · ')}` : 'All foundation fields complete'}</span><button disabled={busy}>{busy ? 'Saving…' : 'Save company profile'}</button></div>
      </section>
    </form>}

    {active === 'structure' && <div className="setup-structure">
      <section className="setup-panel"><div className="setup-heading"><div><p className="eyebrow">FUNCTIONAL OWNERSHIP</p><h3>Departments</h3></div><span>{data.departments.length} recorded</span></div>
        {data.departments.length ? <div className="setup-records">{data.departments.map(item => <article key={item.id}><span>{item.code || item.name.slice(0, 2).toUpperCase()}</span><div><strong>{item.name}</strong><small>{item.leader_name || 'Leader not assigned'}</small></div><em>{item.status}</em></article>)}</div> : <EmptyState>No departments recorded. Add the first functional team.</EmptyState>}
        <form className="setup-inline-form" onSubmit={saveDepartment}><Field label="Department name"><input required value={departmentForm.name} onChange={e => setDepartmentForm({ ...departmentForm, name: e.target.value })}/></Field><Field label="Code"><input value={departmentForm.code} onChange={e => setDepartmentForm({ ...departmentForm, code: e.target.value })}/></Field><Field label="Leader"><select value={departmentForm.leader_user_id} onChange={e => setDepartmentForm({ ...departmentForm, leader_user_id: e.target.value })}><option value="">Unassigned</option>{userOptions.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}</select></Field><button disabled={busy}>Add department</button></form>
      </section>
      <section className="setup-panel"><div className="setup-heading"><div><p className="eyebrow">MARKET OWNERSHIP</p><h3>Territories</h3></div><span>{data.territories.length} recorded</span></div>
        {data.territories.length ? <div className="setup-records">{data.territories.map(item => <article key={item.id}><span>{item.name.slice(0, 2).toUpperCase()}</span><div><strong>{item.name}</strong><small>{item.states || 'States not recorded'} · {item.manager_name || 'Manager not assigned'}</small></div><em>{item.status}</em></article>)}</div> : <EmptyState>No territories recorded. Add the first owned market.</EmptyState>}
        <form className="setup-inline-form" onSubmit={saveTerritory}><Field label="Territory name"><input required value={territoryForm.name} onChange={e => setTerritoryForm({ ...territoryForm, name: e.target.value })}/></Field><Field label="States / regions"><input value={territoryForm.states} onChange={e => setTerritoryForm({ ...territoryForm, states: e.target.value })} placeholder="TN, KY, AL"/></Field><Field label="Manager"><select value={territoryForm.manager_user_id} onChange={e => setTerritoryForm({ ...territoryForm, manager_user_id: e.target.value })}><option value="">Unassigned</option>{userOptions.map(user => <option key={user.id} value={user.id}>{user.name}</option>)}</select></Field><button disabled={busy}>Add territory</button></form>
      </section>
    </div>}

    {active === 'facilities' && <div className="setup-facility-workspace">
      <aside className="setup-panel setup-facility-index"><div className="setup-heading"><div><p className="eyebrow">FACILITIES</p><h3>Onboarding queue</h3></div><span>{data.facilities.length}</span></div>
        <div>{data.facilities.map(facility => { const progress = facilitySetupProgress(facility); return <button key={facility.id} className={facility.id === facilityForm.facility_id ? 'active' : ''} onClick={() => chooseFacility(facility.id)}><span><strong>{facility.name}</strong><small>{facility.city}, {facility.state}</small></span><em>{progress.percent}%</em></button> })}</div>
      </aside>
      {selectedFacility ? <form className="setup-panel setup-facility-form" onSubmit={event => { event.preventDefault(); save('save_facility', facilityForm, `${selectedFacility.name} onboarding saved.`) }}>
        <div className="setup-heading setup-facility-heading"><div><p className="eyebrow">FACILITY OPERATING RECORD</p><h3>{selectedFacility.name}</h3><span>{selectedFacility.address} · {selectedFacility.city}, {selectedFacility.state}</span></div><ProgressRing value={facilityProgress.percent}/></div>
        {facilityProgress.missing.length > 0 && <div className="setup-missing"><strong>Still required</strong>{facilityProgress.missing.map(item => <span key={item}>{item}</span>)}</div>}
        <fieldset><legend>Regulatory identity</legend><div className="setup-form-grid setup-form-grid--three">
          <Field label="Regulatory jurisdiction"><select value={facilityForm.regulatory_jurisdiction} onChange={e => setFacilityForm({ ...facilityForm, regulatory_jurisdiction: e.target.value })}><option value="">Select authority</option><option>USDA FSIS</option><option>FDA</option><option>Dual jurisdiction</option><option>State / local</option></select></Field>
          <Field label="USDA establishment number"><input value={facilityForm.usda_establishment_number} onChange={e => setFacilityForm({ ...facilityForm, usda_establishment_number: e.target.value })} placeholder="M, P, V or G number"/></Field>
          <Field label="FDA registration number"><input value={facilityForm.fda_registration_number} onChange={e => setFacilityForm({ ...facilityForm, fda_registration_number: e.target.value })}/></Field>
          <Field label="Facility type"><input value={facilityForm.facility_type} onChange={e => setFacilityForm({ ...facilityForm, facility_type: e.target.value })} placeholder="Meat processing, bakery…"/></Field>
          <Field label="Certification standard"><input value={facilityForm.certification_standard} onChange={e => setFacilityForm({ ...facilityForm, certification_standard: e.target.value })} placeholder="SQF, BRCGS…"/></Field>
          <Field label="Certification level"><input value={facilityForm.certification_level} onChange={e => setFacilityForm({ ...facilityForm, certification_level: e.target.value })}/></Field>
        </div></fieldset>
        <fieldset><legend>Production footprint</legend><div className="setup-form-grid setup-form-grid--three">
          <Field label="Operating shifts"><input value={facilityForm.operating_shifts} onChange={e => setFacilityForm({ ...facilityForm, operating_shifts: e.target.value })} placeholder="2 production + 1 sanitation"/></Field>
          <Field label="Production areas"><input value={facilityForm.production_areas} onChange={e => setFacilityForm({ ...facilityForm, production_areas: e.target.value })} placeholder="Raw, cook, RTE, warehouse"/></Field>
          <Field label="Production lines"><input value={facilityForm.production_lines} onChange={e => setFacilityForm({ ...facilityForm, production_lines: e.target.value })}/></Field>
          <Field label="Products" wide><textarea value={facilityForm.products} onChange={e => setFacilityForm({ ...facilityForm, products: e.target.value })}/></Field>
          <Field label="Allergens"><textarea value={facilityForm.allergens} onChange={e => setFacilityForm({ ...facilityForm, allergens: e.target.value })}/></Field>
        </div></fieldset>
        <fieldset><legend>Sanitation and accountability</legend><div className="setup-form-grid setup-form-grid--three">
          <Field label="Sanitation model"><select value={facilityForm.sanitation_model} onChange={e => setFacilityForm({ ...facilityForm, sanitation_model: e.target.value })}><option value="">Select model</option><option>In-house</option><option>Contract</option><option>Hybrid</option><option>Unknown</option></select></Field>
          <Field label="Sanitation provider"><input value={facilityForm.sanitation_provider} onChange={e => setFacilityForm({ ...facilityForm, sanitation_provider: e.target.value })} placeholder="Company name if contracted"/></Field>
          <div/>
          {[['fsqa_owner_user_id', 'FSQA owner'], ['sanitation_owner_user_id', 'Sanitation owner'], ['sales_owner_user_id', 'Sales owner']].map(([key, label]) => <Field label={label} key={key}><select value={facilityForm[key] || ''} onChange={e => setFacilityForm({ ...facilityForm, [key]: e.target.value })}><option value="">Unassigned</option>{userOptions.map(user => <option key={user.id} value={user.id}>{user.name} · {user.title || user.role}</option>)}</select></Field>)}
        </div></fieldset>
        <div className="setup-savebar"><span>{facilityProgress.percent === 100 ? 'Facility foundation complete' : `${facilityProgress.missing.length} foundation fields remaining`}</span><button disabled={busy}>{busy ? 'Saving…' : 'Save facility onboarding'}</button></div>
      </form> : <EmptyState>Add a facility in Plants before starting onboarding.</EmptyState>}
    </div>}
  </div>
}
