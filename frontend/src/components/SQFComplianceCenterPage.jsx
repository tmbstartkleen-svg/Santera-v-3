import { useMemo, useState } from 'react'
import './SQFComplianceCenterPage.css'

const MODULES = [
  ['mss', 'Master Sanitation Schedule'],
  ['ssop', 'SSOP Management'],
  ['corrective', 'Corrective Actions'],
  ['environmental', 'Environmental Monitoring'],
  ['preop', 'Pre-Op Inspections'],
  ['chemical', 'Chemical Management'],
  ['training', 'Training & Certifications'],
  ['audit', 'Audit Readiness'],
]

const DEFAULT_TASKS = [
  { id: 'sqf-1', module: 'mss', title: 'Verify weekly overhead structure cleaning', facility: 'Primary Facility', owner: 'Site Manager', due: '', status: 'Open', severity: 'High' },
  { id: 'sqf-2', module: 'corrective', title: 'Close documentation frequency corrective action', facility: 'Primary Facility', owner: 'FSQA', due: '', status: 'In Progress', severity: 'Critical' },
  { id: 'sqf-3', module: 'training', title: 'Retrain site leadership on FSQA ticket escalation', facility: 'Primary Facility', owner: 'Regional Manager', due: '', status: 'Open', severity: 'Medium' },
]

function loadStored(key, fallback) {
  try {
    const stored = window.localStorage.getItem(key)
    return stored ? JSON.parse(stored) : fallback
  } catch {
    return fallback
  }
}

function saveStored(key, value) {
  window.localStorage.setItem(key, JSON.stringify(value))
}

function statusTone(status) {
  if (status === 'Complete' || status === 'Verified') return 'positive'
  if (status === 'In Progress') return 'warning'
  return 'neutral'
}

export default function SQFComplianceCenterPage({ facilities = [] }) {
  const [activeModule, setActiveModule] = useState('overview')
  const [tasks, setTasks] = useState(() => loadStored('santera-sqf-tasks', DEFAULT_TASKS))
  const [search, setSearch] = useState('')
  const [selectedTask, setSelectedTask] = useState(null)
  const [form, setForm] = useState({ title: '', facility: '', owner: '', due: '', severity: 'Medium' })

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase()
    return tasks.filter(task => {
      const moduleMatch = activeModule === 'overview' || task.module === activeModule
      const searchMatch = !query || JSON.stringify(task).toLowerCase().includes(query)
      return moduleMatch && searchMatch
    })
  }, [tasks, activeModule, search])

  const metrics = useMemo(() => {
    const open = tasks.filter(task => task.status !== 'Complete' && task.status !== 'Verified').length
    const critical = tasks.filter(task => task.severity === 'Critical' && task.status !== 'Complete').length
    const complete = tasks.filter(task => task.status === 'Complete' || task.status === 'Verified').length
    const readiness = tasks.length ? Math.round((complete / tasks.length) * 100) : 100
    return { open, critical, complete, readiness }
  }, [tasks])

  function persist(next) {
    setTasks(next)
    saveStored('santera-sqf-tasks', next)
  }

  function addTask(event) {
    event.preventDefault()
    if (!form.title.trim()) return
    const task = {
      id: `sqf-${Date.now()}`,
      module: activeModule === 'overview' ? 'corrective' : activeModule,
      title: form.title.trim(),
      facility: form.facility || 'Primary Facility',
      owner: form.owner || 'Unassigned',
      due: form.due,
      severity: form.severity,
      status: 'Open',
      notes: '',
      verification: '',
      createdAt: new Date().toISOString(),
    }
    persist([task, ...tasks])
    setForm({ title: '', facility: '', owner: '', due: '', severity: 'Medium' })
  }

  function updateTask(id, patch) {
    const next = tasks.map(task => task.id === id ? { ...task, ...patch } : task)
    persist(next)
    setSelectedTask(current => current?.id === id ? { ...current, ...patch } : current)
  }

  return (
    <div className="sqf-page">
      <section className="sqf-hero">
        <div>
          <p className="sqf-eyebrow">FOOD SAFETY OPERATING SYSTEM</p>
          <h2>SQF Compliance Center</h2>
          <p>Control sanitation documentation, corrective actions, verification, training, and audit readiness from one executive workspace.</p>
        </div>
        <div className="sqf-readiness-ring" style={{ '--readiness': metrics.readiness }}>
          <strong>{metrics.readiness}%</strong>
          <span>Audit readiness</span>
        </div>
      </section>

      <section className="sqf-metrics">
        <article><span>Open compliance items</span><strong>{metrics.open}</strong><small>Require action or verification</small></article>
        <article><span>Critical findings</span><strong>{metrics.critical}</strong><small>Immediate escalation required</small></article>
        <article><span>Completed controls</span><strong>{metrics.complete}</strong><small>Closed or independently verified</small></article>
        <article><span>Active facilities</span><strong>{facilities.length || 1}</strong><small>Available for compliance assignment</small></article>
      </section>

      <nav className="sqf-module-tabs" aria-label="SQF compliance modules">
        <button type="button" className={activeModule === 'overview' ? 'is-active' : ''} onClick={() => setActiveModule('overview')}>Executive Overview</button>
        {MODULES.map(([id, label]) => <button key={id} type="button" className={activeModule === id ? 'is-active' : ''} onClick={() => setActiveModule(id)}>{label}</button>)}
      </nav>

      <section className="sqf-layout">
        <div className="sqf-panel">
          <header className="sqf-panel__header">
            <div><p className="sqf-eyebrow">COMPLIANCE CONTROL BOARD</p><h3>{activeModule === 'overview' ? 'All active requirements' : MODULES.find(item => item[0] === activeModule)?.[1]}</h3></div>
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search tasks, owners, or facilities…" />
          </header>

          <div className="sqf-table-wrap">
            <table className="sqf-table">
              <thead><tr><th>Requirement</th><th>Facility</th><th>Owner</th><th>Severity</th><th>Status</th><th>Due</th></tr></thead>
              <tbody>
                {filteredTasks.map(task => (
                  <tr key={task.id} onClick={() => setSelectedTask(task)}>
                    <td><strong>{task.title}</strong><small>{MODULES.find(item => item[0] === task.module)?.[1] || 'Compliance'}</small></td>
                    <td>{task.facility}</td>
                    <td>{task.owner}</td>
                    <td><span className={`sqf-severity is-${task.severity.toLowerCase()}`}>{task.severity}</span></td>
                    <td><span className={`sqf-status is-${statusTone(task.status)}`}>{task.status}</span></td>
                    <td>{task.due || 'Not scheduled'}</td>
                  </tr>
                ))}
                {!filteredTasks.length && <tr><td colSpan="6" className="sqf-empty">No matching compliance requirements.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="sqf-panel sqf-create-panel">
          <p className="sqf-eyebrow">NEW COMPLIANCE CONTROL</p>
          <h3>Create requirement</h3>
          <form onSubmit={addTask}>
            <label>Requirement<input value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} placeholder="Describe the required action" /></label>
            <label>Facility<select value={form.facility} onChange={event => setForm({ ...form, facility: event.target.value })}><option value="">Primary Facility</option>{facilities.map(facility => <option key={facility.id || facility.name}>{facility.name || facility.facility_name || facility.company}</option>)}</select></label>
            <label>Owner<input value={form.owner} onChange={event => setForm({ ...form, owner: event.target.value })} placeholder="Site Manager, FSQA, Regional Manager…" /></label>
            <label>Due date<input type="date" value={form.due} onChange={event => setForm({ ...form, due: event.target.value })} /></label>
            <label>Severity<select value={form.severity} onChange={event => setForm({ ...form, severity: event.target.value })}><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></label>
            <button type="submit">Create compliance item</button>
          </form>
        </aside>
      </section>

      {selectedTask && <div className="sqf-drawer-backdrop" onMouseDown={() => setSelectedTask(null)}>
        <aside className="sqf-drawer" onMouseDown={event => event.stopPropagation()}>
          <button className="sqf-drawer__close" type="button" onClick={() => setSelectedTask(null)}>×</button>
          <p className="sqf-eyebrow">COMPLIANCE WORKSPACE</p>
          <h2>{selectedTask.title}</h2>
          <span>{selectedTask.facility} · {selectedTask.owner}</span>
          <label>Status<select value={selectedTask.status} onChange={event => updateTask(selectedTask.id, { status: event.target.value })}><option>Open</option><option>In Progress</option><option>Complete</option><option>Verified</option></select></label>
          <label>Severity<select value={selectedTask.severity} onChange={event => updateTask(selectedTask.id, { severity: event.target.value })}><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></label>
          <label>Due date<input type="date" value={selectedTask.due || ''} onChange={event => updateTask(selectedTask.id, { due: event.target.value })} /></label>
          <label>Owner<input value={selectedTask.owner} onChange={event => updateTask(selectedTask.id, { owner: event.target.value })} /></label>
          <label>Corrective action / evidence<textarea rows="6" value={selectedTask.notes || ''} onChange={event => updateTask(selectedTask.id, { notes: event.target.value })} placeholder="Document root cause, correction, preventive action, evidence, and responsible leadership…" /></label>
          <label>Verification<textarea rows="4" value={selectedTask.verification || ''} onChange={event => updateTask(selectedTask.id, { verification: event.target.value })} placeholder="Record independent verification, effectiveness review, and closure details…" /></label>
        </aside>
      </div>}
    </div>
  )
}
