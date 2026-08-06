import { useMemo, useState } from 'react'
import './ExpansionIntelligencePage.css'

const STAGES = ['All', 'Announced / Planned', 'Under Construction', 'Opening / Operational', 'Expansion', 'Project Intelligence']

function formatMoney(value) {
  if (!Number.isFinite(value) || value <= 0) return 'Not disclosed'
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value)
}

function inferCategory(project) {
  const text = `${project.title} ${project.description}`.toLowerCase()
  const categories = [
    ['Poultry', ['poultry', 'chicken', 'turkey']],
    ['Meat', ['beef', 'pork', 'meat', 'protein']],
    ['Dairy', ['dairy', 'milk', 'cheese', 'creamery']],
    ['Bakery', ['bakery', 'bread', 'baked']],
    ['Beverage', ['beverage', 'bottling', 'brew', 'drink']],
    ['Produce', ['produce', 'vegetable', 'fruit']],
    ['Pet Food', ['pet food', 'animal nutrition']],
    ['Frozen / Prepared', ['frozen', 'prepared', 'ready-to-eat', 'rte']],
  ]
  return categories.find(([, terms]) => terms.some(term => text.includes(term)))?.[0] || 'Food Manufacturing'
}

function inferInvestment(project) {
  const text = `${project.title} ${project.description}`
  const match = text.match(/\$\s?([\d,.]+)\s?(billion|million|b|m)?/i)
  if (!match) return 0
  const base = Number(match[1].replace(/,/g, ''))
  const unit = (match[2] || '').toLowerCase()
  if (unit === 'billion' || unit === 'b') return base * 1_000_000_000
  if (unit === 'million' || unit === 'm') return base * 1_000_000
  return base
}

function getProjectModel(project) {
  const investment = project.investment || inferInvestment(project)
  const category = project.category || inferCategory(project)
  const score = Number(project.score || 50)
  return {
    ...project,
    investment,
    category,
    state: project.state || project.location_state || 'Unknown',
    company: project.company || project.title?.split(/[-–—:|]/)[0]?.trim() || 'Company pending',
    estimatedValue: Math.max(150000, Math.round((investment ? investment * 0.004 : score * 12000) / 1000) * 1000),
    urgency: score >= 80 ? 'Immediate' : score >= 65 ? '30–60 days' : 'Monitor',
  }
}

function hasSourceUrl(project) {
  const url = String(project?.url || '').trim()
  return url && url !== '#'
}

export default function ExpansionIntelligencePage({ projects = [], search = '', onAddToRoute, onCreateOpportunity }) {
  const [stage, setStage] = useState('All')
  const [category, setCategory] = useState('All')
  const [sort, setSort] = useState('score')
  const [selected, setSelected] = useState(null)

  const modeled = useMemo(() => projects.map(getProjectModel), [projects])
  const categories = useMemo(() => ['All', ...new Set(modeled.map(item => item.category))], [modeled])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return modeled
      .filter(item => stage === 'All' || item.stage === stage)
      .filter(item => category === 'All' || item.category === category)
      .filter(item => !query || JSON.stringify(item).toLowerCase().includes(query))
      .sort((a, b) => {
        if (sort === 'investment') return b.investment - a.investment
        if (sort === 'newest') return String(b.date || '').localeCompare(String(a.date || ''))
        return b.score - a.score
      })
  }, [modeled, stage, category, sort, search])

  const metrics = useMemo(() => ({
    total: modeled.length,
    investment: modeled.reduce((sum, item) => sum + item.investment, 0),
    highPriority: modeled.filter(item => item.score >= 75).length,
    preOpening: modeled.filter(item => /planned|construction|opening|startup|groundbreaking/i.test(`${item.stage} ${item.title} ${item.description}`)).length,
    pipeline: modeled.reduce((sum, item) => sum + item.estimatedValue, 0),
  }), [modeled])
  const stateCount = useMemo(() => (
    new Set(modeled.map(item => item.state).filter(item => item && item !== 'Unknown')).size
  ), [modeled])

  return (
    <section className="expansion-page">
      <div className="expansion-hero">
        <div>
          <p>NEW CONSTRUCTION + EXPANSION SALES INTELLIGENCE</p>
          <h2>Find new plants, expansions, openings, and startup opportunities before competitors do.</h2>
          <span>Nationwide public-source intelligence ranked for sanitation revenue potential, urgency, territory fit, and pre-opening outreach timing.</span>
        </div>
        <div className="expansion-hero__score"><strong>{filtered[0]?.score || '--'}</strong><span>Top opportunity</span></div>
      </div>

      <div className="expansion-metrics">
        <article><span>Active projects</span><strong>{metrics.total.toLocaleString()}</strong><small>Nationwide food-processing signals</small></article>
        <article><span>Disclosed investment</span><strong>{formatMoney(metrics.investment)}</strong><small>Capital represented in current records</small></article>
        <article><span>High-priority projects</span><strong>{metrics.highPriority}</strong><small>Score of 75 or higher</small></article>
        <article><span>Estimated sanitation pipeline</span><strong>{formatMoney(metrics.pipeline)}</strong><small>Directional annual contract potential</small></article>
      </div>

      <div className="expansion-sales-strip" aria-label="Construction sales priorities">
        <button type="button" onClick={() => { setStage('All'); setCategory('All'); setSort('score') }}>
          <span>Best sales targets</span>
          <strong>{metrics.highPriority.toLocaleString()}</strong>
          <small>High-score projects ranked by sanitation revenue potential.</small>
        </button>
        <button type="button" onClick={() => { setStage('All'); setCategory('All'); setSort('newest') }}>
          <span>Pre-opening windows</span>
          <strong>{metrics.preOpening.toLocaleString()}</strong>
          <small>Signals that may need sanitation partner selection before launch.</small>
        </button>
        <button type="button" onClick={() => { setStage('All'); setCategory('All'); setSort('investment') }}>
          <span>Territory coverage</span>
          <strong>{stateCount.toLocaleString()}</strong>
          <small>States represented by the currently loaded construction data.</small>
        </button>
      </div>

      <div className="expansion-toolbar">
        <select value={stage} onChange={event => setStage(event.target.value)}>{STAGES.map(item => <option key={item}>{item}</option>)}</select>
        <select value={category} onChange={event => setCategory(event.target.value)}>{categories.map(item => <option key={item}>{item}</option>)}</select>
        <select value={sort} onChange={event => setSort(event.target.value)}><option value="score">Highest opportunity score</option><option value="investment">Largest investment</option><option value="newest">Newest signals</option></select>
        <span>{filtered.length} matching projects</span>
      </div>

      <div className="expansion-layout">
        <div className="expansion-list">
          {filtered.map(project => (
            <article className="expansion-card" key={project.id}>
              <div className="expansion-card__top">
                <div><span className="expansion-stage">{project.stage}</span><span className="expansion-category">{project.category}</span></div>
                <strong className={`expansion-score ${project.score >= 75 ? 'is-high' : ''}`}>{project.score}</strong>
              </div>
              <h3>{project.title}</h3>
              <p>{project.description || 'Project details are being enriched from public sources.'}</p>
              <div className="expansion-facts">
                <span><small>Investment</small><strong>{formatMoney(project.investment)}</strong></span>
                <span><small>Potential value</small><strong>{formatMoney(project.estimatedValue)}</strong></span>
                <span><small>Recommended action</small><strong>{project.urgency}</strong></span>
              </div>
              <div className="expansion-card__actions">
                <button type="button" onClick={() => setSelected(project)}>Open intelligence</button>
                {hasSourceUrl(project) ? (
                  <a href={project.url} target="_blank" rel="noreferrer">Public source</a>
                ) : (
                  <button type="button" disabled>Source pending</button>
                )}
              </div>
            </article>
          ))}
          {!filtered.length && <div className="expansion-empty">No expansion projects match the current filters.</div>}
        </div>

        <aside className="expansion-ranking">
          <p>TOP OPPORTUNITIES</p>
          {filtered.slice(0, 6).map((project, index) => (
            <button type="button" key={project.id} onClick={() => setSelected(project)}>
              <em>{index + 1}</em><span><strong>{project.company}</strong><small>{project.stage} · {project.category}</small></span><b>{project.score}</b>
            </button>
          ))}
        </aside>
      </div>

      {selected && (
        <div className="expansion-drawer-backdrop" onMouseDown={() => setSelected(null)}>
          <aside className="expansion-drawer" onMouseDown={event => event.stopPropagation()}>
            <button className="expansion-close" type="button" onClick={() => setSelected(null)}>×</button>
            <p>PROJECT INTELLIGENCE</p>
            <h2>{selected.title}</h2>
            <span>{selected.company} · {selected.category}</span>
            <div className="expansion-drawer__metrics">
              <div><small>Opportunity score</small><strong>{selected.score}/100</strong></div>
              <div><small>Investment</small><strong>{formatMoney(selected.investment)}</strong></div>
              <div><small>Estimated contract</small><strong>{formatMoney(selected.estimatedValue)}</strong></div>
              <div><small>Action window</small><strong>{selected.urgency}</strong></div>
            </div>
            <section><h3>Executive briefing</h3><p>{selected.description || 'Public-source construction or expansion signal identified. Complete company, contact, construction, and facility research before outreach.'}</p></section>
            <section><h3>Recommended next sales actions</h3><ol><li>Validate project location, startup date, and processing scope.</li><li>Identify operations, FSQA, engineering, and procurement contacts.</li><li>Create the CRM opportunity and assign territory ownership.</li><li>Schedule an onsite discovery visit before commissioning or first production.</li></ol></section>
            <div className="expansion-drawer__actions">
              <button type="button" onClick={() => onCreateOpportunity?.(selected)}>Create CRM opportunity</button>
              {onAddToRoute && <button type="button" onClick={() => onAddToRoute(selected)}>Add to route</button>}
              {hasSourceUrl(selected) ? (
                <a href={selected.url} target="_blank" rel="noreferrer">Open public source</a>
              ) : (
                <button type="button" disabled>Source pending</button>
              )}
            </div>
          </aside>
        </div>
      )}
    </section>
  )
}
