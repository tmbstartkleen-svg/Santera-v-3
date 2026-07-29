import { useEffect, useMemo, useState } from 'react'
import './AutomationPage.css'

const STORAGE_KEY = 'santera-command-center-v1'
const todayInput = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const plusDays = days => { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10) }
const safeJSON = async response => { if (!response.ok) throw new Error(`${response.url}: ${response.status}`); return response.json() }
const companyName = item => item?.name || item?.firm || item?.company || item?.facility_name || 'Unknown facility'
const locationOf = item => [item?.city, item?.state].filter(Boolean).join(', ') || 'Location unavailable'
const mapSearch = (query, item) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${query} near ${[item?.address, item?.city, item?.state].filter(Boolean).join(', ')}`)}`

function loadWorkspace() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {} } catch { return {} }
}

function saveWorkspace(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

function Pill({ children, tone = '' }) { return <span className={`cc-pill ${tone}`}>{children}</span> }

export default function AutomationPage() {
  const initial = loadWorkspace()
  const [data, setData] = useState({ facilities: [], recalls: [], projects: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('mission')
  const [selectedFacilityId, setSelectedFacilityId] = useState(initial.selectedFacilityId || '')
  const [followUps, setFollowUps] = useState(initial.followUps || [])
  const [drafts, setDrafts] = useState(initial.drafts || [])
  const [followForm, setFollowForm] = useState({ title: '', type: 'Email', date: plusDays(5), time: '09:00', priority: 'High', objective: '' })
  const [composer, setComposer] = useState({ mode: 'template', recipient: '', verification: 'Unverified', subject: '', body: '', reviewed: false, template: 'New business introduction' })
  const [message, setMessage] = useState('')

  useEffect(() => {
    Promise.all([
      fetch('/api/facilities').then(safeJSON),
      fetch('/api/recalls').then(safeJSON),
      fetch('/api/projects').then(safeJSON),
    ]).then(([facilities, recalls, projects]) => {
      setData({ facilities: facilities.facilities || [], recalls: recalls.results || [], projects: projects.results || [] })
    }).catch(err => setError(err.message)).finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    saveWorkspace({ selectedFacilityId, followUps, drafts })
  }, [selectedFacilityId, followUps, drafts])

  const facilities = data.facilities
  const selectedFacility = facilities.find(item => String(item.id) === String(selectedFacilityId)) || facilities[0]
  useEffect(() => { if (!selectedFacilityId && facilities[0]) setSelectedFacilityId(String(facilities[0].id)) }, [facilities, selectedFacilityId])

  const now = new Date()
  const dueToday = followUps.filter(item => item.status !== 'Completed' && item.date === todayInput())
  const overdue = followUps.filter(item => item.status !== 'Completed' && item.date && new Date(`${item.date}T${item.time || '23:59'}`) < now && item.date !== todayInput())
  const upcoming = followUps.filter(item => item.status !== 'Completed' && item.date > todayInput()).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
  const criticalRecalls = data.recalls.filter(item => ['Critical', 'High'].includes(item.priority)).length
  const highProjects = data.projects.filter(item => ['Critical', 'High'].includes(item.priority)).length
  const verifiedDrafts = drafts.filter(item => item.status === 'Ready').length

  const topSignals = useMemo(() => [
    ...data.recalls.map(item => ({ id: `r-${item.id}`, kind: 'Recall', title: companyName(item), detail: item.reason || item.product || 'Recall signal', priority: item.priority || 'Medium', date: item.report_date || item.date })),
    ...data.projects.map(item => ({ id: `p-${item.id}`, kind: 'Growth', title: item.title || 'Construction project', detail: item.description || item.stage || 'Growth signal', priority: item.priority || 'Medium', date: item.project_date || item.date })),
  ].sort((a, b) => ({ Critical: 4, High: 3, Medium: 2, Low: 1 }[b.priority] || 0) - ({ Critical: 4, High: 3, Medium: 2, Low: 1 }[a.priority] || 0) || String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 8), [data])

  function addFollowUp(event) {
    event.preventDefault()
    if (!selectedFacility) return
    const entry = { id: crypto.randomUUID(), ...followForm, facilityId: selectedFacility.id, facilityName: companyName(selectedFacility), status: 'Scheduled', createdAt: new Date().toISOString() }
    setFollowUps(current => [entry, ...current])
    setFollowForm(current => ({ ...current, title: '', objective: '', date: plusDays(5) }))
    setMessage('Follow-up scheduled and saved in this browser.')
  }

  function completeFollowUp(id) {
    setFollowUps(current => current.map(item => item.id === id ? { ...item, status: 'Completed', completedAt: new Date().toISOString() } : item))
  }

  function applyTemplate() {
    const facility = companyName(selectedFacility)
    const templates = {
      'New business introduction': { subject: `Sanitation support for ${facility}`, body: `Hello,\n\nI am reaching out from StartKleen to introduce our food safety and sanitation support capabilities. I would appreciate the opportunity to learn more about ${facility} and discuss whether a plant visit would be useful.\n\nThank you,\nTravis Blevins` },
      'Recall-related plant visit': { subject: `Plant support conversation for ${facility}`, body: `Hello,\n\nI wanted to introduce myself and request an opportunity to visit ${facility}. StartKleen provides food safety and sanitation support, and I would welcome a transparent conversation about current or future needs. This message does not assume responsibility for any public recall activity.\n\nThank you,\nTravis Blevins` },
      'Construction or expansion': { subject: `Sanitation planning support for ${facility}`, body: `Hello,\n\nI noticed public information indicating growth activity connected with ${facility}. StartKleen supports food manufacturers with sanitation staffing, transition planning, chemicals, and food safety execution. I would appreciate the opportunity to connect.\n\nThank you,\nTravis Blevins` },
    }
    setComposer(current => ({ ...current, ...templates[current.template], reviewed: false }))
  }

  function generateAI() {
    const facility = companyName(selectedFacility)
    const signal = topSignals.find(item => item.title.toLowerCase().includes(facility.toLowerCase()))
    setComposer(current => ({
      ...current,
      subject: `Exploring sanitation support for ${facility}`,
      body: `Hello,\n\nMy name is Travis Blevins, Regional Manager with StartKleen. I would appreciate the opportunity to connect and learn more about ${facility}. ${signal ? `A public ${signal.kind.toLowerCase()} signal prompted me to review the facility, but I am not making any assumptions beyond the published information.` : 'We are expanding our relationships with food manufacturers in the area.'}\n\nStartKleen is a third-generation food safety and sanitation company supporting more than 106 facilities. We can provide multi-shift sanitation coverage, transition support, chemicals, and transparent cost review when appropriate.\n\nWould you be open to a brief conversation or plant visit?\n\nThank you,\nTravis Blevins`,
      reviewed: false,
    }))
  }

  function saveDraft(status = 'Draft') {
    if (!selectedFacility) return
    const draft = { id: crypto.randomUUID(), ...composer, facilityId: selectedFacility.id, facilityName: companyName(selectedFacility), status, createdAt: new Date().toISOString() }
    setDrafts(current => [draft, ...current])
    setMessage(status === 'Ready' ? 'Email marked ready after review.' : 'Draft saved.')
  }

  function openEmail() {
    if (composer.verification !== 'Verified' || !composer.reviewed || !composer.recipient) return
    saveDraft('Sent via mail client')
    window.location.href = `mailto:${encodeURIComponent(composer.recipient)}?subject=${encodeURIComponent(composer.subject)}&body=${encodeURIComponent(composer.body)}`
  }

  if (loading) return <div className="cc-loading">Loading Santera command center…</div>

  return <div className="command-center">
    {error && <div className="cc-error">Some live data could not load: {error}</div>}
    {message && <button className="cc-message" onClick={() => setMessage('')}>{message} ×</button>}

    <section className="cc-hero">
      <div><p className="eyebrow">SANTERA EXECUTIVE COMMAND CENTER</p><h2>From verified intelligence to the next field action.</h2><p>Manage recalls, opportunities, travel, outreach, and dated follow-ups from one operating workspace.</p></div>
      <div className="cc-readiness"><strong>{overdue.length + dueToday.length}</strong><span>actions need attention</span></div>
    </section>

    <section className="cc-metrics">
      <article><span>Critical / high recalls</span><strong>{criticalRecalls}</strong><small>Verified source records</small></article>
      <article><span>Growth opportunities</span><strong>{highProjects}</strong><small>High-priority projects</small></article>
      <article><span>Due today</span><strong>{dueToday.length}</strong><small>{overdue.length} overdue</small></article>
      <article><span>Outreach ready</span><strong>{verifiedDrafts}</strong><small>{drafts.length} saved drafts</small></article>
    </section>

    <nav className="cc-tabs">
      {['mission', 'followups', 'outreach', 'travel'].map(id => <button className={tab === id ? 'active' : ''} onClick={() => setTab(id)} key={id}>{id === 'followups' ? 'Follow-ups' : id[0].toUpperCase() + id.slice(1)}</button>)}
    </nav>

    <div className="cc-facility-select"><label>Active facility<select value={selectedFacilityId} onChange={event => setSelectedFacilityId(event.target.value)}>{facilities.map(item => <option key={item.id} value={item.id}>{companyName(item)} — {locationOf(item)}</option>)}</select></label><div><strong>{companyName(selectedFacility)}</strong><span>{locationOf(selectedFacility)}</span></div></div>

    {tab === 'mission' && <section className="cc-grid mission-grid">
      <article className="cc-panel daily-brief"><p className="eyebrow">DAILY MISSION</p><h3>Good morning, Travis.</h3><p>You have <b>{overdue.length}</b> overdue follow-ups, <b>{dueToday.length}</b> due today, <b>{criticalRecalls}</b> critical or high recall records, and <b>{highProjects}</b> high-priority growth signals.</p><div className="brief-actions"><button onClick={() => setTab('followups')}>Work follow-ups</button><button onClick={() => setTab('outreach')}>Create outreach</button><button onClick={() => setTab('travel')}>Plan travel</button></div></article>
      <article className="cc-panel"><div className="cc-heading"><div><p className="eyebrow">VERIFIED INTELLIGENCE</p><h3>Top signals</h3></div><span>{topSignals.length} shown</span></div><div className="signal-list">{topSignals.map(item => <div key={item.id}><Pill tone={item.priority.toLowerCase()}>{item.priority}</Pill><div><strong>{item.title}</strong><p>{item.kind} · {item.detail}</p></div></div>)}</div></article>
      <article className="cc-panel"><div className="cc-heading"><div><p className="eyebrow">TODAY + OVERDUE</p><h3>Action queue</h3></div></div>{[...overdue, ...dueToday].length ? <div className="follow-list">{[...overdue, ...dueToday].slice(0, 7).map(item => <div key={item.id}><button className="check" onClick={() => completeFollowUp(item.id)}>✓</button><div><strong>{item.title}</strong><p>{item.facilityName} · {item.date} {item.time}</p></div><Pill tone={item.date < todayInput() ? 'critical' : 'high'}>{item.date < todayInput() ? 'Overdue' : 'Today'}</Pill></div>)}</div> : <p className="cc-empty">No due follow-ups. Schedule the next action for the selected facility.</p>}</article>
    </section>}

    {tab === 'followups' && <section className="cc-grid two-column">
      <article className="cc-panel"><div className="cc-heading"><div><p className="eyebrow">RELATIONSHIP AUTOMATION</p><h3>Scheduled follow-ups</h3></div><span>{followUps.filter(item => item.status !== 'Completed').length} open</span></div><div className="follow-list">{[...overdue, ...dueToday, ...upcoming].map(item => <div key={item.id}><button className="check" onClick={() => completeFollowUp(item.id)}>✓</button><div><strong>{item.title}</strong><p>{item.facilityName} · {item.type} · {item.date} at {item.time}</p><small>{item.objective}</small></div><Pill tone={item.date < todayInput() ? 'critical' : item.priority.toLowerCase()}>{item.date < todayInput() ? 'Overdue' : item.priority}</Pill></div>)}</div></article>
      <article className="cc-panel sticky"><h3>Schedule follow-up</h3><form className="cc-form" onSubmit={addFollowUp}><label>Title<input required value={followForm.title} onChange={e => setFollowForm({ ...followForm, title: e.target.value })} placeholder="Follow up after introduction" /></label><label>Type<select value={followForm.type} onChange={e => setFollowForm({ ...followForm, type: e.target.value })}><option>Email</option><option>Phone call</option><option>Plant visit</option><option>Proposal</option><option>Recall follow-up</option><option>Construction update</option></select></label><div className="form-row"><label>Date<input type="date" required value={followForm.date} onChange={e => setFollowForm({ ...followForm, date: e.target.value })} /></label><label>Time<input type="time" required value={followForm.time} onChange={e => setFollowForm({ ...followForm, time: e.target.value })} /></label></div><label>Priority<select value={followForm.priority} onChange={e => setFollowForm({ ...followForm, priority: e.target.value })}><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></label><label>Objective<textarea rows="3" value={followForm.objective} onChange={e => setFollowForm({ ...followForm, objective: e.target.value })} /></label><button className="primary">Schedule follow-up</button></form></article>
    </section>}

    {tab === 'outreach' && <section className="cc-grid outreach-grid">
      <article className="cc-panel composer"><div className="cc-heading"><div><p className="eyebrow">VERIFIED OUTREACH</p><h3>Email composer</h3></div><Pill tone={composer.verification === 'Verified' ? 'success' : 'high'}>{composer.verification}</Pill></div><div className="mode-switch">{[['template', 'Use template'], ['manual', 'Write new'], ['ai', 'Generate with AI']].map(([id, label]) => <button className={composer.mode === id ? 'active' : ''} onClick={() => setComposer({ ...composer, mode: id, reviewed: false })} key={id}>{label}</button>)}</div>{composer.mode === 'template' && <div className="template-row"><select value={composer.template} onChange={e => setComposer({ ...composer, template: e.target.value })}><option>New business introduction</option><option>Recall-related plant visit</option><option>Construction or expansion</option></select><button onClick={applyTemplate}>Apply template</button></div>}{composer.mode === 'ai' && <button className="ai-button" onClick={generateAI}>Generate grounded draft from selected facility</button>}<div className="cc-form"><div className="form-row"><label>Recipient email<input type="email" value={composer.recipient} onChange={e => setComposer({ ...composer, recipient: e.target.value, reviewed: false })} placeholder="verified@company.com" /></label><label>Verification<select value={composer.verification} onChange={e => setComposer({ ...composer, verification: e.target.value, reviewed: false })}><option>Unverified</option><option>Likely valid</option><option>Verified</option><option>Invalid</option><option>Previously bounced</option><option>Do not contact</option></select></label></div><label>Subject<input value={composer.subject} onChange={e => setComposer({ ...composer, subject: e.target.value, reviewed: false })} /></label><label>Message<textarea rows="13" value={composer.body} onChange={e => setComposer({ ...composer, body: e.target.value, reviewed: false })} /></label><label className="review-check"><input type="checkbox" checked={composer.reviewed} onChange={e => setComposer({ ...composer, reviewed: e.target.checked })} /> I reviewed the recipient, facts, subject, and final message.</label><div className="composer-actions"><button onClick={() => saveDraft('Draft')}>Save draft</button><button onClick={() => saveDraft('Ready')} disabled={!composer.reviewed || composer.verification !== 'Verified'}>Mark ready</button><button className="primary" onClick={openEmail} disabled={!composer.reviewed || composer.verification !== 'Verified' || !composer.recipient}>Send with mail client</button></div></div><p className="guardrail">Santera never labels a guessed address as verified. AI drafts require human review. Connected one-click sending will require an approved email provider.</p></article>
      <article className="cc-panel"><div className="cc-heading"><div><p className="eyebrow">OUTREACH QUEUE</p><h3>Saved messages</h3></div><span>{drafts.length}</span></div><div className="draft-list">{drafts.slice(0, 10).map(item => <div key={item.id}><div><strong>{item.subject || 'Untitled email'}</strong><p>{item.facilityName} · {item.recipient || 'No recipient'}</p></div><Pill tone={item.status === 'Ready' ? 'success' : ''}>{item.status}</Pill></div>)}</div></article>
    </section>}

    {tab === 'travel' && <section className="cc-grid travel-grid">
      <article className="cc-panel travel-hero"><p className="eyebrow">FIELD TRAVEL INTELLIGENCE</p><h3>{companyName(selectedFacility)}</h3><p>{[selectedFacility?.address, selectedFacility?.city, selectedFacility?.state].filter(Boolean).join(', ') || 'Add a complete facility address to improve travel results.'}</p><a href={mapSearch('directions', selectedFacility)} target="_blank" rel="noreferrer">Open facility area map</a></article>
      {[['Airports', 'commercial airport'], ['Hotels', 'hotel'], ['Restaurants', 'restaurant'], ['Short-term rentals', 'vacation rental'], ['Rental cars', 'rental car']].map(([title, query]) => <article className="cc-panel travel-card" key={title}><div className="travel-icon">{title.slice(0, 1)}</div><h3>{title}</h3><p>Search verified nearby options, distance, drive time, phone, website, and map details.</p><a href={mapSearch(query, selectedFacility)} target="_blank" rel="noreferrer">Find nearby {title.toLowerCase()}</a></article>)}
      <article className="cc-panel travel-note"><h3>Trip planning workflow</h3><p>Select facilities in Route Planner, then use this workspace to identify arrival and departure airports, central lodging, restaurants, short-term rentals, and rental cars. Live prices and availability are not shown until approved travel sources are connected.</p></article>
    </section>}
  </div>
}
