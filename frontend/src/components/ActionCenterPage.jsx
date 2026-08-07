import { useEffect, useMemo, useState } from 'react'
import { buildActionSignals, filterActionSignals, mergeActionState } from '../lib/actionCenterEngine'
import './ActionCenterPage.css'

const STORAGE_KEY = 'santera-action-center-state'

function loadLocalState() {
  try { return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]') } catch { return [] }
}

function loadLocalSanitation() {
  try { return JSON.parse(window.localStorage.getItem('santera-sanitation-records') || '{}') } catch { return {} }
}

function saveLocalState(value) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
}

async function fetchJSON(url, options) {
  const response = await fetch(url, options)
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `Request failed: ${response.status}`)
  return data
}

function formatDate(value) {
  const text = String(value || '')
  const compact = text.match(/^(20\d{2})(\d{2})(\d{2})$/)
  const date = new Date(compact ? `${compact[1]}-${compact[2]}-${compact[3]}T12:00:00` : value || 0)
  return Number.isNaN(date.getTime()) ? 'Date pending' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function sourceLabel(signal) {
  if (signal.sourceType === 'sanitation') return `Sanitation · ${String(signal.signalType || '').toUpperCase()}`
  if (signal.sourceType === 'construction') return 'Expansion intelligence'
  return `${signal.source || 'FDA / USDA'} recall`
}

export default function ActionCenterPage({ recalls = [], projects = [], onNavigate, onSelectFacility }) {
  const generated = useMemo(() => buildActionSignals({ recalls, projects, sanitationRecords: loadLocalSanitation() }), [projects, recalls])
  const [signals, setSignals] = useState(() => mergeActionState(generated, loadLocalState()))
  const [source, setSource] = useState('all')
  const [status, setStatus] = useState('active')
  const [query, setQuery] = useState('')
  const [dataMode, setDataMode] = useState('Browser local fallback')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let mounted = true
    async function load() {
      try {
        const data = await fetchJSON('/api/action-center')
        if (!mounted) return
        const serverSignals = Array.isArray(data.signals) ? data.signals : []
        const base = serverSignals.length ? serverSignals : generated
        setSignals(mergeActionState(base, loadLocalState()))
        setDataMode(data.mode === 'shared' ? 'Shared D1 action workspace' : 'Browser local fallback')
        setError('')
      } catch (loadError) {
        if (!mounted) return
        setSignals(mergeActionState(generated, loadLocalState()))
        setDataMode('Browser local fallback')
        setError(loadError.message)
      }
    }
    load()
    return () => { mounted = false }
  }, [generated])

  const visible = useMemo(() => filterActionSignals(signals, { source, status, query }), [query, signals, source, status])
  const active = signals.filter(signal => !/completed|verified|dismissed|converted/i.test(signal.status))
  const metrics = {
    active: active.length,
    critical: active.filter(signal => signal.priority === 'Critical').length,
    assigned: active.filter(signal => signal.assignedTo).length,
    sanitation: active.filter(signal => signal.sourceType === 'sanitation').length,
    sales: active.filter(signal => ['recall', 'construction'].includes(signal.sourceType)).length,
  }

  function updateLocal(signal, patch) {
    const updated = { ...signal, ...patch, updatedAt: new Date().toISOString() }
    setSignals(current => current.map(item => item.id === signal.id ? updated : item))
    const nextSaved = [updated, ...loadLocalState().filter(item => (item.signalId || item.id) !== signal.id)]
      .map(item => ({ ...item, signalId: item.signalId || item.id }))
      .slice(0, 500)
    saveLocalState(nextSaved)
    return updated
  }

  async function createAction(signal, actionType) {
    setBusyId(`${signal.id}:${actionType}`)
    setNotice('')
    const labels = { create_crm: 'Converted', assign_task: 'Assigned', open_sanitation: 'Assigned', schedule_visit: 'Scheduled' }
    const optimistic = updateLocal(signal, { status: labels[actionType], assignedTo: 'Travis Blevins' })
    try {
      const result = await fetchJSON('/api/action-center', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'create_action', actionType, signal: optimistic, assignedTo: 'Travis Blevins' }),
      })
      updateLocal(optimistic, { status: result.status || labels[actionType], persistedId: result.signalId, assignmentId: result.assignmentId })
      setDataMode('Shared D1 action workspace')
      setError('')
      setNotice(`${signal.title} was ${String(result.status || labels[actionType]).toLowerCase()} and linked to the audit trail.`)
    } catch (actionError) {
      setDataMode('Browser local fallback')
      setError(`${actionError.message}. The action remains saved in this browser.`)
      setNotice('Saved locally. It will remain available while D1 is unavailable.')
    } finally {
      setBusyId('')
    }
  }

  async function resolve(signal, outcomeType) {
    setBusyId(`${signal.id}:${outcomeType}`)
    setNotice('')
    const optimistic = updateLocal(signal, { status: outcomeType, outcome: `${outcomeType} by Travis Blevins` })
    try {
      await fetchJSON('/api/action-center', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'resolve_action', signal: optimistic, outcomeType, assignmentId: signal.assignmentId, verifiedBy: 'Travis Blevins' }),
      })
      setDataMode('Shared D1 action workspace')
      setError('')
      setNotice(`${signal.title} is now ${outcomeType.toLowerCase()}.`)
    } catch (resolveError) {
      setDataMode('Browser local fallback')
      setError(`${resolveError.message}. The outcome remains saved in this browser.`)
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="action-center">
      <section className="action-hero">
        <div>
          <p className="action-eyebrow">BUILD 19 · SIGNAL-TO-ACTION</p>
          <h2>Turn every risk and opportunity into verified work.</h2>
          <p>Santera ranks FDA and USDA recalls, construction intelligence, and sanitation exceptions—then connects each signal to an owner, downstream record, outcome, and audit trail.</p>
        </div>
        <div className="action-loop" aria-label="Signal workflow">
          {['Detect', 'Score', 'Assign', 'Act', 'Verify'].map((step, index) => <span key={step}><b>{index + 1}</b>{step}</span>)}
        </div>
      </section>

      <section className={`action-data-strip ${error ? 'is-warning' : 'is-live'}`}>
        <strong>{dataMode}</strong>
        <span>{error || 'Ranked signals, assignments, linked records, and outcomes persist through the Santera API.'}</span>
      </section>
      {notice && <div className="action-notice">{notice}</div>}

      <section className="action-metrics">
        <article><span>Active signals</span><strong>{metrics.active}</strong><small>Awaiting closure</small></article>
        <article><span>Critical</span><strong>{metrics.critical}</strong><small>Immediate review</small></article>
        <article><span>Assigned</span><strong>{metrics.assigned}</strong><small>Owner accountable</small></article>
        <article><span>Sanitation</span><strong>{metrics.sanitation}</strong><small>Corrective workflows</small></article>
        <article><span>Growth</span><strong>{metrics.sales}</strong><small>Recall + expansion</small></article>
      </section>

      <section className="action-toolbar">
        <div className="action-source-tabs">
          {[['all', 'All signals'], ['recall', 'Recalls'], ['construction', 'Construction'], ['sanitation', 'Sanitation']].map(([id, label]) => (
            <button type="button" key={id} className={source === id ? 'is-active' : ''} onClick={() => setSource(id)}>{label}</button>
          ))}
        </div>
        <div className="action-filters">
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search signals, facilities, states…" />
          <select value={status} onChange={event => setStatus(event.target.value)}>
            <option value="active">Active work</option><option value="all">All statuses</option><option value="assigned">Assigned</option><option value="scheduled">Scheduled</option><option value="completed">Completed</option><option value="verified">Verified</option><option value="dismissed">Dismissed</option><option value="converted">Converted</option>
          </select>
        </div>
      </section>

      <section className="action-signal-list">
        {visible.map(signal => (
          <article className={`action-signal action-signal--${signal.priority.toLowerCase()}`} key={signal.id}>
            <div className="action-score"><strong>{signal.score}</strong><span>{signal.priority}</span></div>
            <div className="action-signal__body">
              <div className="action-signal__meta"><span>{sourceLabel(signal)}</span><time>{formatDate(signal.date)}</time><em>{signal.status}</em></div>
              <h3>{signal.title}</h3>
              <p>{signal.summary || 'Review the linked source and determine the verified next action.'}</p>
              <div className="action-recommendation"><strong>Recommended next move</strong><span>{signal.recommendation}</span></div>
              <div className="action-context">
                {signal.facility && <button type="button" onClick={() => signal.facilityId ? onSelectFacility?.({ id: signal.facilityId, name: signal.facility }) : null}>{signal.facility}</button>}
                {(signal.city || signal.state) && <span>{[signal.city, signal.state].filter(Boolean).join(', ')}</span>}
                {signal.assignedTo && <span>Owner: {signal.assignedTo}</span>}
                {signal.sourceUrl && <a href={signal.sourceUrl} target="_blank" rel="noreferrer">Open source ↗</a>}
              </div>
              <div className="action-buttons">
                {signal.sourceType !== 'sanitation' && <button type="button" disabled={!!busyId} onClick={() => createAction(signal, 'create_crm')}>Create CRM</button>}
                <button type="button" disabled={!!busyId} onClick={() => createAction(signal, 'assign_task')}>Assign task</button>
                <button type="button" disabled={!!busyId} onClick={() => createAction(signal, 'open_sanitation')}>Open corrective action</button>
                <button type="button" disabled={!!busyId} onClick={() => createAction(signal, 'schedule_visit')}>Schedule visit</button>
                <button className="is-secondary" type="button" disabled={!!busyId} onClick={() => resolve(signal, 'Dismissed')}>Dismiss</button>
                <button className="is-verify" type="button" disabled={!!busyId} onClick={() => resolve(signal, 'Verified')}>Verify</button>
              </div>
            </div>
          </article>
        ))}
        {!visible.length && <div className="action-empty"><strong>No matching signals.</strong><span>Change the source or status filter, or sync the latest intelligence.</span></div>}
      </section>

      <section className="action-footer-panel">
        <div><p className="action-eyebrow">CLOSED-LOOP CONTROLS</p><h3>Every click creates traceable operating evidence.</h3></div>
        <div><span>CRM opportunities</span><span>Facility tasks</span><span>Corrective actions</span><span>Calendar visits</span><span>Verified outcomes</span></div>
        <button type="button" onClick={() => onNavigate?.('automation')}>Open Sanitation OS</button>
      </section>
    </div>
  )
}
