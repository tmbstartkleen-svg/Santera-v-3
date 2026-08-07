import { useEffect, useMemo, useState } from 'react'
import './CollaborationPage.css'
import './OrgChart.css'

const ROLE_TONES = {
  Owner: 'owner', Administrator: 'admin', Executive: 'executive',
  'Sales Manager': 'manager', 'Sales Representative': 'sales',
  'Service Manager': 'service', 'Service Technician': 'technician', 'Read-Only': 'readonly',
}

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?'
}

function formatDate(value, withTime = false) {
  if (!value) return 'Not recorded'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not recorded'
  return date.toLocaleString(undefined, withTime
    ? { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { month: 'short', day: 'numeric', year: 'numeric' })
}

function Empty({ children }) { return <div className="collab-empty">{children}</div> }
function Badge({ children, tone = '' }) { return <span className={`collab-badge ${tone}`}>{children}</span> }

export default function CollaborationPage({ facilities = [] }) {
  const [active, setActive] = useState('team')
  const [users, setUsers] = useState([])
  const [notifications, setNotifications] = useState([])
  const [activity, setActivity] = useState([])
  const [audit, setAudit] = useState([])
  const [assignments, setAssignments] = useState([])
  const [orgChartDocuments, setOrgChartDocuments] = useState([])
  const [orgChartNodes, setOrgChartNodes] = useState([])
  const [chartPreview, setChartPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [userForm, setUserForm] = useState({ name: '', email: '', title: '', role: 'Sales Representative', territory: '', department: 'Sales' })
  const [assignmentForm, setAssignmentForm] = useState({ facility_id: '', user_id: '', assignment_type: 'Facility owner' })
  const [nodeForm, setNodeForm] = useState({ user_id: '', display_name: '', title: '', department: '', manager_node_id: '' })

  async function request(url, options) {
    const response = await fetch(url, options)
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Request failed')
    return data
  }

  async function load() {
    setMessage('')
    try {
      const data = await request('/api/collaboration')
      setUsers(data.users || [])
      setNotifications(data.notifications || [])
      setActivity(data.activity || [])
      setAudit(data.audit || [])
      setAssignments(data.assignments || [])
      setOrgChartDocuments(data.orgChartDocuments || [])
      setOrgChartNodes(data.orgChartNodes || [])
    } catch (error) {
      setMessage(error.message)
    }
  }

  useEffect(() => { load() }, [])

  async function createUser(event) {
    event.preventDefault(); setBusy(true); setMessage('')
    try {
      await request('/api/collaboration', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_user', ...userForm }),
      })
      setUserForm({ name: '', email: '', title: '', role: 'Sales Representative', territory: '', department: 'Sales' })
      await load()
    } catch (error) { setMessage(error.message) } finally { setBusy(false) }
  }

  async function createAssignment(event) {
    event.preventDefault(); setBusy(true); setMessage('')
    try {
      await request('/api/collaboration', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'assign_facility', ...assignmentForm }),
      })
      setAssignmentForm({ facility_id: '', user_id: '', assignment_type: 'Facility owner' })
      await load()
    } catch (error) { setMessage(error.message) } finally { setBusy(false) }
  }

  async function markNotification(id) {
    try {
      await request('/api/collaboration', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_notification_read', id }),
      })
      setNotifications(current => current.map(item => item.id === id ? { ...item, read_at: new Date().toISOString() } : item))
    } catch (error) { setMessage(error.message) }
  }

  async function uploadOrgChart(event) {
    const file = event.target.files?.[0]; if (!file) return
    if (file.size > 2_000_000) { setMessage('Use a chart file under 2 MB for browser preview, or connect SharePoint/OneDrive for larger controlled files.'); return }
    if (chartPreview) URL.revokeObjectURL(chartPreview)
    setChartPreview(URL.createObjectURL(file)); setBusy(true); setMessage('')
    try {
      await request('/api/collaboration', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'save_org_chart_document', file_name: file.name, mime_type: file.type, file_size: file.size, storage_provider: 'Browser preview', status: 'Staged' }) })
      await load()
    } catch (error) { setMessage(error.message) } finally { setBusy(false) }
  }

  async function addOrgNode(event) {
    event.preventDefault(); setBusy(true); setMessage('')
    try {
      await request('/api/collaboration', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'save_org_chart_node', ...nodeForm }) })
      setNodeForm({ user_id: '', display_name: '', title: '', department: '', manager_node_id: '' }); await load()
    } catch (error) { setMessage(error.message) } finally { setBusy(false) }
  }

  const activeUsers = users.filter(user => user.status !== 'Inactive')
  const unread = notifications.filter(item => !item.read_at)
  const facilityName = id => facilities.find(item => String(item.id) === String(id))?.name || 'Unknown facility'
  const userName = id => users.find(item => String(item.id) === String(id))?.name || 'Unassigned'
  const metrics = useMemo(() => [
    ['Active users', activeUsers.length, 'Across all roles'],
    ['Unread alerts', unread.length, 'Requires attention'],
    ['Facility assignments', assignments.length, 'Named ownership'],
    ['Audit events', audit.length, 'Recent governance log'],
  ], [activeUsers.length, unread.length, assignments.length, audit.length])

  const tabs = [['team', 'Team'], ['orgchart', 'Organization Chart'], ['notifications', `Notifications${unread.length ? ` (${unread.length})` : ''}`], ['activity', 'Activity'], ['assignments', 'Assignments'], ['audit', 'Audit log'], ['settings', 'Settings']]

  return <div className="collaboration-page">
    <section className="collab-hero">
      <div><p className="eyebrow">BUILD 14 · ENTERPRISE COLLABORATION</p><h2>One governed workspace for sales, service, and leadership.</h2><p>Manage users, roles, assignments, alerts, shared activity, and accountability without breaking Santera's facility-first architecture.</p></div>
      <div className="collab-org"><span>Organization</span><strong>Startkleen</strong><small>Single organization mode</small></div>
    </section>

    <section className="collab-metrics">{metrics.map(([label, value, detail]) => <article key={label}><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>)}</section>

    {message && <div className="collab-message">{message}</div>}

    <div className="collab-tabs">{tabs.map(([id, label]) => <button key={id} className={active === id ? 'active' : ''} onClick={() => setActive(id)}>{label}</button>)}</div>

    {active === 'team' && <div className="collab-grid two-column">
      <section className="collab-panel"><div className="collab-heading"><div><p className="eyebrow">PEOPLE + ACCESS</p><h3>Organization users</h3></div><span>{activeUsers.length} active</span></div>
        {users.length ? <div className="user-list">{users.map(user => <article key={user.id} className="user-card"><div className="user-avatar">{initials(user.name)}</div><div className="user-main"><div><h4>{user.name}</h4><p>{user.title || 'Title not recorded'} · {user.department || 'General'}</p></div><div className="user-tags"><Badge tone={ROLE_TONES[user.role]}>{user.role}</Badge><Badge>{user.territory || 'No territory'}</Badge><Badge tone={user.status === 'Inactive' ? 'critical' : 'success'}>{user.status || 'Active'}</Badge></div><small>{user.email}</small></div></article>)}</div> : <Empty>No users recorded yet.</Empty>}
      </section>
      <section className="collab-panel sticky"><div className="collab-heading"><div><p className="eyebrow">ADD TEAM MEMBER</p><h3>Create user</h3></div></div><form className="collab-form" onSubmit={createUser}><label>Name<input required value={userForm.name} onChange={e => setUserForm({ ...userForm, name: e.target.value })}/></label><label>Email<input required type="email" value={userForm.email} onChange={e => setUserForm({ ...userForm, email: e.target.value })}/></label><label>Title<input value={userForm.title} onChange={e => setUserForm({ ...userForm, title: e.target.value })}/></label><label>Role<select value={userForm.role} onChange={e => setUserForm({ ...userForm, role: e.target.value })}>{Object.keys(ROLE_TONES).map(role => <option key={role}>{role}</option>)}</select></label><label>Department<select value={userForm.department} onChange={e => setUserForm({ ...userForm, department: e.target.value })}><option>Sales</option><option>Service</option><option>Operations</option><option>Executive</option><option>Administration</option></select></label><label>Territory<input value={userForm.territory} onChange={e => setUserForm({ ...userForm, territory: e.target.value })}/></label><button disabled={busy}>Create user</button></form></section>
    </div>}

    {active === 'orgchart' && <div className="collab-grid org-chart-layout"><section className="collab-panel"><div className="collab-heading"><div><p className="eyebrow">COMPANY STRUCTURE</p><h3>Organization chart</h3></div><span>{orgChartNodes.length} positions</span></div>{orgChartNodes.length ? <div className="org-chart-tree">{orgChartNodes.map(node => <article key={node.id}><div className="user-avatar">{initials(node.display_name)}</div><div><strong>{node.display_name}</strong><span>{node.title || 'Title pending'} · {node.department || 'Department pending'}</span><small>{node.manager_node_id ? `Reports to ${orgChartNodes.find(item => item.id === node.manager_node_id)?.display_name || 'assigned manager'}` : 'Top-level position'}</small></div></article>)}</div> : <Empty>Upload an existing chart or add the first leadership position.</Empty>}{chartPreview && <div className="org-chart-preview"><iframe src={chartPreview} title="Organization chart preview"/></div>}</section><aside className="collab-grid"><section className="collab-panel"><p className="eyebrow">UPLOAD CHART</p><h3>Stage company structure file</h3><p className="settings-copy">PDF and image previews work locally now. SharePoint or OneDrive will become controlled storage when connected.</p><label className="org-upload"><input type="file" accept=".pdf,image/*" onChange={uploadOrgChart}/><span>{busy ? 'Uploading…' : 'Choose PDF or image'}</span></label>{orgChartDocuments.map(doc => <div className="org-document" key={doc.id}><strong>{doc.file_name}</strong><small>{Math.round(doc.file_size/1024)} KB · {doc.status}</small></div>)}</section><section className="collab-panel"><p className="eyebrow">ADD POSITION</p><h3>Structure record</h3><form className="collab-form" onSubmit={addOrgNode}><label>Link team member<select value={nodeForm.user_id} onChange={e=>{const user=users.find(item=>item.id===e.target.value);setNodeForm({...nodeForm,user_id:e.target.value,display_name:user?.name||nodeForm.display_name,title:user?.title||nodeForm.title,department:user?.department||nodeForm.department})}}><option value="">Manual position</option>{activeUsers.map(user=><option key={user.id} value={user.id}>{user.name}</option>)}</select></label><label>Name<input required value={nodeForm.display_name} onChange={e=>setNodeForm({...nodeForm,display_name:e.target.value})}/></label><label>Title<input value={nodeForm.title} onChange={e=>setNodeForm({...nodeForm,title:e.target.value})}/></label><label>Department<input value={nodeForm.department} onChange={e=>setNodeForm({...nodeForm,department:e.target.value})}/></label><label>Reports to<select value={nodeForm.manager_node_id} onChange={e=>setNodeForm({...nodeForm,manager_node_id:e.target.value})}><option value="">Top level</option>{orgChartNodes.map(node=><option key={node.id} value={node.id}>{node.display_name}</option>)}</select></label><button disabled={busy}>Add position</button></form></section></aside></div>}

    {active === 'notifications' && <section className="collab-panel"><div className="collab-heading"><div><p className="eyebrow">IN-APP ALERTS</p><h3>Notification center</h3></div><span>{unread.length} unread</span></div>{notifications.length ? <div className="notification-list">{notifications.map(item => <button key={item.id} className={item.read_at ? 'notification read' : 'notification'} onClick={() => !item.read_at && markNotification(item.id)}><span className={`notification-dot ${item.category || 'general'}`}></span><div><strong>{item.title}</strong><p>{item.body}</p><small>{formatDate(item.created_at, true)} · {item.category || 'General'}</small></div><Badge tone={item.read_at ? '' : 'success'}>{item.read_at ? 'Read' : 'New'}</Badge></button>)}</div> : <Empty>No notifications recorded.</Empty>}</section>}

    {active === 'activity' && <section className="collab-panel"><div className="collab-heading"><div><p className="eyebrow">OPERATIONAL HEARTBEAT</p><h3>Company activity</h3></div><span>{activity.length} recent events</span></div>{activity.length ? <div className="activity-feed">{activity.map(item => <article key={item.id}><div className="activity-icon">{String(item.event_type || 'A').slice(0, 1).toUpperCase()}</div><div><div className="activity-meta"><Badge>{String(item.event_type || 'activity').replaceAll('_', ' ')}</Badge><time>{formatDate(item.created_at, true)}</time></div><h4>{item.title}</h4>{item.detail && <p>{item.detail}</p>}<small>{item.actor_name || 'System'}</small></div></article>)}</div> : <Empty>No organization activity recorded.</Empty>}</section>}

    {active === 'assignments' && <div className="collab-grid two-column"><section className="collab-panel"><div className="collab-heading"><div><p className="eyebrow">ACCOUNTABILITY</p><h3>Facility assignments</h3></div><span>{assignments.length} active</span></div>{assignments.length ? <div className="assignment-list">{assignments.map(item => <article key={item.id}><div><h4>{facilityName(item.facility_id)}</h4><p>{item.assignment_type}</p></div><div><strong>{userName(item.user_id)}</strong><small>Assigned {formatDate(item.created_at)}</small></div></article>)}</div> : <Empty>No facility assignments recorded.</Empty>}</section><section className="collab-panel sticky"><div className="collab-heading"><div><p className="eyebrow">ASSIGN WORK</p><h3>New assignment</h3></div></div><form className="collab-form" onSubmit={createAssignment}><label>Facility<select required value={assignmentForm.facility_id} onChange={e => setAssignmentForm({ ...assignmentForm, facility_id: e.target.value })}><option value="">Select facility</option>{facilities.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><label>Team member<select required value={assignmentForm.user_id} onChange={e => setAssignmentForm({ ...assignmentForm, user_id: e.target.value })}><option value="">Select user</option>{activeUsers.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><label>Assignment type<select value={assignmentForm.assignment_type} onChange={e => setAssignmentForm({ ...assignmentForm, assignment_type: e.target.value })}><option>Facility owner</option><option>Backup owner</option><option>Sales representative</option><option>Account manager</option><option>Service technician</option><option>Territory manager</option></select></label><button disabled={busy}>Save assignment</button></form></section></div>}

    {active === 'audit' && <section className="collab-panel"><div className="collab-heading"><div><p className="eyebrow">GOVERNANCE</p><h3>Audit log</h3></div><span>Immutable application events</span></div>{audit.length ? <div className="audit-table"><div className="audit-row audit-head"><span>Time</span><span>User</span><span>Action</span><span>Entity</span><span>Summary</span></div>{audit.map(item => <div className="audit-row" key={item.id}><span>{formatDate(item.created_at, true)}</span><span>{item.actor_name || 'System'}</span><span><Badge>{item.action}</Badge></span><span>{item.entity_type}{item.entity_id ? ` · ${String(item.entity_id).slice(0, 8)}` : ''}</span><span>{item.summary || 'No summary'}</span></div>)}</div> : <Empty>No audit events recorded.</Empty>}</section>}

    {active === 'settings' && <div className="collab-grid settings-grid"><section className="collab-panel"><p className="eyebrow">ORGANIZATION</p><h3>Company profile</h3><dl className="settings-list"><div><dt>Name</dt><dd>Startkleen</dd></div><div><dt>Mode</dt><dd>Single organization</dd></div><div><dt>Data region</dt><dd>Cloudflare D1</dd></div><div><dt>Facility model</dt><dd>facility_id centered</dd></div></dl></section><section className="collab-panel"><p className="eyebrow">ROLE POLICY</p><h3>Permission model</h3><p className="settings-copy">Build 14 establishes role records and ownership metadata. Authentication enforcement should be connected to Cloudflare Access or your chosen identity provider before public deployment.</p><div className="permission-grid"><Badge tone="owner">Owner · full control</Badge><Badge tone="admin">Administrator · manage system</Badge><Badge tone="manager">Managers · team oversight</Badge><Badge tone="sales">Representatives · assigned work</Badge><Badge tone="readonly">Read-Only · view access</Badge></div></section><section className="collab-panel full"><p className="eyebrow">ENTERPRISE GUARDRAIL</p><h3>Access is modeled, not yet authenticated.</h3><p className="settings-copy">This build adds the data model, administration experience, assignments, alerts, activity feed, and audit trail. It intentionally does not pretend that front-end role labels are security. Production authorization must be enforced at the API boundary.</p></section></div>}
  </div>
}
