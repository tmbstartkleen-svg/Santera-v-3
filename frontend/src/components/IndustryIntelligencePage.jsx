import { useEffect, useMemo, useState } from 'react'
import './IndustryIntelligencePage.css'

const FALLBACK_SOURCES = [
  ['FDA', 'Recalls, Market Withdrawals, and Safety Alerts', 'Recall intelligence', 'https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts'],
  ['openFDA', 'Food Enforcement API', 'Recall API', 'https://open.fda.gov/apis/food/enforcement/'],
  ['USDA FSIS', 'Recall API', 'Recall API', 'https://www.fsis.usda.gov/science-data/developer-resources/recall-api'],
  ['USDA FSIS', 'Recalls and Public Health Alerts', 'Recall intelligence', 'https://www.fsis.usda.gov/recalls'],
  ['FDA', 'Investigations of Foodborne Illness Outbreaks', 'Outbreak intelligence', 'https://www.fda.gov/food/outbreaks-foodborne-illness/investigations-foodborne-illness-outbreaks'],
  ['CDC', 'Current Foodborne Outbreaks', 'Outbreak intelligence', 'https://www.cdc.gov/foodborne-outbreaks/outbreaks/index.html'],
  ['CDC', 'Foodborne Illness Source Estimates', 'Industry risk overview', 'https://www.cdc.gov/food-safety/php/data-research/foodborne-illness-sources/index.html'],
  ['FDA', 'Food Safety Modernization Act', 'Regulatory framework', 'https://www.fda.gov/food/guidance-regulation-food-and-dietary-supplements/food-safety-modernization-act-fsma'],
  ['FDA', 'Preventive Controls for Human Food', 'Manufacturing controls', 'https://www.fda.gov/food/food-safety-modernization-act-fsma/fsma-final-rule-preventive-controls-human-food'],
  ['FDA', 'FDA Data Dashboard', 'Inspection and compliance', 'https://www.fda.gov/about-fda/performance-data/fda-data-dashboard'],
  ['FDA', 'Inspections to Protect the Food Supply', 'Inspection and compliance', 'https://www.fda.gov/food/compliance-enforcement-food/inspections-protect-food-supply'],
  ['FDA', 'Food Traceability Rule', 'Traceability and supply chain', 'https://www.fda.gov/food/food-safety-modernization-act-fsma/fsma-final-rule-requirements-additional-traceability-records-certain-foods'],
  ['USDA FSIS', 'FSIS Inspected Establishments', 'Facility registry', 'https://www.fsis.usda.gov/inspection/establishments'],
  ['USDA FSIS', 'Sanitation Performance Standards Compliance Guide', 'Sanitation guidance', 'https://www.fsis.usda.gov/inspection/compliance-guidance/sanitation-performance-standards-compliance-guide'],
  ['EPA', 'Antimicrobial Pesticides', 'Sanitation chemistry', 'https://www.epa.gov/pesticide-registration/what-are-antimicrobial-pesticides'],
  ['FoodSafety.gov', 'Recalls and Outbreaks', 'Federal public portal', 'https://www.foodsafety.gov/recalls-and-outbreaks'],
].map(([agency, name, category, url], index) => ({
  id: `fallback-${index}`,
  agency,
  name,
  category,
  url,
  use: 'Official source for food manufacturing, food safety, recall, outbreak, or sanitation intelligence.',
}))

function newestDate(records) {
  const value = records
    .map(item => String(item.date || item.report_date || item.project_date || ''))
    .filter(Boolean)
    .sort()
    .at(-1)

  if (!value) return 'No records loaded'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function agencyTone(agency) {
  const text = String(agency || '').toLowerCase()
  if (text.includes('fda')) return 'fda'
  if (text.includes('usda')) return 'usda'
  if (text.includes('cdc')) return 'cdc'
  if (text.includes('epa')) return 'epa'
  return 'default'
}

export default function IndustryIntelligencePage({
  recalls = [],
  projects = [],
  facilities = [],
  foodNews = [],
  onNavigate,
  onSync,
}) {
  const [sources, setSources] = useState(FALLBACK_SOURCES)
  const [category, setCategory] = useState('All')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false

    async function loadSources() {
      try {
        const response = await fetch('/api/industry')
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Industry sources unavailable.')
        if (!cancelled && Array.isArray(data.sources) && data.sources.length) {
          setSources(data.sources)
          setMessage('')
        }
      } catch (error) {
        if (!cancelled) setMessage(error.message)
      }
    }

    loadSources()
    return () => { cancelled = true }
  }, [])

  const categories = useMemo(
    () => ['All', ...new Set(sources.map(source => source.category).filter(Boolean))],
    [sources]
  )

  const filteredSources = useMemo(
    () => category === 'All'
      ? sources
      : sources.filter(source => source.category === category),
    [category, sources]
  )

  const metrics = useMemo(() => {
    const fda = recalls.filter(item => item.source === 'FDA').length
    const usda = recalls.filter(item => item.source === 'USDA').length
    const highRisk = recalls.filter(item => ['Critical', 'High'].includes(item.priority)).length
    const growth = projects.filter(item => ['Critical', 'High'].includes(item.priority)).length

    return [
      { label: 'Daily food news loaded', value: foodNews.length, detail: `Newest item: ${newestDate(foodNews)}`, view: 'industry' },
      { label: 'Official recalls loaded', value: recalls.length, detail: `${fda} FDA · ${usda} USDA`, view: 'recalls' },
      { label: 'High-risk recall signals', value: highRisk, detail: 'Critical and high-priority records', view: 'recalls' },
      { label: 'Expansion leads loaded', value: projects.length, detail: `${growth} high-priority construction signals`, view: 'construction' },
      { label: 'Facilities in workspace', value: facilities.length, detail: `Newest recall: ${newestDate(recalls)}`, view: 'facilities' },
    ]
  }, [facilities.length, foodNews, projects, recalls])

  const overview = useMemo(() => {
    const categoriesCovered = new Set(sources.map(source => source.category).filter(Boolean))
    const agenciesCovered = new Set(sources.map(source => source.agency).filter(Boolean))
    const sanitationSources = sources.filter(source =>
      /sanitation|clean|antimicrobial|inspection|controls/i.test(`${source.category} ${source.name} ${source.use}`)
    ).length
    const traceabilitySources = sources.filter(source =>
      /traceability|supply|fsma|preventive/i.test(`${source.category} ${source.name} ${source.use}`)
    ).length

    return [
      {
        label: 'Official source coverage',
        value: sources.length,
        detail: `${agenciesCovered.size} agencies / ${categoriesCovered.size} source categories`,
        action: () => setCategory('All'),
      },
      {
        label: 'Sanitation and inspection coverage',
        value: sanitationSources,
        detail: 'FSIS, FDA, and EPA references for sanitation concerns and compliance context',
        action: () => setCategory('Inspection and compliance'),
      },
      {
        label: 'Traceability and FSMA coverage',
        value: traceabilitySources,
        detail: 'Preventive controls, food safety modernization, and supply-chain recordkeeping',
        action: () => setCategory('Traceability and supply chain'),
      },
      {
        label: 'Nearby business signals',
        value: projects.length + recalls.length + facilities.length,
        detail: 'Map-ready recalls, growth leads, and facility records currently loaded',
        action: () => onNavigate?.('map'),
      },
    ]
  }, [facilities.length, onNavigate, projects.length, recalls.length, sources])

  return (
    <section className="industry-page">
      <header className="industry-hero">
        <div>
          <p className="industry-eyebrow">SOURCE-BACKED INDUSTRY INTELLIGENCE</p>
          <h2>Food manufacturing, recall, outbreak, sanitation, and growth sources in one place.</h2>
          <span>Every resource below is an official or source-linked feed used to guide Santera intelligence. No sample records are used here.</span>
        </div>
        <div className="industry-actions">
          <button type="button" onClick={onSync}>Sync live sources</button>
          <button type="button" onClick={() => onNavigate?.('recalls')}>Open recalls</button>
          <button type="button" onClick={() => onNavigate?.('construction')}>Open expansion</button>
        </div>
      </header>

      {message && <div className="industry-message">Using the local official-source registry. API note: {message}</div>}

      <section className="industry-metrics">
        {metrics.map(metric => (
          <button key={metric.label} type="button" onClick={() => onNavigate?.(metric.view)}>
            <span>{metric.label}</span>
            <strong>{metric.value.toLocaleString()}</strong>
            <small>{metric.detail}</small>
          </button>
        ))}
      </section>

      <section className="industry-overview" aria-label="Industry overview">
        {overview.map(item => (
          <button key={item.label} type="button" onClick={item.action}>
            <span>{item.label}</span>
            <strong>{item.value.toLocaleString()}</strong>
            <small>{item.detail}</small>
          </button>
        ))}
      </section>

      <div className="industry-tabs" aria-label="Industry source categories">
        {categories.map(item => (
          <button
            key={item}
            type="button"
            className={category === item ? 'is-active' : ''}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <section className="industry-source-grid">
        {filteredSources.map(source => (
          <article className="industry-source-card" key={source.id || source.url}>
            <div className="industry-source-card__top">
              <span className={`industry-agency is-${agencyTone(source.agency)}`}>{source.agency}</span>
              <span>{source.category}</span>
            </div>
            <h3>{source.name}</h3>
            <p>{source.use}</p>
            {source.api && <code>{source.api}</code>}
            <div className="industry-source-card__actions">
              <a href={source.url} target="_blank" rel="noreferrer">Open source</a>
              {source.api && <a href={source.api} target="_blank" rel="noreferrer">Open API</a>}
            </div>
          </article>
        ))}
      </section>
    </section>
  )
}
