import { useEffect, useMemo, useState } from 'react'
import './FacilityDrawer.css'

const TABS = ['overview', 'contacts', 'visits', 'tasks', 'timeline', 'notes', 'intelligence']

function normalize(value) { return String(value || '').trim().toLowerCase() }
function formatDate(value, withTime = false) {
  if (!value) return 'Not recorded'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not recorded'
  return date.toLocaleString(undefined, withTime
    ? { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { month: 'short', day: 'numeric', year: 'numeric' })
}
function formatDuration(minutes) {
  const value = Number(minutes)
  if (!Number.isFinite(value) || value <= 0) return 'Duration not recorded'
  if (value < 60) return `${value} min`
  const hours = Math.floor(value / 60); const remaining = value % 60
  return `${hours}h${remaining ? ` ${remaining}m` : ''}`
}
function addressOf(facility) { return [facility.address, facility.city, facility.state].filter(Boolean).join(', ') }
function mapsUrl(facility) { const address = addressOf(facility); return address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : '' }
function dateInputValue(date = new Date()) { const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return local.toISOString().slice(0, 16) }

function scoreFacility(facility, recalls, projects, contacts, visits, tasks) {
  const reasons = []
  let score = 25
  const add = (points, label) => { score += points; reasons.push({ points, label }) }
  if (recalls.length) add(Math.min(30, recalls.length * 15), `${recalls.length} linked recall signal${recalls.length === 1 ? '' : 's'}`)
  if (projects.length) add(Math.min(24, projects.length * 12), `${projects.length} construction or growth signal${projects.length === 1 ? '' : 's'}`)
  if (Number(facility.employees) >= 250) add(12, 'Large estimated workforce')
  else if (Number(facility.employees) >= 100) add(7, 'Mid-sized estimated workforce')
  if (contacts.length >= 2) add(10, 'Multiple known contacts')
  else if (contacts.length) add(5, 'Known facility contact')
  const openTasks = tasks.filter(task => task.status !== 'Completed')
  if (openTasks.length) add(Math.min(10, openTasks.length * 2), `${openTasks.length} open follow-up task${openTasks.length === 1 ? '' : 's'}`)
  const latestVisit = visits[0]
  if (!latestVisit) add(10, 'No visit recorded')
  else {
    const days = Math.floor((Date.now() - new Date(latestVisit.started_at).getTime()) / 86400000)
    if (days >= 60) add(10, `Last visit was ${days} days ago`)
    else if (days >= 30) add(6, `Last visit was ${days} days ago`)
  }
  if (facility.priority === 'Critical') add(15, 'Marked critical priority')
  else if (facility.priority === 'High') add(10, 'Marked high priority')
  return { score: Math.max(0, Math.min(100, score)), reasons }
}
function scoreLabel(score) { if (score >= 85) return 'Immediate pursuit'; if (score >= 70) return 'High potential'; if (score >= 50) return 'Active prospect'; return 'Monitor' }
function nextAction(score, recalls, projects, contacts, tasks) {
  const overdue = tasks.find(task => task.status !== 'Completed' && task.due_at && new Date(task.due_at) < new Date())
  if (overdue) return { title: `Complete overdue task: ${overdue.title}`, detail: 'This is the clearest verified next step in the CRM.' }
  if (!contacts.length) return { title: 'Identify a sanitation decision-maker', detail: 'No facility contact is currently recorded.' }
  if (recalls.length) return { title: 'Schedule a risk-focused facility conversation', detail: 'Use the linked recall as verified context; do not imply responsibility beyond the stored source record.' }
  if (projects.length) return { title: 'Discuss sanitation support for growth', detail: 'A linked construction or expansion signal may indicate upcoming service demand.' }
  if (score >= 70) return { title: 'Request a plant visit', detail: 'The current verified signals support direct field engagement.' }
  return { title: 'Confirm facility profile and maintain contact', detail: 'Build verified relationship data before escalating outreach.' }
}

function TabButton({ id, activeTab, setActiveTab, count }) {
  return <button type="button" className={activeTab === id ? 'workspace-tab active' : 'workspace-tab'} onClick={() => setActiveTab(id)}>
    <span>{id[0].toUpperCase() + id.slice(1)}</span>{Number.isFinite(count) && <b>{count}</b>}
  </button>
}
function Empty({ children }) { return <div className="workspace-empty">{children}</div> }
function StatusPill({ children, tone = '' }) { return <span className={`workspace-pill ${tone}`}>{children}</span> }

export default function FacilityDrawer({ facility, recalls = [], projects = [], onClose, onAddToRoute, onRemoveFromRoute, isInRoute = false }) {
  const [activeTab, setActiveTab] = useState('overview')
  const [contacts, setContacts] = useState([])
  const [notes, setNotes] = useState([])
  const [visits, setVisits] = useState([])
  const [tasks, setTasks] = useState([])
  const [timeline, setTimeline] = useState([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [contactForm, setContactForm] = useState({ name: '', role: '', phone: '', email: '' })
  const [noteBody, setNoteBody] = useState('')
  const [taskForm, setTaskForm] = useState({ title: '', priority: 'Medium', due_at: '' })
  const [visitForm, setVisitForm] = useState({ visit_type: 'Site visit', started_at: dateInputValue(), summary: '', outcome: '', next_step: '' })

  const facilityName = facility?.name || facility?.firm || 'Unknown facility'
  const facilityId = facility?.id

  const relatedRecalls = useMemo(() => {
    const name = normalize(facilityName)
    return recalls.filter(item => { const target = normalize(item.firm || item.company || item.facility_name); return target && (target.includes(name) || name.includes(target)) })
  }, [facilityName, recalls])
  const relatedProjects = useMemo(() => {
    const name = normalize(facilityName); const parent = normalize(facility?.parent)
    return projects.filter(item => { const text = normalize([item.title, item.description, item.company].filter(Boolean).join(' ')); return text.includes(name) || (parent && text.includes(parent)) })
  }, [facilityName, facility?.parent, projects])
  const intelligence = useMemo(() => scoreFacility(facility || {}, relatedRecalls, relatedProjects, contacts, visits, tasks), [facility, relatedRecalls, relatedProjects, contacts, visits, tasks])
  const action = useMemo(() => nextAction(intelligence.score, relatedRecalls, relatedProjects, contacts, tasks), [intelligence.score, relatedRecalls, relatedProjects, contacts, tasks])
  const openTasks = tasks.filter(task => task.status !== 'Completed')
  const overdueTasks = openTasks.filter(task => task.due_at && new Date(task.due_at) < new Date())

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
    } catch { setMessage('Workspace activity could not be loaded. Existing facility data is still available.') }
  }

  useEffect(() => {
    setActiveTab('overview'); setContacts(facility?.contacts || []); setNotes(facility?.notes || []); setVisits([]); setTasks([]); setTimeline([])
    loadWorkspace()
  }, [facilityId])
  useEffect(() => {
    const handler = event => event.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', handler); return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  async function post(path, body) {
    setBusy(true); setMessage('')
    try {
      const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Request failed')
      return data
    } catch (error) { setMessage(error.message); return null } finally { setBusy(false) }
  }
  async function addContact(event) {
    event.preventDefault(); const data = await post('/api/contacts', { ...contactForm, facility_id: facilityId })
    if (data) { setContacts(current => [{ ...contactForm, id: data.id }, ...current]); setContactForm({ name: '', role: '', phone: '', email: '' }); await loadWorkspace() }
  }
  async function addNote(event) {
    event.preventDefault(); const data = await post('/api/notes', { facility_id: facilityId, body: noteBody, created_by: 'Travis Blevins' })
    if (data) { setNotes(current => [{ id: data.id, body: noteBody, created_at: new Date().toISOString() }, ...current]); setNoteBody(''); await loadWorkspace() }
  }
  async function addTask(event) {
    event.preventDefault(); const data = await post('/api/tasks', { ...taskForm, facility_id: facilityId, due_at: taskForm.due_at ? new Date(taskForm.due_at).toISOString() : null })
    if (data) { setTaskForm({ title: '', priority: 'Medium', due_at: '' }); await loadWorkspace() }
  }
  async function toggleTask(task) {
    await post('/api/tasks', { ...task, facility_id: facilityId, status: task.status === 'Completed' ? 'Open' : 'Completed' }); await loadWorkspace()
  }
  async function addVisit(event) {
    event.preventDefault(); const data = await post('/api/visits', { ...visitForm, facility_id: facilityId, started_at: new Date(visitForm.started_at).toISOString(), status: 'Completed' })
    if (data) { setVisitForm({ visit_type: 'Site visit', started_at: dateInputValue(), summary: '', outcome: '', next_step: '' }); await loadWorkspace() }
  }

  if (!facility) return null
  const address = addressOf(facility); const mapLink = mapsUrl(facility)
  const mergedTimeline = [
    ...timeline,
    ...relatedRecalls.map(item => ({ id: `recall-${item.id}`, event_type: 'recall', title: item.product || 'Recall activity', detail: item.reason || '', event_at: item.date || item.report_date })),
    ...relatedProjects.map(item => ({ id: `project-${item.id}`, event_type: 'growth', title: item.title || 'Growth signal', detail: item.description || '', event_at: item.date || item.project_date })),
  ].sort((a, b) => String(b.event_at || '').localeCompare(String(a.event_at || '')))

  return <div className="facility-workspace-overlay" onClick={onClose}>
    <aside className="facility-workspace" onClick={event => event.stopPropagation()} aria-label={`${facilityName} workspace`}>
      <header className="workspace-header">
        <div className="workspace-title-block">
          <p className="eyebrow">EXECUTIVE FACILITY WORKSPACE</p>
          <h2>{facilityName}</h2>
          <div className="workspace-subtitle"><span>{address || 'Location unavailable'}</span><StatusPill tone="status">{facility.status || 'Prospect'}</StatusPill><StatusPill tone={String(facility.priority || '').toLowerCase()}>{facility.priority || 'Medium'}</StatusPill></div>
        </div>
        <div className="workspace-header-actions">
          {mapLink && <a className="workspace-button secondary" href={mapLink} target="_blank" rel="noreferrer">Open map</a>}
          <button className="workspace-button" type="button" onClick={() => isInRoute ? onRemoveFromRoute?.(facility) : onAddToRoute?.(facility)}>{isInRoute ? 'Remove from route' : 'Add to route'}</button>
          <button className="workspace-close" type="button" onClick={onClose} aria-label="Close workspace">×</button>
        </div>
      </header>

      <section className="workspace-command-strip">
        <div className="workspace-score"><div className="workspace-score-ring" style={{ '--score': `${intelligence.score * 3.6}deg` }}><strong>{intelligence.score}</strong></div><div><span>Opportunity score</span><b>{scoreLabel(intelligence.score)}</b></div></div>
        <div className="command-metric"><span>Last visit</span><strong>{visits[0] ? formatDate(visits[0].started_at) : 'Never'}</strong></div>
        <div className="command-metric"><span>Open tasks</span><strong>{openTasks.length}</strong><small>{overdueTasks.length ? `${overdueTasks.length} overdue` : 'On track'}</small></div>
        <div className="command-metric"><span>Contacts</span><strong>{contacts.length}</strong></div>
        <div className="command-metric"><span>Verified signals</span><strong>{relatedRecalls.length + relatedProjects.length}</strong></div>
      </section>

      <nav className="workspace-tabs" aria-label="Facility workspace sections">
        {TABS.map(id => <TabButton key={id} id={id} activeTab={activeTab} setActiveTab={setActiveTab} count={id === 'contacts' ? contacts.length : id === 'visits' ? visits.length : id === 'tasks' ? openTasks.length : id === 'notes' ? notes.length : id === 'timeline' ? mergedTimeline.length : undefined} />)}
      </nav>

      {message && <div className="workspace-message">{message}</div>}
      <main className="workspace-content">
        {activeTab === 'overview' && <div className="workspace-overview-grid">
          <section className="workspace-panel recommendation-panel"><div className="panel-kicker">NEXT BEST ACTION</div><h3>{action.title}</h3><p>{action.detail}</p><button type="button" className="workspace-button" onClick={() => setActiveTab(openTasks.length ? 'tasks' : contacts.length ? 'visits' : 'contacts')}>Work this action</button></section>
          <section className="workspace-panel"><div className="workspace-panel-heading"><h3>Facility profile</h3><span>Verified record</span></div><dl className="workspace-details">
            <div><dt>Parent company</dt><dd>{facility.parent || 'Not recorded'}</dd></div><div><dt>Category</dt><dd>{facility.category || 'Not recorded'}</dd></div><div><dt>Products</dt><dd>{facility.products || 'Not recorded'}</dd></div><div><dt>Employees</dt><dd>{facility.employees || 'Not recorded'}</dd></div><div><dt>Plant phone</dt><dd>{facility.phone || 'Not recorded'}</dd></div><div><dt>Website</dt><dd>{facility.website || 'Not recorded'}</dd></div>
          </dl></section>
          <section className="workspace-panel"><div className="workspace-panel-heading"><h3>Relationship health</h3><span>CRM activity</span></div><div className="health-list"><div><span>Known contacts</span><strong>{contacts.length}</strong></div><div><span>Recorded visits</span><strong>{visits.length}</strong></div><div><span>Open follow-ups</span><strong>{openTasks.length}</strong></div><div><span>CRM notes</span><strong>{notes.length}</strong></div></div></section>
          <section className="workspace-panel"><div className="workspace-panel-heading"><h3>External intelligence</h3><span>Matched by facility name</span></div><div className="signal-cards"><article><b>{relatedRecalls.length}</b><span>Recall signals</span><small>{relatedRecalls[0] ? formatDate(relatedRecalls[0].date || relatedRecalls[0].report_date) : 'None linked'}</small></article><article><b>{relatedProjects.length}</b><span>Growth signals</span><small>{relatedProjects[0] ? formatDate(relatedProjects[0].date || relatedProjects[0].project_date) : 'None linked'}</small></article></div></section>
        </div>}

        {activeTab === 'contacts' && <div className="workspace-two-column"><section className="workspace-panel"><div className="workspace-panel-heading"><h3>Decision-makers and contacts</h3><span>{contacts.length} total</span></div>{contacts.length ? <div className="contact-grid">{contacts.map(contact => <article className="contact-card" key={contact.id || contact.email || contact.name}><div className="contact-avatar">{String(contact.name || '?').slice(0,1).toUpperCase()}</div><div><h4>{contact.name || 'Unnamed contact'}</h4><p>{contact.role || 'Role not recorded'}</p><div className="contact-links">{contact.phone && <a href={`tel:${contact.phone}`}>{contact.phone}</a>}{contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}</div></div></article>)}</div> : <Empty>No contacts recorded. Add the first verified relationship.</Empty>}</section><section className="workspace-panel sticky-form"><h3>Add contact</h3><form className="workspace-form" onSubmit={addContact}><label>Name<input required value={contactForm.name} onChange={e => setContactForm({...contactForm,name:e.target.value})}/></label><label>Role<input value={contactForm.role} onChange={e => setContactForm({...contactForm,role:e.target.value})}/></label><label>Phone<input value={contactForm.phone} onChange={e => setContactForm({...contactForm,phone:e.target.value})}/></label><label>Email<input type="email" value={contactForm.email} onChange={e => setContactForm({...contactForm,email:e.target.value})}/></label><button className="workspace-button" disabled={busy}>Save contact</button></form></section></div>}

        {activeTab === 'visits' && <div className="workspace-two-column"><section className="workspace-panel"><div className="workspace-panel-heading"><h3>Visit history</h3><span>{visits.length} recorded</span></div>{visits.length ? <div className="record-list">{visits.map(visit => <article className="record-card" key={visit.id}><div><StatusPill tone="visit">{visit.visit_type || 'Site visit'}</StatusPill><h4>{visit.summary || visit.outcome || 'Facility visit'}</h4><p>{formatDate(visit.started_at,true)} · {formatDuration(visit.duration_minutes)}</p>{visit.next_step && <small>Next: {visit.next_step}</small>}</div><StatusPill tone={visit.status === 'Completed' ? 'complete' : 'open'}>{visit.status}</StatusPill></article>)}</div> : <Empty>No visits recorded for this facility.</Empty>}</section><section className="workspace-panel sticky-form"><h3>Log visit</h3><form className="workspace-form" onSubmit={addVisit}><label>Visit type<select value={visitForm.visit_type} onChange={e => setVisitForm({...visitForm,visit_type:e.target.value})}><option>Site visit</option><option>Sales meeting</option><option>Walkthrough</option><option>Service review</option><option>Virtual meeting</option></select></label><label>Date and time<input type="datetime-local" required value={visitForm.started_at} onChange={e => setVisitForm({...visitForm,started_at:e.target.value})}/></label><label>Summary<textarea required rows="3" value={visitForm.summary} onChange={e => setVisitForm({...visitForm,summary:e.target.value})}/></label><label>Outcome<textarea rows="2" value={visitForm.outcome} onChange={e => setVisitForm({...visitForm,outcome:e.target.value})}/></label><label>Next step<input value={visitForm.next_step} onChange={e => setVisitForm({...visitForm,next_step:e.target.value})}/></label><button className="workspace-button" disabled={busy}>Save visit</button></form></section></div>}

        {activeTab === 'tasks' && <div className="workspace-two-column"><section className="workspace-panel"><div className="workspace-panel-heading"><h3>Facility tasks</h3><span>{openTasks.length} open · {overdueTasks.length} overdue</span></div>{tasks.length ? <div className="task-list">{tasks.map(task => { const overdue = task.status !== 'Completed' && task.due_at && new Date(task.due_at) < new Date(); return <article className={`task-row ${task.status === 'Completed' ? 'done' : ''}`} key={task.id}><button type="button" className="task-check" onClick={() => toggleTask(task)} aria-label="Toggle task">{task.status === 'Completed' ? '✓' : ''}</button><div><h4>{task.title}</h4><p>{task.due_at ? `Due ${formatDate(task.due_at)}` : 'No due date'} · {task.assigned_to || 'Unassigned'}</p></div><StatusPill tone={overdue ? 'critical' : String(task.priority || '').toLowerCase()}>{overdue ? 'Overdue' : task.priority}</StatusPill></article>})}</div> : <Empty>No tasks recorded.</Empty>}</section><section className="workspace-panel sticky-form"><h3>Create follow-up</h3><form className="workspace-form" onSubmit={addTask}><label>Task<input required value={taskForm.title} onChange={e => setTaskForm({...taskForm,title:e.target.value})}/></label><label>Priority<select value={taskForm.priority} onChange={e => setTaskForm({...taskForm,priority:e.target.value})}><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></label><label>Due date<input type="datetime-local" value={taskForm.due_at} onChange={e => setTaskForm({...taskForm,due_at:e.target.value})}/></label><button className="workspace-button" disabled={busy}>Create task</button></form></section></div>}

        {activeTab === 'timeline' && <section className="workspace-panel timeline-panel"><div className="workspace-panel-heading"><h3>Unified activity timeline</h3><span>{mergedTimeline.length} events</span></div>{mergedTimeline.length ? <div className="unified-timeline">{mergedTimeline.map(event => <article key={event.id}><span className={`timeline-icon ${event.event_type || 'activity'}`}></span><div><div className="timeline-meta"><StatusPill>{String(event.event_type || 'activity').replace('_',' ')}</StatusPill><time>{formatDate(event.event_at,true)}</time></div><h4>{event.title}</h4>{event.detail && <p>{event.detail}</p>}<small>{event.created_by || 'Verified source'}</small></div></article>)}</div> : <Empty>No activity has been recorded.</Empty>}</section>}

        {activeTab === 'notes' && <div className="workspace-two-column"><section className="workspace-panel"><div className="workspace-panel-heading"><h3>CRM notes</h3><span>{notes.length} total</span></div>{notes.length ? <div className="notes-list">{notes.map(note => <article key={note.id}><p>{note.body}</p><small>{formatDate(note.created_at,true)} · Travis Blevins</small></article>)}</div> : <Empty>No notes recorded.</Empty>}</section><section className="workspace-panel sticky-form"><h3>Add note</h3><form className="workspace-form" onSubmit={addNote}><label>Note<textarea required rows="8" value={noteBody} onChange={e => setNoteBody(e.target.value)} placeholder="Record verified facts, commitments, objections, or next steps."/></label><button className="workspace-button" disabled={busy}>Save note</button></form></section></div>}

        {activeTab === 'intelligence' && <div className="intelligence-layout"><section className="workspace-panel intelligence-score-panel"><div className="large-score">{intelligence.score}</div><p className="panel-kicker">DETERMINISTIC OPPORTUNITY SCORE</p><h3>{scoreLabel(intelligence.score)}</h3><p>Calculated only from stored facility, CRM, recall, construction, visit, contact, and task data.</p></section><section className="workspace-panel"><div className="workspace-panel-heading"><h3>Why this score</h3><span>Transparent rules</span></div>{intelligence.reasons.length ? <div className="reason-list">{intelligence.reasons.map((reason,index) => <div key={`${reason.label}-${index}`}><span>{reason.label}</span><strong>+{reason.points}</strong></div>)}</div> : <Empty>No scoring signals beyond the baseline record.</Empty>}</section><section className="workspace-panel recommendation-panel full-span"><div className="panel-kicker">RECOMMENDED NEXT ACTION</div><h3>{action.title}</h3><p>{action.detail}</p><div className="guardrail">Santera does not infer unverified facts. Confirm all external intelligence before using it in outreach.</div></section></div>}
      </main>
    </aside>
  </div>
}
