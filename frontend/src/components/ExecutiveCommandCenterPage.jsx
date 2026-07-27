import { useMemo } from 'react'
import './ExecutiveCommandCenterPage.css'

const PRIORITY_SCORE = { Critical: 100, High: 82, Medium: 60, Low: 35 }

function loadStored(key, fallback) {
  try {
    const value = window.localStorage.getItem(key)
    return value ? JSON.parse(value) : fallback
  } catch {
    return fallback
  }
}

function money(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Number(value || 0))
}

function formatDate(value) {
  if (!value) return 'Date pending'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date pending'
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export default function ExecutiveCommandCenterPage({ recalls = [], projects = [], facilities = [], onNavigate, onOpenFacility }) {
  const opportunities = loadStored('santera-crm-opportunities', [])
  const relationships = loadStored('santera-relationship-contacts', [])

  const metrics = useMemo(() => {
    const pipeline = opportunities.reduce((sum, item) => sum + Number(item.annualValue || 0), 0)
    const weighted = opportunities.reduce((sum, item) => sum + Number(item.annualValue || 0) * (Number(item.probability || 0) / 100), 0)
    const dueFollowUps = relationships.filter(item => item.nextFollowUp && new Date(item.nextFollowUp) <= new Date()).length
    const strongRelationships = relationships.filter(item => Number(item.strength || 0) >= 75).length
    const highPriorityRecalls = recalls.filter(item => ['Critical', 'High'].includes(item.priority)).length
    const highPriorityProjects = projects.filter(item => ['Critical', 'High'].includes(item.priority)).length
    return { pipeline, weighted, dueFollowUps, strongRelationships, highPriorityRecalls, highPriorityProjects }
  }, [opportunities, relationships, recalls, projects])

  const rankedFacilities = useMemo(() => {
    const facilityMap = new Map()

    facilities.forEach(facility => {
      const name = facility.name || facility.facility_name || facility.company || 'Unnamed facility'
      facilityMap.set(name.toLowerCase(), {
        facility,
        name,
        location: [facility.city, facility.state].filter(Boolean).join(', ') || 'Location pending',
        score: Number(facility.score || 35),
        signals: [],
      })
    })

    recalls.forEach(recall => {
      const key = String(recall.firm || '').toLowerCase()
      const record = facilityMap.get(key)
      if (record) {
        record.score += PRIORITY_SCORE[recall.priority] || 40
        record.signals.push(`${recall.priority || 'Medium'} recall`)
      }
    })

    projects.forEach(project => {
      const text = `${project.title || ''} ${project.description || ''}`.toLowerCase()
      facilityMap.forEach((record, key) => {
        if (key.length > 4 && text.includes(key)) {
          record.score += PRIORITY_SCORE[project.priority] || 45
          record.signals.push('Expansion activity')
        }
      })
    })

    opportunities.forEach(opportunity => {
      const record = facilityMap.get(String(opportunity.facility || '').toLowerCase())
      if (record) {
        record.score += Number(opportunity.probability || 0)
        record.signals.push(`${opportunity.stage} opportunity`)
      }
    })

    return [...facilityMap.values()]
      .map(record => ({ ...record, score: Math.min(100, Math.round(record.score / Math.max(1, record.signals.length || 1))) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
  }, [facilities, recalls, projects, opportunities])

  const recommendations = useMemo(() => {
    const items = []
    if (metrics.dueFollowUps) items.push({ level: 'urgent', title: `${metrics.dueFollowUps} executive follow-up${metrics.dueFollowUps === 1 ? '' : 's'} due`, action: 'Open CRM', view: 'crm' })
    if (metrics.highPriorityRecalls) items.push({ level: 'critical', title: `Review ${metrics.highPriorityRecalls} high-priority recall signal${metrics.highPriorityRecalls === 1 ? '' : 's'}`, action: 'Review recalls', view: 'recalls' })
    if (metrics.highPriorityProjects) items.push({ level: 'growth', title: `${metrics.highPriorityProjects} expansion opportunities need qualification`, action: 'Open expansion intelligence', view: 'construction' })
    if (!opportunities.length) items.push({ level: 'growth', title: 'Convert top-ranked facilities into CRM opportunities', action: 'Create opportunities', view: 'crm' })
    if (!items.length) items.push({ level: 'stable', title: 'Portfolio is current. Continue relationship development.', action: 'Open facilities', view: 'facilities' })
    return items.slice(0, 5)
  }, [metrics, opportunities.length])

  return (
    <div className="executive-command-center">
      <section className="ecc-hero">
        <div>
          <p className="ecc-eyebrow">SANTERA EXECUTIVE COMMAND CENTER</p>
          <h2>Good afternoon, Travis.</h2>
          <p>Your national sanitation growth, facility intelligence, relationship health, and revenue forecast are consolidated below.</p>
        </div>
        <div className="ecc-priority-score">
          <strong>{rankedFacilities[0]?.score || '--'}</strong>
          <span>Top opportunity score</span>
        </div>
      </section>

      <section className="ecc-metrics">
        <article><span>Total pipeline</span><strong>{money(metrics.pipeline)}</strong><small>Annual contract potential</small></article>
        <article><span>Weighted forecast</span><strong>{money(metrics.weighted)}</strong><small>Probability-adjusted revenue</small></article>
        <article><span>Priority recalls</span><strong>{metrics.highPriorityRecalls}</strong><small>Critical and high signals</small></article>
        <article><span>Expansion signals</span><strong>{metrics.highPriorityProjects}</strong><small>High-priority projects</small></article>
        <article><span>Strong relationships</span><strong>{metrics.strongRelationships}</strong><small>Relationship score 75+</small></article>
        <article><span>Follow-ups due</span><strong>{metrics.dueFollowUps}</strong><small>Executive actions required</small></article>
      </section>

      <section className="ecc-grid ecc-grid--primary">
        <article className="ecc-panel ecc-briefing">
          <header><div><p className="ecc-eyebrow">AI DAILY BRIEFING</p><h3>What requires attention today</h3></div><span>Live portfolio</span></header>
          <div className="ecc-recommendations">
            {recommendations.map((item, index) => (
              <button key={`${item.title}-${index}`} type="button" className={`ecc-recommendation is-${item.level}`} onClick={() => onNavigate?.(item.view)}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <div><strong>{item.title}</strong><small>{item.action}</small></div>
                <em>→</em>
              </button>
            ))}
          </div>
        </article>

        <article className="ecc-panel ecc-forecast">
          <header><div><p className="ecc-eyebrow">REVENUE FORECAST</p><h3>Pipeline confidence</h3></div></header>
          <div className="ecc-forecast-ring" style={{ '--forecast': metrics.pipeline ? Math.min(100, Math.round(metrics.weighted / metrics.pipeline * 100)) : 0 }}>
            <div><strong>{metrics.pipeline ? Math.round(metrics.weighted / metrics.pipeline * 100) : 0}%</strong><span>weighted confidence</span></div>
          </div>
          <div className="ecc-forecast-values"><span>Unweighted <strong>{money(metrics.pipeline)}</strong></span><span>Forecast <strong>{money(metrics.weighted)}</strong></span></div>
        </article>
      </section>

      <section className="ecc-grid">
        <article className="ecc-panel ecc-ranking">
          <header><div><p className="ecc-eyebrow">EXECUTIVE OPPORTUNITY RANKING</p><h3>Facilities with the strongest combined signals</h3></div><button type="button" onClick={() => onNavigate?.('facilities')}>View all plants</button></header>
          <div className="ecc-ranking-list">
            {rankedFacilities.map((record, index) => (
              <button key={record.facility.id || record.name} type="button" onClick={() => onOpenFacility?.(record.facility)}>
                <span className="ecc-rank">{index + 1}</span>
                <div><strong>{record.name}</strong><small>{record.location}</small><em>{record.signals.slice(0, 2).join(' · ') || 'Facility intelligence record'}</em></div>
                <span className="ecc-score">{record.score}</span>
              </button>
            ))}
            {!rankedFacilities.length && <div className="ecc-empty">Facility intelligence will appear after the database loads.</div>}
          </div>
        </article>

        <article className="ecc-panel ecc-signals">
          <header><div><p className="ecc-eyebrow">LATEST INTELLIGENCE</p><h3>New signals entering the platform</h3></div></header>
          <div className="ecc-signal-list">
            {[...recalls.slice(0, 4).map(item => ({ type: 'Recall', title: item.firm, detail: item.reason || item.product, date: item.date, priority: item.priority })), ...projects.slice(0, 4).map(item => ({ type: 'Expansion', title: item.title, detail: item.description, date: item.date, priority: item.priority }))]
              .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
              .slice(0, 6)
              .map((item, index) => <article key={`${item.type}-${index}`}><span className={`is-${String(item.priority || 'medium').toLowerCase()}`}>{item.type}</span><div><strong>{item.title}</strong><p>{item.detail}</p><small>{formatDate(item.date)} · {item.priority || 'Medium'} priority</small></div></article>)}
          </div>
        </article>
      </section>

      <section className="ecc-quick-actions">
        <button type="button" onClick={() => onNavigate?.('construction')}><strong>Expansion Intelligence</strong><span>Review national growth signals</span></button>
        <button type="button" onClick={() => onNavigate?.('crm')}><strong>CRM Opportunity Engine</strong><span>Manage pipeline and outreach</span></button>
        <button type="button" onClick={() => onNavigate?.('route')}><strong>Route Center</strong><span>Plan the next facility visits</span></button>
        <button type="button" onClick={() => onNavigate?.('recalls')}><strong>Recall Intelligence</strong><span>Review food safety signals</span></button>
      </section>
    </div>
  )
}
