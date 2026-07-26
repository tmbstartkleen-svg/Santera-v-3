import { useMemo } from 'react'
import './MissionControl.css'

const PRIORITY_WEIGHT = { Critical: 4, High: 3, Medium: 2, Low: 1 }

function parseDate(value) {
  const date = new Date(value || '')
  return Number.isNaN(date.getTime()) ? null : date
}

function withinDays(value, days) {
  const date = parseDate(value)
  if (!date) return false
  return Date.now() - date.getTime() <= days * 86400000
}

function signalScore(item) {
  return Math.min(100, Number(item.score || 50) + (PRIORITY_WEIGHT[item.priority] || 0) * 8)
}

export default function MissionControl({
  recalls = [],
  projects = [],
  facilities = [],
  onNavigate,
}) {
  const metrics = useMemo(() => ({
    criticalToday: recalls.filter(item => item.priority === 'Critical' && withinDays(item.date, 1)).length,
    newProjects: projects.filter(item => withinDays(item.date, 7)).length,
    highValue: [...recalls, ...projects].filter(item => signalScore(item) >= 80).length,
    newFacilities: facilities.filter(item => withinDays(item.created_at || item.updated_at, 7)).length,
  }), [facilities, projects, recalls])

  const rankedSignals = useMemo(() => [
    ...recalls.map(item => ({
      ...item,
      type: 'recall',
      title: item.firm || item.company || 'Recall facility',
      detail: `${item.source || 'Recall'} · ${item.priority || 'Medium'}`,
    })),
    ...projects.map(item => ({
      ...item,
      type: 'project',
      title: item.title || 'Construction project',
      detail: item.stage || 'Construction intelligence',
    })),
  ].sort((a, b) => signalScore(b) - signalScore(a)).slice(0, 8), [projects, recalls])

  const territoryHealth = useMemo(() => {
    const states = new Map()
    facilities.forEach(facility => {
      const state = facility.state || 'Unknown'
      const current = states.get(state) || { state, facilities: 0, employees: 0 }
      current.facilities += 1
      current.employees += Number(facility.employee_count || 0)
      states.set(state, current)
    })
    return [...states.values()].sort((a, b) => b.facilities - a.facilities).slice(0, 6)
  }, [facilities])

  const alerts = useMemo(() => {
    const items = []
    if (metrics.criticalToday) items.push({ level: 'critical', text: `${metrics.criticalToday} critical recall signal${metrics.criticalToday === 1 ? '' : 's'} today` })
    if (metrics.newProjects) items.push({ level: 'warning', text: `${metrics.newProjects} new construction project${metrics.newProjects === 1 ? '' : 's'} this week` })
    if (metrics.highValue) items.push({ level: 'positive', text: `${metrics.highValue} high-value opportunities require review` })
    if (!items.length) items.push({ level: 'neutral', text: 'No urgent intelligence alerts at this time' })
    return items
  }, [metrics])

  return (
    <section className="mission-control">
      <header className="mission-control__hero">
        <div>
          <p className="mission-control__eyebrow">SANTERA MISSION CONTROL</p>
          <h2>Executive intelligence for where to focus next.</h2>
          <p>Live recall pressure, construction activity, plant coverage, and prioritized opportunity signals in one decision workspace.</p>
        </div>
        <button type="button" onClick={() => onNavigate?.('map')}>Open GIS Intelligence</button>
      </header>

      <div className="mission-control__metrics">
        <article><span>Critical recalls today</span><strong>{metrics.criticalToday}</strong><small>Immediate review</small></article>
        <article><span>New projects this week</span><strong>{metrics.newProjects}</strong><small>Construction pipeline</small></article>
        <article><span>High-value signals</span><strong>{metrics.highValue}</strong><small>Score 80+</small></article>
        <article><span>New facility records</span><strong>{metrics.newFacilities}</strong><small>Added this week</small></article>
      </div>

      <div className="mission-control__grid">
        <article className="mission-panel mission-panel--priority">
          <div className="mission-panel__heading">
            <div><span>AI priority engine</span><h3>Top national opportunities</h3></div>
            <button type="button" onClick={() => onNavigate?.('recalls')}>View intelligence</button>
          </div>
          <div className="mission-ranking">
            {rankedSignals.map((item, index) => (
              <button type="button" key={`${item.type}-${item.id}-${index}`} onClick={() => onNavigate?.(item.type === 'project' ? 'construction' : 'recalls')}>
                <b>{index + 1}</b>
                <span><strong>{item.title}</strong><small>{item.detail}</small></span>
                <em>{signalScore(item)}</em>
              </button>
            ))}
          </div>
        </article>

        <article className="mission-panel">
          <div className="mission-panel__heading"><div><span>Executive alerts</span><h3>What changed</h3></div></div>
          <div className="mission-alerts">
            {alerts.map((alert, index) => <div key={`${alert.level}-${index}`} className={`is-${alert.level}`}><i />{alert.text}</div>)}
          </div>
          <div className="mission-recommendation">
            <span>Recommended action</span>
            <strong>Review the top five signals, then build a route around the strongest nearby facilities.</strong>
            <button type="button" onClick={() => onNavigate?.('route')}>Open Route Center</button>
          </div>
        </article>

        <article className="mission-panel">
          <div className="mission-panel__heading"><div><span>Territory health</span><h3>Largest facility concentrations</h3></div><button type="button" onClick={() => onNavigate?.('map')}>Open map</button></div>
          <div className="mission-territories">
            {territoryHealth.map(item => (
              <button type="button" key={item.state} onClick={() => onNavigate?.('map')}>
                <span><strong>{item.state}</strong><small>{item.employees.toLocaleString()} employees</small></span>
                <b>{item.facilities}</b>
              </button>
            ))}
          </div>
        </article>

        <article className="mission-panel mission-panel--coverage">
          <div className="mission-panel__heading"><div><span>National coverage</span><h3>Current intelligence footprint</h3></div></div>
          <div className="mission-coverage">
            <div><span>Facilities</span><strong>{facilities.length.toLocaleString()}</strong></div>
            <div><span>Recall records</span><strong>{recalls.length.toLocaleString()}</strong></div>
            <div><span>Construction leads</span><strong>{projects.length.toLocaleString()}</strong></div>
          </div>
          <div className="mission-coverage__bar"><span style={{ width: `${Math.min(100, Math.max(8, facilities.length / 20))}%` }} /></div>
          <small>Coverage expands automatically as new facilities and intelligence records are added.</small>
        </article>
      </div>
    </section>
  )
}
