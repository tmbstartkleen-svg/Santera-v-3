import { useEffect, useMemo, useState } from 'react'
import './CRMPage.css'
import './CRMOpportunityEngine.css'
import './CRMReport.css'
import { buildTerritorySummaries } from '../lib/territoryIntelligence'
import { shouldUseServerList } from '../lib/operatingData'

const STAGES = ['Lead', 'Qualified', 'Discovery', 'Proposal', 'Technical Review', 'Negotiation', 'Awarded', 'Implementation', 'Active Customer']
const PROBABILITY = { Lead: 10, Qualified: 25, Discovery: 40, Proposal: 60, 'Technical Review': 70, Negotiation: 80, Awarded: 100, Implementation: 100, 'Active Customer': 100 }

const defaultContacts = []
const defaultTemplates = [
  { id: 'plant-visit', name: 'Plant visit introduction', subject: 'Introduction and facility visit request', body: `Hi {{first_name}},\n\nMy name is {{sender_name}}, and I am the Regional Manager for StartKleen. I would appreciate the opportunity to introduce our third-generation food safety and sanitation company and learn more about {{facility_name}}.\n\nWe support food manufacturing facilities with multi-shift sanitation coverage, transition planning, chemical solutions, and transparent operational reviews. Even if you are satisfied with your current provider, I would value the opportunity to connect and tour the facility.\n\nThank you,\n{{sender_name}}` },
  { id: 'fsqa', name: 'FSQA introduction', subject: 'Food safety and sanitation introduction', body: `Hi {{first_name}},\n\nI wanted to introduce myself and StartKleen. We provide third-party sanitation services for food manufacturing facilities, with a strong focus on food safety, documentation, accountability, and dependable multi-shift coverage.\n\nI would welcome a brief conversation about {{facility_name}} and any sanitation or operational priorities your team is working through.\n\nBest,\n{{sender_name}}` },
]

function loadStored(key, fallback) {
  try { const stored = window.localStorage.getItem(key); return stored ? JSON.parse(stored) : fallback } catch { return fallback }
}
function saveStored(key, value) { window.localStorage.setItem(key, JSON.stringify(value)) }
async function fetchJSON(url, options) {
  const response = await fetch(url, options)
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `Request failed: ${response.status}`)
  return data
}
function money(value) { return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(value || 0)) }
function StatusPill({ children, tone = 'neutral' }) { return <span className={`crm-status crm-status--${tone}`}>{children}</span> }

function CRMReportDashboard({ opportunities, contacts, territorySummaries, onOpenPipeline }) {
  const [period, setPeriod] = useState('all')
  const report = useMemo(() => {
    const days = period === 'all' ? null : Number(period)
    const cutoff = days ? Date.now() - days * 86400000 : 0
    const scoped = opportunities.filter(item => {
      if (!cutoff) return true
      const timestamp = Date.parse(item.lastActivity || item.createdAt || '')
      return Number.isFinite(timestamp) && timestamp >= cutoff
    })
    const stageRows = STAGES.map(stage => {
      const items = scoped.filter(item => item.stage === stage)
      const value = items.reduce((sum, item) => sum + Number(item.annualValue || 0), 0)
      return { stage, count: items.length, value, weighted: items.reduce((sum, item) => sum + Number(item.annualValue || 0) * Number(item.probability || 0) / 100, 0) }
    })
    const ownerMap = new Map()
    scoped.forEach(item => {
      const owner = item.owner || 'Unassigned'
      const current = ownerMap.get(owner) || { owner, deals: 0, pipeline: 0, weighted: 0 }
      current.deals += 1
      current.pipeline += Number(item.annualValue || 0)
      current.weighted += Number(item.annualValue || 0) * Number(item.probability || 0) / 100
      ownerMap.set(owner, current)
    })
    const pipeline = stageRows.reduce((sum, item) => sum + item.value, 0)
    const weighted = stageRows.reduce((sum, item) => sum + item.weighted, 0)
    const won = scoped.filter(item => ['Awarded', 'Implementation', 'Active Customer'].includes(item.stage))
    const awarded = won.reduce((sum, item) => sum + Number(item.annualValue || 0), 0)
    const verifiedContacts = contacts.filter(item => Number(item.confidence || 0) >= 85).length
    return {
      scoped,
      stageRows,
      owners: [...ownerMap.values()].sort((a, b) => b.weighted - a.weighted),
      pipeline,
      weighted,
      awarded,
      winRate: scoped.length ? Math.round((won.length / scoped.length) * 100) : 0,
      verifiedContacts,
      maxStageValue: Math.max(...stageRows.map(item => item.value), 1),
    }
  }, [contacts, opportunities, period])

  const recent = [...report.scoped].sort((a, b) => Date.parse(b.lastActivity || 0) - Date.parse(a.lastActivity || 0)).slice(0, 6)

  return (
    <section className="crm-report" aria-label="CRM reporting dashboard">
      <header className="crm-report__masthead">
        <div>
          <p className="crm-eyebrow">REVENUE OPERATIONS · LIVE REPORT</p>
          <h3>Sales performance overview</h3>
          <p>One governed view of pipeline health, forecast value, territory opportunity, and team activity.</p>
        </div>
        <div className="crm-report__controls" aria-label="Report period">
          {[['30', '30 days'], ['90', '90 days'], ['365', '12 months'], ['all', 'All time']].map(([value, label]) => (
            <button className={period === value ? 'is-active' : ''} key={value} type="button" onClick={() => setPeriod(value)}>{label}</button>
          ))}
        </div>
      </header>

      <div className="crm-report__kpis">
        <article><span>Open pipeline</span><strong>{money(report.pipeline)}</strong><small>{report.scoped.length} tracked opportunities</small></article>
        <article><span>Weighted forecast</span><strong>{money(report.weighted)}</strong><small>Probability-adjusted revenue</small></article>
        <article><span>Awarded revenue</span><strong>{money(report.awarded)}</strong><small>Awarded through active customer</small></article>
        <article><span>Conversion rate</span><strong>{report.winRate}%</strong><small>Pipeline reaching awarded status</small></article>
        <article><span>Verified contacts</span><strong>{report.verifiedContacts}</strong><small>{contacts.length} total decision-maker records</small></article>
      </div>

      <div className="crm-report__layout">
        <article className="crm-report-card crm-report-card--wide">
          <header><div><span>FORECAST</span><h4>Pipeline value by stage</h4></div><button type="button" onClick={onOpenPipeline}>Open pipeline</button></header>
          <div className="crm-report-bars">
            {report.stageRows.map(item => (
              <div className="crm-report-bar" key={item.stage}>
                <span>{item.stage}</span>
                <div><i style={{ width: `${Math.max(item.value ? 5 : 0, (item.value / report.maxStageValue) * 100)}%` }} /></div>
                <strong>{money(item.value)}</strong>
                <small>{item.count}</small>
              </div>
            ))}
          </div>
        </article>

        <article className="crm-report-card crm-report-card--funnel">
          <header><div><span>FUNNEL</span><h4>Deal progression</h4></div></header>
          <div className="crm-report-funnel">
            {report.stageRows.slice(0, 6).map((item, index) => (
              <div key={item.stage} style={{ width: `${100 - index * 9}%` }}><span>{item.stage}</span><strong>{item.count}</strong></div>
            ))}
          </div>
        </article>

        <article className="crm-report-card crm-report-card--territory">
          <header><div><span>TERRITORIES</span><h4>Highest opportunity markets</h4></div></header>
          <div className="crm-report-ranking">
            {territorySummaries.slice(0, 6).map((territory, index) => (
              <div key={territory.state}><em>{String(index + 1).padStart(2, '0')}</em><span><strong>{territory.state}</strong><small>{territory.facilities.length} facilities · {territory.recalls.length} recalls</small></span><b>{money(territory.weightedPipeline)}</b></div>
            ))}
            {!territorySummaries.length && <p>No territory records are available yet.</p>}
          </div>
        </article>

        <article className="crm-report-card crm-report-card--owners">
          <header><div><span>OWNERSHIP</span><h4>Pipeline by owner</h4></div></header>
          <div className="crm-report-table">
            <div className="crm-report-table__head"><span>Owner</span><span>Deals</span><span>Pipeline</span><span>Forecast</span></div>
            {report.owners.slice(0, 6).map(item => <div key={item.owner}><strong>{item.owner}</strong><span>{item.deals}</span><span>{money(item.pipeline)}</span><b>{money(item.weighted)}</b></div>)}
            {!report.owners.length && <p>No owner activity is available for this period.</p>}
          </div>
        </article>

        <article className="crm-report-card crm-report-card--activity">
          <header><div><span>ACTIVITY</span><h4>Recent opportunity movement</h4></div></header>
          <div className="crm-report-activity">
            {recent.map(item => <button type="button" key={item.id} onClick={onOpenPipeline}><i /><span><strong>{item.facility}</strong><small>{item.stage} · {item.owner || 'Unassigned'}</small></span><b>{money(item.annualValue)}</b></button>)}
            {!recent.length && <p>No opportunity activity is available for this period.</p>}
          </div>
        </article>
      </div>
    </section>
  )
}

export default function CRMPage({ facilities = [], recalls = [], projects = [], onSelectFacility, onNavigate }) {
  const [activeTab, setActiveTab] = useState('reports')
  const [contacts, setContacts] = useState(() => loadStored('santera-crm-contacts', defaultContacts))
  const [templates, setTemplates] = useState(() => loadStored('santera-crm-templates', defaultTemplates))
  const [drafts, setDrafts] = useState(() => loadStored('santera-crm-drafts', []))
  const [opportunities, setOpportunities] = useState(() => loadStored('santera-crm-opportunities', []))
  const [selectedTemplateId, setSelectedTemplateId] = useState(defaultTemplates[0].id)
  const [search, setSearch] = useState('')
  const [selectedOpportunity, setSelectedOpportunity] = useState(null)
  const [templateForm, setTemplateForm] = useState({ name: '', subject: '', body: '' })
  const [dataMode, setDataMode] = useState('Browser local fallback')
  const [dataError, setDataError] = useState('')

  useEffect(() => {
    let mounted = true

    async function loadCRM() {
      try {
        const data = await fetchJSON('/api/crm')
        if (!mounted) return
        const nextTemplates = data.templates?.length ? data.templates : loadStored('santera-crm-templates', defaultTemplates)
        const localOpportunities = loadStored('santera-crm-opportunities', [])
        const localContacts = loadStored('santera-crm-contacts', defaultContacts)
        const localDrafts = loadStored('santera-crm-drafts', [])
        setOpportunities(shouldUseServerList(data.opportunities, localOpportunities) ? data.opportunities || [] : localOpportunities)
        setContacts(shouldUseServerList(data.contacts, localContacts) ? data.contacts || [] : localContacts)
        setTemplates(nextTemplates.length ? nextTemplates : defaultTemplates)
        setDrafts(shouldUseServerList(data.drafts, localDrafts) ? data.drafts || [] : localDrafts)
        setDataMode(data.mode === 'shared' ? 'Shared D1 CRM' : 'Browser local fallback')
        setDataError('')
      } catch (error) {
        if (!mounted) return
        setDataMode('Browser local fallback')
        setDataError(error.message)
      }
    }

    loadCRM()
    return () => { mounted = false }
  }, [])

  const selectedTemplate = templates.find(item => item.id === selectedTemplateId) || templates[0]
  const facilityRows = useMemo(() => {
    const query = search.trim().toLowerCase()
    return facilities.filter(item => !query || JSON.stringify(item).toLowerCase().includes(query)).slice(0, 40)
  }, [facilities, search])

  const metrics = useMemo(() => {
    const pipeline = opportunities.reduce((sum, item) => sum + Number(item.annualValue || 0), 0)
    const weighted = opportunities.reduce((sum, item) => sum + Number(item.annualValue || 0) * (Number(item.probability || 0) / 100), 0)
    const awarded = opportunities.filter(item => ['Awarded', 'Implementation', 'Active Customer'].includes(item.stage)).reduce((sum, item) => sum + Number(item.annualValue || 0), 0)
    return { pipeline, weighted, awarded, active: opportunities.length }
  }, [opportunities])

  const territorySummaries = useMemo(() => (
    buildTerritorySummaries({ facilities, recalls, projects, opportunities }).slice(0, 12)
  ), [facilities, opportunities, projects, recalls])
  const highPriorityRecalls = recalls.filter(item => ['Critical', 'High'].includes(item.priority)).length
  const highPriorityProjects = projects.filter(item => ['Critical', 'High'].includes(item.priority) || Number(item.score || 0) >= 75).length

  async function saveCRM(action, payload) {
    try {
      await fetchJSON('/api/crm', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, ...payload }),
      })
      setDataMode('Shared D1 CRM')
      setDataError('')
    } catch (error) {
      setDataMode('Browser local fallback')
      setDataError(error.message)
    }
  }
  function persistOpportunities(next) { setOpportunities(next); saveStored('santera-crm-opportunities', next) }
  function createOpportunity(facility) {
    const name = facility.name || facility.facility_name || facility.company || 'Unnamed facility'
    const existing = opportunities.find(item => String(item.facilityId) === String(facility.id))
    if (existing) { setSelectedOpportunity(existing); setActiveTab('pipeline'); return }
    const opportunity = {
      id: `opportunity-${Date.now()}`,
      facilityId: facility.id,
      facility: name,
      location: [facility.city, facility.state].filter(Boolean).join(', ') || 'Location pending',
      stage: 'Lead', probability: 10, annualValue: 500000,
      expectedStart: '', currentProvider: '', competition: '', owner: 'Travis Blevins',
      multiShift: 'Unknown', lastActivity: new Date().toISOString(), notes: '',
    }
    persistOpportunities([opportunity, ...opportunities])
    void saveCRM('save_opportunity', { opportunity })
    setSelectedOpportunity(opportunity)
    setActiveTab('pipeline')
  }
  function updateOpportunity(id, patch) {
    let changed
    const next = opportunities.map(item => {
      if (item.id !== id) return item
      changed = { ...item, ...patch, lastActivity: new Date().toISOString() }
      return changed
    })
    persistOpportunities(next)
    if (changed) void saveCRM('save_opportunity', { opportunity: changed })
    setSelectedOpportunity(current => current?.id === id ? { ...current, ...patch, lastActivity: changed?.lastActivity || current.lastActivity } : current)
  }
  function moveStage(opportunity, direction) {
    const current = STAGES.indexOf(opportunity.stage)
    const nextIndex = Math.max(0, Math.min(STAGES.length - 1, current + direction))
    const stage = STAGES[nextIndex]
    updateOpportunity(opportunity.id, { stage, probability: PROBABILITY[stage] })
  }
  function addContactForFacility(facility) {
    const facilityName = facility.name || facility.facility_name || facility.company || 'Facility'
    if (contacts.some(item => item.facility === facilityName)) return setActiveTab('contacts')
    const contact = { id: `contact-${Date.now()}`, facilityId: facility.id || '', name: 'Management contact research needed', title: 'Plant Manager / FSQA Manager', facility: facilityName, email: '', status: 'Pending verification', confidence: 0 }
    const next = [contact, ...contacts.filter(item => item.id !== 'contact-1')]
    void saveCRM('save_contact', { contact })
    setContacts(next); saveStored('santera-crm-contacts', next); setActiveTab('contacts')
  }
  function createDraft(facility) {
    const facilityName = facility.name || facility.facility_name || facility.company || 'Facility'
    const contact = contacts.find(item => item.facility === facilityName)
    const draft = { id: `draft-${Date.now()}`, facilityId: facility.id, templateId: selectedTemplate?.id || '', facility: facilityName, contact: contact?.name || 'Decision maker not selected', email: contact?.email || '', subject: selectedTemplate?.subject || 'Introduction', body: (selectedTemplate?.body || '').replaceAll('{{first_name}}', contact?.name?.split(' ')[0] || 'there').replaceAll('{{facility_name}}', facilityName).replaceAll('{{sender_name}}', 'Travis Blevins'), status: 'Draft', createdAt: new Date().toISOString() }
    const next = [draft, ...drafts]; setDrafts(next); saveStored('santera-crm-drafts', next); setActiveTab('drafts')
    void saveCRM('save_draft', { draft })
  }
  function updateDraftStatus(id, status) {
    const next = drafts.map(item => item.id === id ? { ...item, status, updatedAt: new Date().toISOString() } : item)
    setDrafts(next); saveStored('santera-crm-drafts', next)
    void saveCRM('update_draft_status', { id, status })
  }
  function addTemplate(event) {
    event.preventDefault()
    if (!templateForm.name.trim() || !templateForm.subject.trim() || !templateForm.body.trim()) return
    const template = { id: `template-${Date.now()}`, name: templateForm.name.trim(), subject: templateForm.subject.trim(), body: templateForm.body.trim() }
    const next = [...templates, template]; setTemplates(next); saveStored('santera-crm-templates', next); setSelectedTemplateId(template.id); setTemplateForm({ name: '', subject: '', body: '' })
    void saveCRM('save_template', { template })
  }

  return (
    <div className="crm-page">
      <section className="crm-hero">
        <div><p className="crm-eyebrow">SALES + CUSTOMER ACQUISITION COMMAND</p><h2>Sanitation CRM built around territory growth.</h2><p>Convert facility intelligence, USDA/FDA recall pressure, and new construction signals into qualified opportunities, forecast annual sanitation revenue, coordinate outreach, and manage every account through implementation.</p></div>
        <div className="crm-hero__stats"><div><span>Pipeline</span><strong>{money(metrics.pipeline)}</strong></div><div><span>Weighted</span><strong>{money(metrics.weighted)}</strong></div><div><span>Opportunities</span><strong>{metrics.active}</strong></div></div>
      </section>

      <section className={`crm-data-strip ${dataError ? 'is-warning' : 'is-live'}`}>
        <strong>{dataMode}</strong>
        <span>{dataError ? `D1 save unavailable: ${dataError}. Local fallback remains active.` : 'Opportunities, contacts, templates, drafts, and CRM activity save through Santera API.'}</span>
      </section>

      <section className="crm-sales-focus" aria-label="Sales signal priorities">
        <button type="button" onClick={() => setActiveTab('territories')}>
          <span>Territory ownership</span>
          <strong>{territorySummaries.length.toLocaleString()}</strong>
          <small>Ranked territories using facilities, recalls, construction, and pipeline.</small>
        </button>
        <button type="button" onClick={() => onNavigate?.('recalls')}>
          <span>Recall-triggered outreach</span>
          <strong>{highPriorityRecalls.toLocaleString()}</strong>
          <small>Critical and high-priority USDA/FDA records to review for service opportunities.</small>
        </button>
        <button type="button" onClick={() => onNavigate?.('construction')}>
          <span>New construction outreach</span>
          <strong>{highPriorityProjects.toLocaleString()}</strong>
          <small>High-priority plants, expansions, openings, and startup windows.</small>
        </button>
      </section>

      <nav className="crm-tabs" aria-label="CRM workspaces">
        {[['reports', 'Reporting'], ['pipeline', 'Opportunity Pipeline'], ['territories', 'Territory Command'], ['prospects', 'Prospects'], ['contacts', 'Contact Intelligence'], ['templates', 'Template Studio'], ['drafts', 'Draft Approval'], ['connections', 'Connected Accounts']].map(([id, label]) => <button key={id} type="button" className={activeTab === id ? 'is-active' : ''} onClick={() => setActiveTab(id)}>{label}</button>)}
      </nav>

      {activeTab === 'reports' && <CRMReportDashboard opportunities={opportunities} contacts={contacts} territorySummaries={territorySummaries} onOpenPipeline={() => setActiveTab('pipeline')} />}

      {activeTab === 'pipeline' && <>
        <section className="crm-opportunity-metrics">
          <article><span>Total pipeline</span><strong>{money(metrics.pipeline)}</strong><small>Annual contract potential</small></article>
          <article><span>Weighted forecast</span><strong>{money(metrics.weighted)}</strong><small>Probability-adjusted value</small></article>
          <article><span>Awarded revenue</span><strong>{money(metrics.awarded)}</strong><small>Awarded through active customer</small></article>
          <article><span>Open opportunities</span><strong>{metrics.active}</strong><small>Across all stages</small></article>
        </section>
        <section className="crm-panel">
          <div className="crm-panel__heading"><div><p className="crm-eyebrow">SANITATION SALES PIPELINE</p><h3>Opportunities by stage</h3></div><button className="crm-primary" type="button" onClick={() => setActiveTab('prospects')}>Create opportunity</button></div>
          <div className="crm-kanban">
            {STAGES.map(stage => <section key={stage} className="crm-kanban__column"><header><span>{stage}</span><strong>{opportunities.filter(item => item.stage === stage).length}</strong></header>{opportunities.filter(item => item.stage === stage).map(item => <article key={item.id} onClick={() => setSelectedOpportunity(item)}><h4>{item.facility}</h4><p>{item.location}</p><div><strong>{money(item.annualValue)}</strong><span>{item.probability}%</span></div><small>{item.owner}</small></article>)}</section>)}
          </div>
          {!opportunities.length && <div className="crm-empty">No opportunities yet. Open Prospects and convert a facility into an opportunity.</div>}
        </section>
      </>}

      {activeTab === 'prospects' && <section className="crm-panel">
        <div className="crm-panel__heading"><div><p className="crm-eyebrow">PROSPECT WORKSPACE</p><h3>Facilities ready for qualification</h3></div><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search facilities…" /></div>
        <div className="crm-table-wrap"><table className="crm-table"><thead><tr><th>Facility</th><th>Location</th><th>Status</th><th>Actions</th></tr></thead><tbody>{facilityRows.map(facility => { const name = facility.name || facility.facility_name || facility.company || 'Unnamed facility'; const location = [facility.city, facility.state].filter(Boolean).join(', ') || 'Location pending'; const exists = opportunities.some(item => String(item.facilityId) === String(facility.id)); return <tr key={facility.id || name}><td><strong>{name}</strong><small>{facility.industry || facility.category || 'Food manufacturing'}</small></td><td>{location}</td><td><StatusPill tone={exists ? 'warning' : 'positive'}>{exists ? 'In pipeline' : 'Detected'}</StatusPill></td><td><div className="crm-actions"><button type="button" onClick={() => onSelectFacility?.(facility)}>Open</button><button type="button" onClick={() => createOpportunity(facility)}>{exists ? 'View opportunity' : 'Create opportunity'}</button><button type="button" onClick={() => addContactForFacility(facility)}>Find contacts</button><button type="button" onClick={() => createDraft(facility)}>Draft email</button></div></td></tr> })}{!facilityRows.length && <tr><td colSpan="4" className="crm-empty">No matching facilities loaded.</td></tr>}</tbody></table></div>
      </section>}

      {activeTab === 'territories' && <section className="crm-territory-command">
        <div className="crm-panel crm-territory-leader">
          <div><p className="crm-eyebrow">TERRITORY-SEPARATED BUSINESS DEVELOPMENT</p><h3>State-level opportunity command</h3><span>Pipeline, recalls, construction, and facility whitespace ranked by territory.</span></div>
          <button className="crm-primary" type="button" onClick={() => onNavigate?.('territories')}>Open territory map</button>
        </div>
        <div className="crm-territory-grid">
          {territorySummaries.map(territory => (
            <article className="crm-territory-card" key={territory.state}>
              <div className="crm-territory-card__top">
                <strong>{territory.state}</strong>
                <span>{territory.score}</span>
              </div>
              <p>{territory.nextAction}</p>
              <div className="crm-territory-stats">
                <div><span>Facilities</span><b>{territory.facilities.length}</b></div>
                <div><span>Recalls</span><b>{territory.recalls.length}</b></div>
                <div><span>Construction</span><b>{territory.projects.length}</b></div>
                <div><span>Pipeline</span><b>{money(territory.weightedPipeline)}</b></div>
              </div>
              <div className="crm-territory-actions">
                <button type="button" onClick={() => { setActiveTab('prospects'); setSearch(territory.state === 'UNKNOWN' ? '' : territory.state) }}>Filter prospects</button>
                <button type="button" onClick={() => onNavigate?.('map')}>Open GIS</button>
              </div>
            </article>
          ))}
          {!territorySummaries.length && <div className="crm-empty">Territory intelligence will appear after facilities, recalls, projects, or opportunities load.</div>}
        </div>
      </section>}

      {activeTab === 'contacts' && <section className="crm-panel"><div className="crm-panel__heading"><div><p className="crm-eyebrow">CONTACT INTELLIGENCE</p><h3>Decision makers and verification status</h3></div><button type="button" className="crm-primary" onClick={() => setActiveTab('prospects')}>Find decision makers</button></div><div className="crm-contact-grid">{contacts.map(contact => <article key={contact.id}><div className="crm-contact-card__top"><div className="crm-avatar">{contact.name.split(' ').map(part => part[0]).slice(0, 2).join('')}</div><StatusPill tone={contact.confidence >= 85 ? 'positive' : contact.confidence > 0 ? 'warning' : 'neutral'}>{contact.status}</StatusPill></div><h4>{contact.name}</h4><p>{contact.title}</p><small>{contact.facility}</small><div className="crm-contact-card__email"><span>{contact.email || 'Email not verified'}</span><strong>{contact.confidence ? `${contact.confidence}%` : '--'}</strong></div></article>)}</div></section>}

      {activeTab === 'templates' && <section className="crm-template-layout"><aside className="crm-panel crm-template-list"><div className="crm-panel__heading"><div><p className="crm-eyebrow">LIBRARY</p><h3>Email templates</h3></div></div>{templates.map(template => <button key={template.id} type="button" className={selectedTemplateId === template.id ? 'is-active' : ''} onClick={() => setSelectedTemplateId(template.id)}><strong>{template.name}</strong><small>{template.subject}</small></button>)}</aside><section className="crm-panel"><div className="crm-panel__heading"><div><p className="crm-eyebrow">TEMPLATE STUDIO</p><h3>Create reusable outreach</h3></div></div><form className="crm-template-form" onSubmit={addTemplate}><label>Template name<input value={templateForm.name} onChange={event => setTemplateForm({ ...templateForm, name: event.target.value })} placeholder="Expansion introduction" /></label><label>Subject<input value={templateForm.subject} onChange={event => setTemplateForm({ ...templateForm, subject: event.target.value })} placeholder="Introduction to StartKleen" /></label><label>Message<textarea rows="12" value={templateForm.body} onChange={event => setTemplateForm({ ...templateForm, body: event.target.value })} placeholder="Use variables such as {{first_name}}, {{facility_name}}, and {{sender_name}}." /></label><button className="crm-primary" type="submit">Save template</button></form></section></section>}

      {activeTab === 'drafts' && <section className="crm-panel"><div className="crm-panel__heading"><div><p className="crm-eyebrow">APPROVAL-FIRST OUTREACH</p><h3>Email drafts</h3></div><StatusPill tone="positive">Nothing sends automatically</StatusPill></div><div className="crm-draft-list">{drafts.map(draft => <article key={draft.id}><div className="crm-draft__header"><div><strong>{draft.subject}</strong><small>{draft.facility} · {draft.contact}</small></div><StatusPill tone={draft.status === 'Ready' ? 'positive' : 'neutral'}>{draft.status}</StatusPill></div><pre>{draft.body}</pre><div className="crm-actions"><button type="button" onClick={() => updateDraftStatus(draft.id, 'Ready')}>Approve draft</button><button type="button" onClick={() => updateDraftStatus(draft.id, 'Meeting requested')}>Mark meeting requested</button><button type="button" onClick={() => updateDraftStatus(draft.id, 'Proposal')}>Move to proposal</button></div></article>)}{!drafts.length && <div className="crm-empty">No drafts yet. Open Prospects and create a draft from a facility.</div>}</div></section>}

      {activeTab === 'connections' && <section className="crm-connections">{[['Microsoft 365', 'Outlook email, calendar, contacts, Teams, SharePoint, OneDrive, and Excel'], ['Apple Calendar', 'ICS export and future revocable Santera calendar subscriptions'], ['PDF Engine', 'Controlled proposals, visit reports, audit packets, CAPAs, and SSOP outputs']].map(([name, description]) => <article key={name}><div><span className="crm-connection-icon">{name[0]}</span><div><h3>{name}</h3><p>{description}</p></div></div><button type="button" onClick={() => onNavigate?.('integrations')}>Open Integration Center</button></article>)}<div className="crm-connection-note"><strong>Security model</strong><p>Santera prepares relationship work from verified records. Sending, calendar sync, and tenant access stay approval-based until an authorized administrator connects the provider.</p></div></section>}

      {selectedOpportunity && <div className="crm-opportunity-backdrop" onMouseDown={() => setSelectedOpportunity(null)}><aside className="crm-opportunity-drawer" onMouseDown={event => event.stopPropagation()}><button className="crm-opportunity-close" type="button" onClick={() => setSelectedOpportunity(null)}>×</button><p className="crm-eyebrow">OPPORTUNITY WORKSPACE</p><h2>{selectedOpportunity.facility}</h2><span>{selectedOpportunity.location}</span><div className="crm-opportunity-score"><div><small>Annual value</small><strong>{money(selectedOpportunity.annualValue)}</strong></div><div><small>Probability</small><strong>{selectedOpportunity.probability}%</strong></div><div><small>Weighted value</small><strong>{money(selectedOpportunity.annualValue * selectedOpportunity.probability / 100)}</strong></div></div><label>Stage<select value={selectedOpportunity.stage} onChange={event => updateOpportunity(selectedOpportunity.id, { stage: event.target.value, probability: PROBABILITY[event.target.value] })}>{STAGES.map(stage => <option key={stage}>{stage}</option>)}</select></label><label>Estimated annual sanitation revenue<input type="number" min="0" step="1000" value={selectedOpportunity.annualValue} onChange={event => updateOpportunity(selectedOpportunity.id, { annualValue: Number(event.target.value) })} /></label><label>Probability to close<input type="number" min="0" max="100" value={selectedOpportunity.probability} onChange={event => updateOpportunity(selectedOpportunity.id, { probability: Number(event.target.value) })} /></label><label>Expected start date<input type="date" value={selectedOpportunity.expectedStart} onChange={event => updateOpportunity(selectedOpportunity.id, { expectedStart: event.target.value })} /></label><label>Current provider<input value={selectedOpportunity.currentProvider} onChange={event => updateOpportunity(selectedOpportunity.id, { currentProvider: event.target.value })} placeholder="Current sanitation provider" /></label><label>Competition<input value={selectedOpportunity.competition} onChange={event => updateOpportunity(selectedOpportunity.id, { competition: event.target.value })} placeholder="Known competitors" /></label><label>Multi-shift potential<select value={selectedOpportunity.multiShift} onChange={event => updateOpportunity(selectedOpportunity.id, { multiShift: event.target.value })}><option>Unknown</option><option>Single shift</option><option>Two shifts</option><option>Three shifts</option></select></label><label>Executive notes<textarea rows="5" value={selectedOpportunity.notes} onChange={event => updateOpportunity(selectedOpportunity.id, { notes: event.target.value })} placeholder="Decision makers, risks, next steps, and facility intelligence…" /></label><div className="crm-opportunity-actions"><button type="button" disabled={STAGES.indexOf(selectedOpportunity.stage) === 0} onClick={() => moveStage(selectedOpportunity, -1)}>Previous stage</button><button type="button" disabled={STAGES.indexOf(selectedOpportunity.stage) === STAGES.length - 1} onClick={() => moveStage(selectedOpportunity, 1)}>Advance stage</button></div></aside></div>}
    </div>
  )
}
