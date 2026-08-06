import { useEffect, useMemo, useState } from 'react'
import './AutomationPage.css'
import ExecutiveCommandLayer from './ExecutiveCommandLayer'

const safeJson = async response => {
  if (!response.ok) throw new Error(`${response.url}: ${response.status}`)
  return response.json()
}

const nameOf = item => item?.name || item?.firm || item?.company || item?.facility_name || item?.title || 'Unknown facility'
const locationOf = item => [item?.city, item?.state].filter(Boolean).join(', ') || 'Location unavailable'
const priorityRank = { Critical: 4, High: 3, Medium: 2, Low: 1 }
const mapSearch = (query, facility) => {
  const location = [facility?.address, facility?.city, facility?.state, facility?.zip].filter(Boolean).join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${query} near ${location || nameOf(facility)}`)}`
}

function Badge({ children, tone = '' }) {
  return <span className={`elite-badge ${String(tone).toLowerCase()}`}>{children}</span>
}

function MetricCard({ label, value, detail, tone, onClick }) {
  return <button className={`elite-metric ${tone || ''}`} onClick={onClick} type="button">
    <span>{label}</span>
    <strong>{value}</strong>
    <small>{detail}</small>
    <i>Open →</i>
  </button>
}

export default function AutomationPage() {
  const [tab, setTab] = useState('growth')
  const [data, setData] = useState({ facilities: [], recalls: [], projects: [] })
  const [selectedFacilityId, setSelectedFacilityId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    Promise.all([
      fetch('/api/facilities').then(safeJson),
      fetch('/api/recalls').then(safeJson),
      fetch('/api/projects').then(safeJson),
    ]).then(([facilities, recalls, projects]) => {
      const next = {
        facilities: facilities.facilities || [],
        recalls: recalls.results || [],
        projects: projects.results || [],
      }
      setData(next)
      if (next.facilities[0]) setSelectedFacilityId(String(next.facilities[0].id))
    }).catch(loadError => setError(loadError.message)).finally(() => setLoading(false))
  }, [])

  const selectedFacility = data.facilities.find(item => String(item.id) === String(selectedFacilityId)) || data.facilities[0]
  const highRecalls = data.recalls.filter(item => ['Critical', 'High'].includes(item.priority)).length
  const highProjects = data.projects.filter(item => ['Critical', 'High'].includes(item.priority)).length

  const intelligence = useMemo(() => {
    const recallRows = data.recalls.map(item => ({
      id: `recall-${item.id}`,
      type: 'Recall',
      title: nameOf(item),
      subtitle: item.product || item.reason || 'Official recall record',
      priority: item.priority || 'Medium',
      location: locationOf(item),
      source: item.source || 'Official source',
      date: item.report_date || item.published_date || item.date || '',
      url: item.source_url || '#',
    }))
    const projectRows = data.projects.map(item => ({
      id: `project-${item.id}`,
      type: 'New build / expansion',
      title: item.title || nameOf(item),
      subtitle: item.description || item.stage || 'Public project signal',
      priority: item.priority || 'Medium',
      location: locationOf(item),
      source: item.source_name || item.source || 'Public source',
      date: item.project_date || item.date || '',
      url: item.source_url || item.link || '#',
    }))
    return [...recallRows, ...projectRows]
      .filter(item => !search || JSON.stringify(item).toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0) || String(b.date).localeCompare(String(a.date)))
  }, [data, search])

  const filteredFacilities = useMemo(() => data.facilities.filter(item => {
    if (!search) return true
    return JSON.stringify(item).toLowerCase().includes(search.toLowerCase())
  }), [data.facilities, search])

  if (loading) return <div className="elite-loading">Loading Santera Executive OS…</div>

  return <div className="automation-page elite-os">
    {error && <div className="elite-error">Live intelligence warning: {error}</div>}

    <section className="elite-hero">
      <div className="elite-hero-copy">
        <p className="eyebrow">SANTERA ENTERPRISE · CONTRACT SANITATION OPERATING SYSTEM</p>
        <h2>Find the work. Win the work. Operate it flawlessly.</h2>
        <p>One executive platform for FDA and USDA recalls, new construction, facility intelligence, sales, travel, CRM, sanitation operations, chemicals, SSOPs, compliance, workforce, and customer delivery.</p>
        <div className="elite-hero-actions">
          <button onClick={() => setTab('growth')}>Open Growth Command</button>
          <button className="secondary" onClick={() => setTab('operations')}>Open Sanitation Operations</button>
        </div>
      </div>
      <div className="elite-identity">
        <div className="elite-avatar">TB</div>
        <span>Regional command</span>
        <strong>Travis Blevins</strong>
        <small>Regional Manager · StartKleen</small>
        <div><i /> Live intelligence connected</div>
      </div>
    </section>

    <section className="elite-metrics">
      <MetricCard label="Facility records" value={data.facilities.length} detail="Live facility database" tone="blue" onClick={() => setTab('facilities')} />
      <MetricCard label="Priority recalls" value={highRecalls} detail={`${data.recalls.length} total FDA / USDA records`} tone="red" onClick={() => setTab('growth')} />
      <MetricCard label="Priority growth signals" value={highProjects} detail={`${data.projects.length} new build and expansion records`} tone="gold" onClick={() => setTab('growth')} />
      <MetricCard label="Sanitation OS" value="Ready" detail="Operations workspace foundation" tone="green" onClick={() => setTab('operations')} />
    </section>

    <section className="elite-toolbar">
      <nav>
        {[
          ['growth', 'Growth Command'],
          ['facilities', 'Facility Intelligence'],
          ['travel', 'Travel & Territory'],
          ['crm', 'Sales CRM'],
          ['operations', 'Sanitation Operations'],
        ].map(([id, label]) => <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>)}
      </nav>
      <label><span>⌕</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search facilities, recalls, projects…" /></label>
    </section>

    {tab === 'growth' && <section className="elite-grid growth-layout">
      <article className="elite-panel span-2">
        <div className="elite-heading"><div><p className="eyebrow">FRONTLINE SALES INTELLIGENCE</p><h3>Highest-priority opportunities</h3></div><Badge tone="purple">{intelligence.length} signals</Badge></div>
        <div className="elite-signal-list">
          {intelligence.slice(0, 12).map(item => <a key={item.id} href={item.url} target="_blank" rel="noreferrer" className="elite-signal">
            <div className={`signal-icon ${item.type === 'Recall' ? 'recall' : 'build'}`}>{item.type === 'Recall' ? 'R' : 'B'}</div>
            <div><strong>{item.title}</strong><p>{item.subtitle}</p><small>{item.type} · {item.source} · {item.location}</small></div>
            <Badge tone={item.priority}>{item.priority}</Badge>
            <span className="row-arrow">↗</span>
          </a>)}
          {!intelligence.length && <div className="elite-empty">No live intelligence matches the current search.</div>}
        </div>
      </article>
      <article className="elite-panel executive-brief">
        <div className="elite-heading"><div><p className="eyebrow">EXECUTIVE BRIEF</p><h3>Today’s growth focus</h3></div></div>
        <div className="brief-stat"><strong>{highRecalls}</strong><span>priority recall opportunities</span></div>
        <div className="brief-stat"><strong>{highProjects}</strong><span>priority construction or expansion signals</span></div>
        <div className="brief-stat"><strong>{data.facilities.length}</strong><span>facilities ready for territory review</span></div>
        <button onClick={() => setTab('facilities')}>Review facility portfolio</button>
      </article>
      <article className="elite-panel quick-actions">
        <div className="elite-heading"><div><p className="eyebrow">ONE-CLICK EXECUTION</p><h3>Sales actions</h3></div></div>
        {['Create cold-call list', 'Draft verified outreach', 'Schedule plant visit', 'Build territory route', 'Open proposal pipeline', 'Review bid opportunities'].map(action => <button key={action}>{action}<span>→</span></button>)}
      </article>
    </section>}

    {tab === 'facilities' && <section className="elite-panel">
      <div className="elite-heading"><div><p className="eyebrow">FACILITY INTELLIGENCE</p><h3>Food manufacturing portfolio</h3></div><Badge tone="blue">{filteredFacilities.length} facilities</Badge></div>
      <div className="elite-facility-grid">
        {filteredFacilities.map(facility => <button key={facility.id} className="elite-facility-card" onClick={() => { setSelectedFacilityId(String(facility.id)); setTab('travel') }}>
          <div className="facility-card-top"><div className="facility-monogram">{nameOf(facility).slice(0, 2).toUpperCase()}</div><Badge tone={facility.priority || 'Medium'}>{facility.priority || 'Medium'}</Badge></div>
          <h3>{nameOf(facility)}</h3>
          <p>{locationOf(facility)}</p>
          <div className="facility-data"><span>Employees<strong>{facility.employees || 'Not recorded'}</strong></span><span>Square feet<strong>{facility.square_feet || 'Not recorded'}</strong></span></div>
          <div className="facility-card-actions"><span>Open travel intelligence</span><b>→</b></div>
        </button>)}
        {!filteredFacilities.length && <div className="elite-empty">No facilities match the current search.</div>}
      </div>
    </section>}

    {tab === 'travel' && <section className="elite-grid travel-layout">
      <article className="elite-panel travel-selector">
        <div className="elite-heading"><div><p className="eyebrow">TRAVEL & TERRITORY</p><h3>Selected facility</h3></div></div>
        <select value={selectedFacilityId} onChange={event => setSelectedFacilityId(event.target.value)}>
          {data.facilities.map(item => <option key={item.id} value={item.id}>{nameOf(item)} — {locationOf(item)}</option>)}
        </select>
        <div className="selected-facility"><strong>{nameOf(selectedFacility)}</strong><span>{locationOf(selectedFacility)}</span><p>{selectedFacility?.address || 'Street address not recorded'}</p></div>
        <a href={mapSearch('directions', selectedFacility)} target="_blank" rel="noreferrer" className="primary-link">Open facility map ↗</a>
      </article>
      <article className="elite-panel span-2">
        <div className="elite-heading"><div><p className="eyebrow">FIELD SUPPORT</p><h3>Plan the complete trip</h3></div></div>
        <div className="travel-card-grid">
          {[
            ['Airports', 'commercial airport', 'A'],
            ['Hotels', 'hotel', 'H'],
            ['Restaurants', 'restaurant', 'R'],
            ['Short-term rentals', 'vacation rental', 'S'],
            ['Rental cars', 'rental car', 'C'],
            ['Nearby prospects', 'food manufacturing facility', 'P'],
          ].map(([title, query, icon]) => <a key={title} href={mapSearch(query, selectedFacility)} target="_blank" rel="noreferrer" className="travel-action-card"><div>{icon}</div><strong>{title}</strong><span>Search near {nameOf(selectedFacility)}</span><b>Open map ↗</b></a>)}
        </div>
      </article>
    </section>}

    {tab === 'crm' && <section className="elite-grid crm-layout">
      <article className="elite-panel span-2"><div className="elite-heading"><div><p className="eyebrow">SANITATION SALES CRM</p><h3>Pipeline operating model</h3></div><button className="elite-primary">Create opportunity</button></div><div className="pipeline-board">{['Intelligence', 'Qualified', 'Contacted', 'Plant Visit', 'Proposal', 'Negotiation', 'Won'].map((stage, index) => <div key={stage}><span>0{index + 1}</span><strong>{stage}</strong><small>{index < 3 ? 'Frontline growth' : index < 6 ? 'Active pursuit' : 'Mobilization'}</small></div>)}</div></article>
      <article className="elite-panel"><div className="elite-heading"><div><p className="eyebrow">OUTREACH</p><h3>Three creation paths</h3></div></div>{['Use approved template', 'Write a new email', 'Generate with AI, then verify'].map(item => <button className="wide-action" key={item}>{item}<span>→</span></button>)}</article>
      <article className="elite-panel"><div className="elite-heading"><div><p className="eyebrow">FOLLOW-UP CONTROL</p><h3>Never lose the next step</h3></div></div><p className="panel-copy">Every call, email, plant visit, recall signal, bid, and proposal should end with an owner and follow-up date.</p><button className="wide-action">Schedule follow-up<span>→</span></button><button className="wide-action">Open calendar<span>→</span></button></article>
    </section>}

    {tab === 'operations' && <section className="elite-grid operations-layout">
      <article className="elite-panel span-2"><div className="elite-heading"><div><p className="eyebrow">CONTRACT SANITATION OPERATIONS</p><h3>Complete operating system</h3></div><Badge tone="green">Foundation active</Badge></div><div className="operations-card-grid">{[
        ['SSOPs', 'Controlled procedures, revisions, approvals, training and execution'],
        ['Master Sanitation', 'Recurring schedules, ownership, evidence and escalation'],
        ['Pre-Op', 'Inspection, re-clean, verification and production release'],
        ['NR + CAPA', 'Root cause, corrective action, effectiveness and closure'],
        ['Verification', 'ATP, allergen, micro and environmental monitoring'],
        ['Chemicals', 'Inventory, SDS, concentration, titration, usage and cost'],
        ['Equipment Risk', 'Hygienic design, harborage, work orders and reinspection'],
        ['Workforce', 'Staffing, attendance, training, productivity and labor'],
        ['Audits', 'SQF, BRCGS, FDA, USDA, customer and internal readiness'],
        ['Documents & PDF', 'Controlled records, signatures, versioning and audit packets'],
      ].map(([title, detail], index) => <button key={title}><span>{String(index + 1).padStart(2, '0')}</span><strong>{title}</strong><p>{detail}</p><b>Open module →</b></button>)}</div></article>
      <article className="elite-panel role-panel"><div className="elite-heading"><div><p className="eyebrow">ROLE-BASED COMMAND</p><h3>Leadership structure</h3></div></div>{['CEO', 'COO', 'CFO', 'Managing Director', 'Chief of Staff', 'Regional Manager', 'Area Manager', 'Wins Manager', 'Site Manager', 'Supervisor'].map(role => <div key={role}><span>{role}</span><Badge tone={role === 'Regional Manager' ? 'blue' : ''}>{role === 'Regional Manager' ? 'Current' : 'Configured'}</Badge></div>)}</article>
      <article className="elite-panel"><div className="elite-heading"><div><p className="eyebrow">CONNECTED ENTERPRISE</p><h3>Integrations</h3></div></div>{['Microsoft Teams', 'Outlook Mail', 'Outlook Calendar', 'Apple Calendar', 'SharePoint / OneDrive', 'PDF Engine'].map(item => <button className="wide-action" key={item}>{item}<Badge tone="cyan">Planned</Badge></button>)}</article>
    </section>}

    <ExecutiveCommandLayer
      activeTab={tab}
      onNavigate={setTab}
      intelligenceCount={highRecalls + highProjects}
      facilityCount={data.facilities.length}
    />
  </div>
}
