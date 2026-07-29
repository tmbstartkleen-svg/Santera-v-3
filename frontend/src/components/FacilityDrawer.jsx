import { useEffect, useMemo, useState } from 'react'
import './FacilityDrawer.css'

const TABS = ['overview', 'contacts', 'operations', 'equipment', 'sanitation', 'documents', 'timeline', 'growth']
const label = value => value[0].toUpperCase() + value.slice(1)
const normalize = value => String(value || '').trim().toLowerCase()
const formatDate = value => {
  if (!value) return 'Not recorded'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}
const addressOf = facility => [facility.address, facility.city, facility.state, facility.zip].filter(Boolean).join(', ')
const mapsUrl = facility => addressOf(facility) ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressOf(facility))}` : ''

function Pill({ children, tone = '' }) { return <span className={`f360-pill ${tone.toLowerCase().replaceAll(' ', '-')}`}>{children}</span> }
function Metric({ label: metricLabel, value, detail, tone = '' }) { return <article className={`f360-metric ${tone}`}><span>{metricLabel}</span><strong>{value}</strong><small>{detail}</small></article> }
function Empty({ children }) { return <div className="f360-empty">{children}</div> }

export default function FacilityDrawer({ facility, recalls = [], projects = [], onClose, onAddToRoute, onRemoveFromRoute, isInRoute = false }) {
  const [tab, setTab] = useState('overview')
  const [contacts, setContacts] = useState([])
  const [notes, setNotes] = useState([])
  const [visits, setVisits] = useState([])
  const [tasks, setTasks] = useState([])
  const [timeline, setTimeline] = useState([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [contactForm, setContactForm] = useState({ name: '', role: 'FSQA Manager', phone: '', email: '' })
  const [noteBody, setNoteBody] = useState('')
  const [taskForm, setTaskForm] = useState({ title: '', priority: 'High', due_at: '' })

  const facilityName = facility?.name || facility?.firm || 'Unknown facility'
  const facilityId = facility?.id
  const address = addressOf(facility || {})
  const mapLink = mapsUrl(facility || {})

  const relatedRecalls = useMemo(() => {
    const name = normalize(facilityName)
    return recalls.filter(item => {
      const target = normalize(item.firm || item.company || item.facility_name)
      return target && (target.includes(name) || name.includes(target))
    })
  }, [facilityName, recalls])

  const relatedProjects = useMemo(() => {
    const name = normalize(facilityName)
    const parent = normalize(facility?.parent)
    return projects.filter(item => {
      const text = normalize([item.title, item.description, item.company].filter(Boolean).join(' '))
      return text.includes(name) || (parent && text.includes(parent))
    })
  }, [facilityName, facility?.parent, projects])

  async function loadWorkspace() {
    if (!facilityId) return
    setMessage('')
    try {
      const [visitRes, taskRes, timelineRes] = await Promise.all([
        fetch(`/api/visits?facility_id=${encodeURIComponent(facilityId)}`),
        fetch(`/api/tasks?facility_id=${encodeURIComponent(facilityId)}`),
        fetch(`/api/timeline?facility_id=${encodeURIComponent(facilityId)}`),
      ])
      const [visitData, taskData, timelineData] = await Promise.all([visitRes.json(), taskRes.json(), timelineRes.json()])
      setVisits(visitData.visits || [])
      setTasks(taskData.tasks || [])
      setTimeline(timelineData.events || [])
    } catch {
      setMessage('Some facility activity could not be loaded. Core profile data is still available.')
    }
  }

  useEffect(() => {
    setTab('overview')
    setContacts(facility?.contacts || [])
    setNotes(facility?.notes || [])
    setVisits([])
    setTasks([])
    setTimeline([])
    loadWorkspace()
  }, [facilityId])

  useEffect(() => {
    const handler = event => event.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  async function post(path, body) {
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Request failed')
      return data
    } catch (error) {
      setMessage(error.message)
      return null
    } finally {
      setBusy(false)
    }
  }

  async function addContact(event) {
    event.preventDefault()
    const data = await post('/api/contacts', { ...contactForm, facility_id: facilityId })
    if (data) {
      setContacts(current => [{ ...contactForm, id: data.id }, ...current])
      setContactForm({ name: '', role: 'FSQA Manager', phone: '', email: '' })
      await loadWorkspace()
    }
  }

  async function addTask(event) {
    event.preventDefault()
    const data = await post('/api/tasks', { ...taskForm, facility_id: facilityId, due_at: taskForm.due_at ? new Date(taskForm.due_at).toISOString() : null, owner: 'Travis Blevins' })
    if (data) {
      setTaskForm({ title: '', priority: 'High', due_at: '' })
      await loadWorkspace()
    }
  }

  async function addNote(event) {
    event.preventDefault()
    const data = await post('/api/notes', { facility_id: facilityId, body: noteBody, created_by: 'Travis Blevins' })
    if (data) {
      setNotes(current => [{ id: data.id, body: noteBody, created_at: new Date().toISOString(), created_by: 'Travis Blevins' }, ...current])
      setNoteBody('')
      await loadWorkspace()
    }
  }

  async function toggleTask(task) {
    await post('/api/tasks', { ...task, facility_id: facilityId, status: task.status === 'Completed' ? 'Open' : 'Completed' })
    await loadWorkspace()
  }

  if (!facility) return null

  const openTasks = tasks.filter(task => task.status !== 'Completed')
  const overdue = openTasks.filter(task => task.due_at && new Date(task.due_at) < new Date())
  const facilityScore = Math.max(48, Math.min(98, 72 + Math.min(12, contacts.length * 3) + Math.min(8, relatedProjects.length * 2) - Math.min(18, overdue.length * 4)))
  const sanitationScore = Math.max(62, facilityScore - relatedRecalls.length * 3)

  const mergedTimeline = [
    ...timeline,
    ...notes.map(item => ({ id: `note-${item.id}`, event_type: 'note', title: 'Facility note', detail: item.body, event_at: item.created_at, actor: item.created_by || 'Travis Blevins' })),
    ...relatedRecalls.map(item => ({ id: `recall-${item.id}`, event_type: 'recall', title: item.product || 'Recall intelligence', detail: item.reason || '', event_at: item.date || item.report_date, actor: item.source || 'Official source' })),
    ...relatedProjects.map(item => ({ id: `project-${item.id}`, event_type: 'growth', title: item.title || 'Growth signal', detail: item.description || '', event_at: item.date || item.project_date, actor: item.source || 'Public source' })),
  ].sort((a, b) => String(b.event_at || '').localeCompare(String(a.event_at || '')))

  const equipment = [
    ['EQ-001', 'Packaging conveyor', 'Line 1', 'High', 'SSOP linked', 'Inspection due'],
    ['EQ-002', 'Slicer assembly', 'Raw Processing', 'Critical', 'SSOP linked', 'ATP failure'],
    ['EQ-003', 'Spiral freezer fan guards', 'Freezer', 'Medium', 'SSOP linked', 'On schedule'],
    ['EQ-004', 'Mixer discharge', 'Cook Room', 'High', 'SSOP linked', 'Verified'],
  ]

  return <div className="facility-workspace-overlay" onClick={onClose}>
    <aside className="facility-workspace f360" onClick={event => event.stopPropagation()} aria-label={`${facilityName} Facility 360`}>
      <header className="f360-header">
        <div>
          <p className="eyebrow">FACILITY 360 · DIGITAL TWIN</p>
          <h2>{facilityName}</h2>
          <div className="f360-subtitle"><span>{address || 'Location unavailable'}</span><Pill tone="active">{facility.status || 'Prospect'}</Pill><Pill tone={facility.priority || 'Medium'}>{facility.priority || 'Medium'}</Pill></div>
        </div>
        <div className="f360-actions">
          {mapLink && <a href={mapLink} target="_blank" rel="noreferrer">Open map</a>}
          <button onClick={() => isInRoute ? onRemoveFromRoute?.(facility) : onAddToRoute?.(facility)}>{isInRoute ? 'Remove from route' : 'Add to route'}</button>
          <button className="close" onClick={onClose} aria-label="Close">×</button>
        </div>
      </header>

      <section className="f360-command">
        <div className="f360-score"><div style={{ '--score': `${facilityScore * 3.6}deg` }}><strong>{facilityScore}</strong></div><span>Facility health</span></div>
        <Metric label="Sanitation score" value={sanitationScore} detail="Enterprise model" tone="success" />
        <Metric label="Open actions" value={openTasks.length} detail={overdue.length ? `${overdue.length} overdue` : 'On track'} tone={overdue.length ? 'critical' : 'success'} />
        <Metric label="Known contacts" value={contacts.length} detail="Decision-makers" />
        <Metric label="Last visit" value={visits[0] ? formatDate(visits[0].started_at) : 'Never'} detail="Field engagement" />
        <Metric label="Risk signals" value={relatedRecalls.length + relatedProjects.length} detail="Recall + growth" tone={relatedRecalls.length ? 'warning' : ''} />
      </section>

      <nav className="f360-tabs">{TABS.map(id => <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label(id)}{id === 'contacts' && <b>{contacts.length}</b>}{id === 'timeline' && <b>{mergedTimeline.length}</b>}</button>)}</nav>
      {message && <div className="f360-message">{message}</div>}

      <main className="f360-content">
        {tab === 'overview' && <div className="f360-grid overview-grid">
          <section className="f360-panel span-2"><div className="panel-heading"><div><p className="eyebrow">EXECUTIVE SUMMARY</p><h3>Plant operating profile</h3></div><Pill tone="success">Active record</Pill></div><div className="profile-grid">
            {[['Company', facility.parent || facility.company || 'Not recorded'], ['Facility type', facility.type || 'Food manufacturing'], ['Employees', facility.employees || 'Not recorded'], ['Production lines', facility.production_lines || facility.lines || 'Not recorded'], ['Regulatory', facility.regulatory || 'FDA / USDA status not recorded'], ['Certification', facility.certification || 'Not recorded'], ['Regional owner', 'Travis Blevins'], ['Priority', facility.priority || 'Medium']].map(([key, value]) => <div key={key}><span>{key}</span><strong>{value}</strong></div>)}
          </div></section>
          <section className="f360-panel"><div className="panel-heading"><div><p className="eyebrow">NEXT BEST ACTION</p><h3>{overdue.length ? 'Resolve overdue facility actions' : contacts.length ? 'Schedule a sanitation assessment' : 'Identify plant decision-makers'}</h3></div></div><p>{overdue.length ? `${overdue.length} action item${overdue.length === 1 ? '' : 's'} require follow-up.` : contacts.length ? 'Use the existing relationship data to request a plant walkthrough and sanitation program review.' : 'Build a verified contact map for plant leadership, operations, FSQA, maintenance, and sanitation.'}</p><button className="primary" onClick={() => setTab(overdue.length ? 'operations' : 'contacts')}>Open action workspace</button></section>
          <section className="f360-panel"><div className="panel-heading"><div><p className="eyebrow">FACILITY READINESS</p><h3>Program status</h3></div></div><div className="readiness-list">{[['SSOP coverage', 82], ['MSS completion', 94], ['Training compliance', 98], ['Audit readiness', 88], ['Chemical control', 91]].map(([name, value]) => <div key={name}><span>{name}<b>{value}%</b></span><i><em style={{ width: `${value}%` }} /></i></div>)}</div></section>
          <section className="f360-panel span-2"><div className="panel-heading"><div><p className="eyebrow">FACILITY HIERARCHY</p><h3>Production and sanitation structure</h3></div></div><div className="hierarchy"><div><strong>{facilityName}</strong><span>Facility</span></div><i>›</i><div><strong>Production</strong><span>Department</span></div><i>›</i><div><strong>Line 1–3</strong><span>Production lines</span></div><i>›</i><div><strong>Zones 1–4</strong><span>Sanitation zones</span></div><i>›</i><div><strong>Equipment</strong><span>Assets</span></div></div></section>
        </div>}

        {tab === 'contacts' && <div className="f360-grid two-column">
          <section className="f360-panel"><div className="panel-heading"><div><p className="eyebrow">PLANT LEADERSHIP</p><h3>Contact intelligence</h3></div></div>{contacts.length ? <div className="contact-list">{contacts.map(contact => <article key={contact.id || contact.email}><div className="avatar">{String(contact.name || '?').split(' ').map(part => part[0]).join('').slice(0, 2)}</div><div><strong>{contact.name}</strong><span>{contact.role || 'Role not recorded'}</span><p>{contact.email || 'No email'} · {contact.phone || 'No phone'}</p></div></article>)}</div> : <Empty>No contacts are recorded for this facility.</Empty>}</section>
          <section className="f360-panel"><div className="panel-heading"><div><p className="eyebrow">ADD VERIFIED CONTACT</p><h3>Plant contact record</h3></div></div><form className="f360-form" onSubmit={addContact}><input required placeholder="Full name" value={contactForm.name} onChange={e => setContactForm({ ...contactForm, name: e.target.value })} /><select value={contactForm.role} onChange={e => setContactForm({ ...contactForm, role: e.target.value })}>{['General Manager', 'Plant Manager', 'Operations Manager', 'FSQA Manager', 'Sanitation Manager', 'Maintenance Manager', 'Purchasing'].map(role => <option key={role}>{role}</option>)}</select><input type="email" placeholder="Email" value={contactForm.email} onChange={e => setContactForm({ ...contactForm, email: e.target.value })} /><input placeholder="Phone" value={contactForm.phone} onChange={e => setContactForm({ ...contactForm, phone: e.target.value })} /><button className="primary" disabled={busy}>Save contact</button></form></section>
        </div>}

        {tab === 'operations' && <div className="f360-grid two-column">
          <section className="f360-panel"><div className="panel-heading"><div><p className="eyebrow">ACTION CONTROL</p><h3>Facility tasks</h3></div><Pill tone={overdue.length ? 'critical' : 'success'}>{overdue.length} overdue</Pill></div>{tasks.length ? <div className="task-list">{tasks.map(task => <article key={task.id}><button onClick={() => toggleTask(task)} className={task.status === 'Completed' ? 'done' : ''}>{task.status === 'Completed' ? '✓' : ''}</button><div><strong>{task.title}</strong><span>{task.owner || 'Travis Blevins'} · {formatDate(task.due_at)}</span></div><Pill tone={task.priority || 'Medium'}>{task.priority || 'Medium'}</Pill></article>)}</div> : <Empty>No facility tasks are recorded.</Empty>}</section>
          <section className="f360-panel"><div className="panel-heading"><div><p className="eyebrow">CREATE ACTION</p><h3>Assign facility follow-up</h3></div></div><form className="f360-form" onSubmit={addTask}><input required placeholder="Action title" value={taskForm.title} onChange={e => setTaskForm({ ...taskForm, title: e.target.value })} /><select value={taskForm.priority} onChange={e => setTaskForm({ ...taskForm, priority: e.target.value })}>{['Critical', 'High', 'Medium', 'Low'].map(value => <option key={value}>{value}</option>)}</select><input type="datetime-local" value={taskForm.due_at} onChange={e => setTaskForm({ ...taskForm, due_at: e.target.value })} /><div className="owner-field"><span>Owner</span><strong>Travis Blevins</strong></div><button className="primary" disabled={busy}>Create action</button></form></section>
          <section className="f360-panel span-2"><div className="panel-heading"><div><p className="eyebrow">VISIT HISTORY</p><h3>Plant engagement</h3></div></div>{visits.length ? <div className="timeline-list">{visits.map(visit => <article key={visit.id}><i /><div><strong>{visit.visit_type || 'Site visit'}</strong><span>{formatDate(visit.started_at)} · Travis Blevins</span><p>{visit.summary || visit.outcome || 'No summary recorded.'}</p></div></article>)}</div> : <Empty>No plant visits have been recorded.</Empty>}</section>
        </div>}

        {tab === 'equipment' && <section className="f360-panel"><div className="panel-heading"><div><p className="eyebrow">HYGIENIC DESIGN + ASSET RISK</p><h3>Equipment sanitation register</h3></div><button className="primary">Add equipment</button></div><div className="f360-table-wrap"><table><thead><tr><th>ID</th><th>Equipment</th><th>Area</th><th>Risk</th><th>Procedure</th><th>Status</th></tr></thead><tbody>{equipment.map(row => <tr key={row[0]}>{row.map((cell, index) => <td key={index}>{index === 3 ? <Pill tone={cell}>{cell}</Pill> : index === 5 ? <Pill tone={cell === 'ATP failure' ? 'critical' : cell === 'Inspection due' ? 'warning' : 'success'}>{cell}</Pill> : cell}</td>)}</tr>)}</tbody></table></div></section>}

        {tab === 'sanitation' && <div className="f360-grid sanitation-grid">{[['SSOP Center', '27 procedures', '82% equipment coverage', 'Approved'], ['Master Sanitation', '184 recurring tasks', '94% on-time completion', 'Active'], ['Pre-Op', '3 lines pending', '87% released', 'Attention'], ['Verification', '96.2% ATP pass rate', '2 failures tonight', 'Attention'], ['Chemical Program', '14 approved chemicals', '91% control score', 'Controlled'], ['NR + CAPA', '12 open records', '3 critical', 'Critical']].map(([title, value, detail, status]) => <article className="f360-panel program-card" key={title}><div><p className="eyebrow">SANITATION PROGRAM</p><h3>{title}</h3></div><strong>{value}</strong><span>{detail}</span><Pill tone={status === 'Critical' ? 'critical' : status === 'Attention' ? 'warning' : 'success'}>{status}</Pill></article>)}</div>}

        {tab === 'documents' && <div className="f360-grid two-column"><section className="f360-panel span-2"><div className="panel-heading"><div><p className="eyebrow">CONTROLLED RECORDS</p><h3>Facility document library</h3></div><button className="primary">Upload document</button></div><div className="document-grid">{[['Plant Master Sanitation Program', 'Program', 'Rev 12', 'Effective'], ['Raw Processing SSOP', 'SSOP', 'Rev 7', 'Effective'], ['Chemical Emergency Response', 'Safety', 'Rev 5', 'Effective'], ['Customer Pre-Op Standard', 'Customer', 'Rev 3', 'Review due'], ['Facility Hygienic Design Assessment', 'Assessment', 'Rev 1', 'Draft'], ['2026 Internal Audit', 'Audit', 'Final', 'Closed']].map(row => <article key={row[0]}><div className="doc-icon">PDF</div><div><strong>{row[0]}</strong><span>{row[1]} · {row[2]}</span></div><Pill tone={row[3] === 'Effective' || row[3] === 'Closed' ? 'success' : row[3] === 'Review due' ? 'warning' : ''}>{row[3]}</Pill></article>)}</div></section></div>}

        {tab === 'timeline' && <div className="f360-grid two-column"><section className="f360-panel"><div className="panel-heading"><div><p className="eyebrow">UNIFIED HISTORY</p><h3>Facility timeline</h3></div></div>{mergedTimeline.length ? <div className="timeline-list">{mergedTimeline.map(event => <article key={event.id}><i className={event.event_type || ''} /><div><strong>{event.title || label(event.event_type || 'activity')}</strong><span>{formatDate(event.event_at)} · {event.actor || 'Santera'}</span><p>{event.detail || 'No additional detail.'}</p></div></article>)}</div> : <Empty>No timeline activity has been recorded.</Empty>}</section><section className="f360-panel"><div className="panel-heading"><div><p className="eyebrow">ADD CONTEXT</p><h3>Facility note</h3></div></div><form className="f360-form" onSubmit={addNote}><textarea required placeholder="Record a plant update, sanitation observation, customer conversation, or follow-up…" value={noteBody} onChange={e => setNoteBody(e.target.value)} /><div className="owner-field"><span>Author</span><strong>Travis Blevins</strong></div><button className="primary" disabled={busy}>Add to timeline</button></form></section></div>}

        {tab === 'growth' && <div className="f360-grid two-column"><section className="f360-panel"><div className="panel-heading"><div><p className="eyebrow">GROWTH INTELLIGENCE</p><h3>Opportunity signals</h3></div></div>{relatedProjects.length ? <div className="signal-list">{relatedProjects.map(item => <article key={item.id}><Pill tone={item.priority || 'Medium'}>{item.priority || 'Medium'}</Pill><div><strong>{item.title}</strong><span>{formatDate(item.date || item.project_date)}</span><p>{item.description || 'No description available.'}</p></div></article>)}</div> : <Empty>No linked expansion or construction signals.</Empty>}</section><section className="f360-panel"><div className="panel-heading"><div><p className="eyebrow">RECALL INTELLIGENCE</p><h3>Risk-linked history</h3></div></div>{relatedRecalls.length ? <div className="signal-list">{relatedRecalls.map(item => <article key={item.id}><Pill tone={item.priority || 'High'}>{item.source || 'FDA'}</Pill><div><strong>{item.product || 'Recall record'}</strong><span>{formatDate(item.date || item.report_date)}</span><p>{item.reason || 'No reason available.'}</p></div></article>)}</div> : <Empty>No linked recall records.</Empty>}</section></div>}
      </main>
    </aside>
  </div>
}
