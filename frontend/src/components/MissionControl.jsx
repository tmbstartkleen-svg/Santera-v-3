import { useMemo } from 'react'
import './MissionControl.css'
import { rankFacilityOpportunities } from '../lib/opportunityEngine'

function parseDate(value) {
  const date = new Date(value || '')
  return Number.isNaN(date.getTime()) ? null : date
}

function withinDays(value, days) {
  const date = parseDate(value)
  if (!date) return false
  return Date.now() - date.getTime() <= days * 86400000
}

export default function MissionControl({
  recalls = [],
  projects = [],
  facilities = [],
  onNavigate,
  onSelectFacility,
}) {
  const rankedFacilities = useMemo(() => {
    return rankFacilityOpportunities({ facilities, recalls, projects }).slice(0, 10)
  }, [facilities, projects, recalls])

  const metrics = useMemo(() => ({
    criticalToday: recalls.filter(item => item.priority === 'Critical' && withinDays(item.date, 1)).length,
    newProjects: projects.filter(item => withinDays(item.date, 7)).length,
    criticalFacilities: rankedFacilities.filter(item => item.opportunity.score >= 85).length,
    highValueFacilities: rankedFacilities.filter(item => item.opportunity.score >= 70).length,
    newFacilities: facilities.filter(item => withinDays(item.created_at || item.updated_at, 7)).length,
  }), [facilities, projects, rankedFacilities, recalls])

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
    if (metrics.criticalFacilities) items.push({ level: 'critical', text: `${metrics.criticalFacilities} facility opportunit${metrics.criticalFacilities === 1 ? 'y is' : 'ies are'} scoring 85 or higher` })
    if (metrics.newProjects) items.push({ level: 'warning', text: `${metrics.newProjects} new construction project${metrics.newProjects === 1 ? '' : 's'} this week` })
    if (metrics.highValueFacilities) items.push({ level: 'positive', text: `${metrics.highValueFacilities} high-value facilities require review` })
    if (!items.length) items.push({ level: 'neutral', text: 'No urgent intelligence alerts at this time' })
    return items
  }, [metrics])

  const firstOpportunity = rankedFacilities[0]

  function openFacility(item) {
    if (!item?.facility) return
    onSelectFacility?.(item.facility)
  }

  return (
    <section className="mission-control">
      <header className="mission-control__hero">
        <div>
          <p className="mission-control__eyebrow">SANTERA MISSION CONTROL</p>
          <h2>Executive intelligence for where to focus next.</h2>
          <p>Facility-level opportunity scoring now combines recall pressure, construction activity, workforce size, contact coverage, relationship status, and follow-up timing.</p>
        </div>
        <button type="button" onClick={() => onNavigate?.('map')}>Open GIS Intelligence</button>
      </header>

      <div className="mission-control__metrics">
        <article><span>Critical recalls today</span><strong>{metrics.criticalToday}</strong><small>Immediate review</small></article>
        <article><span>Critical opportunities</span><strong>{metrics.criticalFacilities}</strong><small>Facility score 85+</small></article>
        <article><span>High-value facilities</span><strong>{metrics.highValueFacilities}</strong><small>Facility score 70+</small></article>
        <article><span>New projects this week</span><strong>{metrics.newProjects}</strong><small>Construction pipeline</small></article>
      </div>

      <div className="mission-control__grid">
        <article className="mission-panel mission-panel--priority">
          <div className="mission-panel__heading">
            <div><span>Opportunity engine</span><h3>Top facility opportunities</h3></div>
            <button type="button" onClick={() => onNavigate?.('facilities')}>View facilities</button>
          </div>
          <div className="mission-ranking">
            {rankedFacilities.length ? rankedFacilities.slice(0, 8).map((item, index) => (
              <button type="button" key={item.facility.id ?? `${item.facility.name}-${index}`} onClick={() => openFacility(item)}>
                <b>{index + 1}</b>
                <span>
                  <strong>{item.facility.name || item.facility.facility_name || 'Unnamed facility'}</strong>
                  <small>{item.opportunity.factors[0]?.label || 'Facility qualification'} · {item.opportunity.recommendedAction}</small>
                </span>
                <em>{item.opportunity.score}</em>
              </button>
            )) : (
              <div className="mission-empty">Add or sync facility records to activate facility opportunity rankings.</div>
            )}
          </div>
        </article>

        <article className="mission-panel">
          <div className="mission-panel__heading"><div><span>Executive alerts</span><h3>What changed</h3></div></div>
          <div className="mission-alerts">
            {alerts.map((alert, index) => <div key={`${alert.level}-${index}`} className={`is-${alert.level}`}><i />{alert.text}</div>)}
          </div>
          <div className="mission-recommendation">
            <span>Recommended action</span>
            <strong>{firstOpportunity?.opportunity.recommendedAction || 'Review the strongest intelligence signals, then qualify the most relevant facilities.'}</strong>
            <button type="button" onClick={() => firstOpportunity ? openFacility(firstOpportunity) : onNavigate?.('facilities')}>
              {firstOpportunity ? 'Open Top Facility' : 'Open Facilities'}
            </button>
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
