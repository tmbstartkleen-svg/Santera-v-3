import { useMemo, useState } from 'react'
import './StartupCenter.css'
import {
  generateTransitionPlan,
  getTransitionExecutiveSummary,
  updateTransitionTask,
} from '../lib/transitionIntelligence'

function defaultGoLiveDate() {
  const date = new Date()
  date.setDate(date.getDate() + 28)
  return date.toISOString().slice(0, 10)
}

function formatDate(value) {
  if (!value) return 'Not scheduled'
  const date = new Date(`${value}T12:00:00`)
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

function daysUntil(value) {
  if (!value) return null
  const target = new Date(`${value}T23:59:59`)
  return Math.ceil((target.getTime() - Date.now()) / 86400000)
}

function statusClass(value) {
  return String(value || 'Not Started').toLowerCase().replaceAll(' ', '-')
}

function healthClass(value) {
  return String(value || 'On Track').toLowerCase().replaceAll(' ', '-')
}

function categoryMetrics(plan) {
  const categories = new Map()

  plan.phases.flatMap(phase => phase.tasks).forEach(task => {
    const current = categories.get(task.category) || { category: task.category, total: 0, complete: 0 }
    current.total += 1
    if (task.status === 'Complete') current.complete += 1
    categories.set(task.category, current)
  })

  return [...categories.values()]
    .map(item => ({
      ...item,
      score: item.total ? Math.round((item.complete / item.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8)
}

export default function StartupCenter({ facilities = [] }) {
  const [selectedFacilityId, setSelectedFacilityId] = useState(facilities[0]?.id || '')
  const [goLiveDate, setGoLiveDate] = useState(defaultGoLiveDate)
  const [selectedPhaseId, setSelectedPhaseId] = useState('startup-week-1')
  const [taskState, setTaskState] = useState([])
  const [showCompleted, setShowCompleted] = useState(true)

  const facility = useMemo(() => {
    return facilities.find(item => String(item.id) === String(selectedFacilityId)) || facilities[0] || {
      id: 'startup-demo',
      name: 'New StartKleen Facility',
      city: 'Select a facility',
      state: '',
    }
  }, [facilities, selectedFacilityId])

  const plan = useMemo(() => {
    return generateTransitionPlan({ facility, goLiveDate, existingTasks: taskState })
  }, [facility, goLiveDate, taskState])

  const executive = useMemo(() => getTransitionExecutiveSummary(plan), [plan])
  const categories = useMemo(() => categoryMetrics(plan), [plan])
  const selectedPhase = plan.phases.find(phase => phase.id === selectedPhaseId) || plan.phases[0]
  const visibleTasks = selectedPhase.tasks.filter(task => showCompleted || task.status !== 'Complete')
  const remainingDays = daysUntil(goLiveDate)

  function updateTask(taskId, changes) {
    setTaskState(current => {
      const nextPlan = updateTransitionTask(plan, taskId, changes)
      return nextPlan.phases.flatMap(phase => phase.tasks).map(task => ({
        id: task.id,
        status: task.status,
        completedAt: task.completedAt,
        notes: task.notes,
        evidence: task.evidence,
      }))
    })
  }

  function cycleStatus(task) {
    const next = task.status === 'Not Started'
      ? 'In Progress'
      : task.status === 'In Progress'
        ? 'Complete'
        : 'Not Started'

    updateTask(task.id, {
      status: next,
      completedAt: next === 'Complete' ? new Date().toISOString() : null,
    })
  }

  return (
    <section className="startup-center">
      <header className="startup-center__hero">
        <div>
          <p className="startup-center__eyebrow">SANTERA TRANSITION INTELLIGENCE</p>
          <h2>Startup Command Center</h2>
          <p>Control every critical activity across the four-week startup and four-week post-startup calendar.</p>
        </div>
        <div className="startup-center__selectors">
          <label>
            <span>Facility</span>
            <select value={selectedFacilityId} onChange={event => {
              setSelectedFacilityId(event.target.value)
              setTaskState([])
            }}>
              {facilities.length ? facilities.map(item => (
                <option key={item.id || item.name} value={item.id}>{item.name || item.facility_name}</option>
              )) : <option value="">New StartKleen Facility</option>}
            </select>
          </label>
          <label>
            <span>Go-live date</span>
            <input type="date" value={goLiveDate} onChange={event => {
              setGoLiveDate(event.target.value)
              setTaskState([])
            }} />
          </label>
        </div>
      </header>

      <div className="startup-center__identity">
        <div>
          <span>Active transition</span>
          <h3>{facility.name || facility.facility_name || 'New StartKleen Facility'}</h3>
          <p>{[facility.city, facility.state].filter(Boolean).join(', ') || 'Location not assigned'} · Go live {formatDate(goLiveDate)}</p>
        </div>
        <div className={`startup-health startup-health--${healthClass(executive.health)}`}>
          <span>Transition health</span>
          <strong>{executive.health}</strong>
        </div>
      </div>

      <div className="startup-center__metrics">
        <article className="startup-metric startup-metric--readiness">
          <span>Readiness score</span>
          <strong>{executive.readinessScore}%</strong>
          <div><i style={{ width: `${executive.readinessScore}%` }} /></div>
          <small>{executive.completion}% task completion</small>
        </article>
        <article><span>Days to go-live</span><strong>{remainingDays === null ? '—' : remainingDays}</strong><small>{formatDate(goLiveDate)}</small></article>
        <article><span>Critical open</span><strong>{executive.criticalOpenTasks}</strong><small>Requires leadership attention</small></article>
        <article><span>Blocked tasks</span><strong>{executive.blockedTasks}</strong><small>Dependencies unresolved</small></article>
        <article><span>Overdue tasks</span><strong>{executive.overdueTasks}</strong><small>Immediate recovery required</small></article>
      </div>

      <div className="startup-center__layout">
        <main>
          <div className="startup-timeline">
            {plan.phases.map(phase => (
              <button
                type="button"
                key={phase.id}
                className={`${selectedPhaseId === phase.id ? 'is-active' : ''} ${phase.completion === 100 ? 'is-complete' : ''}`}
                onClick={() => setSelectedPhaseId(phase.id)}
              >
                <span>{phase.phase === 'startup' ? 'Startup' : 'Post-startup'} · Week {phase.week}</span>
                <strong>{phase.title}</strong>
                <div><i style={{ width: `${phase.completion}%` }} /></div>
                <small>{phase.completion}% complete</small>
              </button>
            ))}
          </div>

          <article className="startup-task-panel">
            <div className="startup-task-panel__heading">
              <div>
                <span>{selectedPhase.phase === 'startup' ? 'Pre-go-live' : 'Post-go-live'} · Week {selectedPhase.week}</span>
                <h3>{selectedPhase.title}</h3>
                <p>{selectedPhase.objective}</p>
              </div>
              <label>
                <input type="checkbox" checked={showCompleted} onChange={event => setShowCompleted(event.target.checked)} />
                Show completed
              </label>
            </div>

            <div className="startup-task-list">
              {visibleTasks.map(task => (
                <article key={task.id} className={`startup-task startup-task--${statusClass(task.status)} ${task.blocked ? 'is-blocked' : ''}`}>
                  <button type="button" className="startup-task__check" onClick={() => cycleStatus(task)} aria-label={`Change ${task.title} status`}>
                    {task.status === 'Complete' ? '✓' : task.status === 'In Progress' ? '•' : ''}
                  </button>
                  <div className="startup-task__content">
                    <div className="startup-task__title">
                      <strong>{task.title}</strong>
                      <span className={`priority priority--${task.priority.toLowerCase()}`}>{task.priority}</span>
                    </div>
                    <p>{task.description || `${task.category} task owned by ${task.owner}.`}</p>
                    <div className="startup-task__meta">
                      <span>Owner: <b>{task.owner}</b></span>
                      <span>Due: <b>{formatDate(task.dueDate)}</b></span>
                      <span>Status: <b>{task.status}</b></span>
                      {task.evidenceRequired && <span>Evidence required</span>}
                      {task.customerVisible && <span>Customer visible</span>}
                      {task.blocked && <span className="is-warning">Blocked by dependency</span>}
                    </div>
                  </div>
                  <select value={task.status} onChange={event => updateTask(task.id, {
                    status: event.target.value,
                    completedAt: event.target.value === 'Complete' ? new Date().toISOString() : null,
                  })}>
                    <option>Not Started</option>
                    <option>In Progress</option>
                    <option>Complete</option>
                  </select>
                </article>
              ))}
            </div>
          </article>
        </main>

        <aside>
          <article className="startup-side-panel">
            <div className="startup-side-panel__heading">
              <span>Executive brief</span>
              <h3>What needs attention</h3>
            </div>
            <div className="startup-next-actions">
              {plan.nextActions.slice(0, 6).map((task, index) => (
                <button type="button" key={task.id} onClick={() => {
                  const phase = plan.phases.find(item => item.tasks.some(candidate => candidate.id === task.id))
                  if (phase) setSelectedPhaseId(phase.id)
                }}>
                  <b>{index + 1}</b>
                  <span><strong>{task.title}</strong><small>{task.owner} · {formatDate(task.dueDate)}</small></span>
                  <em>{task.priority}</em>
                </button>
              ))}
            </div>
          </article>

          <article className="startup-side-panel">
            <div className="startup-side-panel__heading">
              <span>Readiness by category</span>
              <h3>Operational coverage</h3>
            </div>
            <div className="startup-category-list">
              {categories.map(item => (
                <div key={item.category}>
                  <span><b>{item.category}</b><em>{item.score}%</em></span>
                  <div><i style={{ width: `${item.score}%` }} /></div>
                </div>
              ))}
            </div>
          </article>

          <article className="startup-side-panel startup-side-panel--summary">
            <div className="startup-side-panel__heading">
              <span>Transition coverage</span>
              <h3>Eight-week plan</h3>
            </div>
            <dl>
              <div><dt>Total tasks</dt><dd>{plan.metrics.totalTasks}</dd></div>
              <div><dt>Completed</dt><dd>{plan.metrics.completedTasks}</dd></div>
              <div><dt>Evidence missing</dt><dd>{plan.metrics.evidenceMissing}</dd></div>
              <div><dt>Current phase</dt><dd>{executive.currentPhase}</dd></div>
            </dl>
          </article>
        </aside>
      </div>
    </section>
  )
}
