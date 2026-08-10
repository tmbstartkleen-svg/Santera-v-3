import { useEffect, useMemo, useState } from 'react'
import './ExecutiveCommandCenterPage.css'
import {
  shouldUseServerList,
  shouldUseServerRecords,
} from '../lib/operatingData'
import { isImportantProject, isImportantRecall } from '../lib/todayBriefing'

const PRIORITY_SCORE = { Critical: 100, High: 82, Medium: 60, Low: 35 }

const DASHBOARD_MODES = [
  ['daily', 'Daily food news'],
  ['full', 'Full OS'],
  ['sanitation', 'Sanitation'],
  ['sales', 'Sales'],
  ['recalls', 'USDA/FDA'],
]

const FILTERS = [
  ['all', 'All signals'],
  ['recalls', 'Official recalls'],
  ['growth', 'New construction'],
  ['facilities', 'Facilities'],
  ['crm', 'Sales CRM'],
]

const SANITATION_MODULES = [
  {
    id: 'environmental',
    module: 'environmental',
    label: 'Environmental monitoring',
    detail: 'Zone, organism, swab, corrective action, and verification records.',
  },
  {
    id: 'atp',
    module: 'atp',
    label: 'ATP verification',
    detail: 'RLU results, limits, failures, recleans, and release decisions.',
  },
  {
    id: 'apc',
    module: 'apc',
    label: 'APC / micro data',
    detail: 'APC, micro, lab status, specifications, and escalation tracking.',
  },
  {
    id: 'mss',
    module: 'mss',
    label: 'MSS execution',
    detail: 'Master sanitation schedule, frequencies, owners, due dates, and risk.',
  },
  {
    id: 'ssops',
    module: 'ssops',
    label: 'SSOP control',
    detail: 'Controlled sanitation procedures, revisions, approvals, and evidence.',
  },
  {
    id: 'loto',
    module: 'loto',
    label: 'LOTO control',
    detail: 'Equipment lockout records, authorized employees, and verification.',
  },
]

function loadStored(key, fallback) {
  try {
    const value = window.localStorage.getItem(key)
    return value ? JSON.parse(value) : fallback
  } catch {
    return fallback
  }
}

function saveStored(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Browser storage can be unavailable in private or locked-down contexts.
  }
}

function money(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Number(value || 0))
}

function compactNumber(value) {
  return new Intl.NumberFormat('en-US', {
    notation: Number(value || 0) >= 10000 ? 'compact' : 'standard',
    maximumFractionDigits: 1,
  }).format(Number(value || 0))
}

function dateTime(value) {
  const text = String(value || '')
  const match = text.match(/\b(20\d{2})[-/]?(\d{2})[-/]?(\d{2})\b/)

  if (match) {
    return new Date(`${match[1]}-${match[2]}-${match[3]}T12:00:00`).getTime()
  }

  const parsed = new Date(text).getTime()
  return Number.isFinite(parsed) ? parsed : 0
}

function formatDate(value) {
  const time = dateTime(value)
  if (!time) return 'Date pending'

  return new Date(time).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function sortNewest(items) {
  return [...items].sort((a, b) =>
    dateTime(b.date || b.report_date || b.project_date) -
      dateTime(a.date || a.report_date || a.project_date) ||
    (PRIORITY_SCORE[b.priority] || 0) -
      (PRIORITY_SCORE[a.priority] || 0) ||
    Number(b.score || 0) - Number(a.score || 0)
  )
}

function countBy(items, key) {
  return items.reduce((totals, item) => {
    const value = item[key] || 'Unknown'
    totals[value] = (totals[value] || 0) + 1
    return totals
  }, {})
}

function sourceLabel(status, emptyLabel) {
  if (!status) return emptyLabel
  const mode = status.mode && status.mode !== 'unknown' ? status.mode : 'source'
  return `${status.sourceMode || emptyLabel} (${mode})`
}

function latestLoadedLabel(value) {
  if (!value) return 'Not loaded yet'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime())
    ? 'Loaded this session'
    : parsed.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
}

function openExternal(url) {
  if (!url || url === '#') return
  window.open(url, '_blank', 'noopener,noreferrer')
}

async function fetchJSONOptional(url) {
  const response = await fetch(url)
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `Request failed: ${response.status}`)
  return data
}

export default function ExecutiveCommandCenterPage({
  recalls = [],
  projects = [],
  facilities = [],
  foodNews = [],
  sourceStatus = {},
  onNavigate,
  onOpenFacility,
  onOpenSanitationModule,
  onSync,
}) {
  const [lens, setLens] = useState('all')
  const [dashboardMode, setDashboardMode] = useState(() =>
    loadStored('santera-dashboard-mode', 'daily')
  )
  const [opportunities, setOpportunities] = useState(() =>
    loadStored('santera-crm-opportunities', [])
  )
  const relationships = useMemo(
    () => loadStored('santera-relationship-contacts', []),
    []
  )
  const [sanitationRecords, setSanitationRecords] = useState(() =>
    loadStored('santera-sanitation-records', {})
  )
  const [microsoftOps, setMicrosoftOps] = useState({
    outlookWork: [], checkpoints: [], conflicts: [], deadLetters: [], health: null,
  })

  useEffect(() => {
    saveStored('santera-dashboard-mode', dashboardMode)
  }, [dashboardMode])

  useEffect(() => {
    let mounted = true

    async function loadSharedOperatingData() {
      const [crmResult, sanitationResult, microsoftResult] = await Promise.allSettled([
        fetchJSONOptional('/api/crm'),
        fetchJSONOptional('/api/sanitation'),
        fetchJSONOptional('/api/microsoft-365'),
      ])

      if (!mounted) return

      if (crmResult.status === 'fulfilled') {
        const localOpportunities = loadStored('santera-crm-opportunities', [])
        if (shouldUseServerList(crmResult.value.opportunities, localOpportunities)) {
          setOpportunities(crmResult.value.opportunities || [])
        }
      }

      if (sanitationResult.status === 'fulfilled') {
        const localRecords = loadStored('santera-sanitation-records', {})
        if (shouldUseServerRecords(sanitationResult.value.recordCount, localRecords)) {
          setSanitationRecords(sanitationResult.value.records || {})
        }
      }

      if (microsoftResult.status === 'fulfilled') {
        setMicrosoftOps(microsoftResult.value)
      }
    }

    loadSharedOperatingData()
    return () => { mounted = false }
  }, [])

  const metrics = useMemo(() => {
    const recallSources = countBy(recalls, 'source')
    const pipeline = opportunities.reduce(
      (sum, item) => sum + Number(item.annualValue || 0),
      0
    )
    const dueFollowUps = relationships.filter(
      item => item.nextFollowUp && new Date(item.nextFollowUp) <= new Date()
    ).length
    const highPriorityRecalls = recalls.filter(item =>
      ['Critical', 'High'].includes(item.priority)
    ).length
    const highPriorityProjects = projects.filter(item =>
      ['Critical', 'High'].includes(item.priority)
    ).length

    return [
      {
        id: 'facilities',
        focus: 'facilities',
        label: 'Facilities loaded',
        value: facilities.length,
        display: compactNumber(facilities.length),
        detail: 'Plant and prospect records in the workspace',
        view: 'facilities',
        sortValue: facilities.length,
      },
      {
        id: 'recalls',
        focus: 'recalls',
        label: 'Official recalls',
        value: recalls.length,
        display: compactNumber(recalls.length),
        detail: `${recallSources.FDA || 0} FDA / ${recallSources.USDA || 0} USDA`,
        view: 'recalls',
        sortValue: recalls.length,
      },
      {
        id: 'growth',
        focus: 'growth',
        label: 'New construction leads',
        value: projects.length,
        display: compactNumber(projects.length),
        detail: `${highPriorityProjects} high-priority construction signals`,
        view: 'construction',
        sortValue: projects.length,
      },
      {
        id: 'priority-recalls',
        focus: 'recalls',
        label: 'High-risk recalls',
        value: highPriorityRecalls,
        display: compactNumber(highPriorityRecalls),
        detail: 'Critical and high-priority records',
        view: 'recalls',
        sortValue: highPriorityRecalls,
      },
      {
        id: 'crm',
        focus: 'crm',
        label: 'Sales opportunities',
        value: opportunities.length,
        display: compactNumber(opportunities.length),
        detail: `${money(pipeline)} unweighted pipeline`,
        view: 'crm',
        sortValue: opportunities.length,
      },
      {
        id: 'follow-ups',
        focus: 'crm',
        label: 'Follow-ups due',
        value: dueFollowUps,
        display: compactNumber(dueFollowUps),
        detail: 'Relationship actions due today or earlier',
        view: 'crm',
        sortValue: dueFollowUps,
      },
    ].sort((a, b) => b.sortValue - a.sortValue)
  }, [facilities.length, opportunities, projects, recalls, relationships])

  const sourcePanels = useMemo(() => [
    {
      id: 'recalls',
      label: 'Recall source',
      value: sourceLabel(sourceStatus.recalls, 'FDA/openFDA + USDA FSIS'),
      count: recalls.length,
      view: 'recalls',
    },
    {
      id: 'projects',
      label: 'Growth source',
      value: sourceLabel(sourceStatus.projects, 'Public construction feeds'),
      count: projects.length,
      view: 'construction',
    },
    {
      id: 'facilities',
      label: 'Facility source',
      value: sourceLabel(sourceStatus.facilities, 'Cloudflare D1'),
      count: facilities.length,
      view: 'facilities',
    },
    {
      id: 'news',
      label: 'Food news',
      value: sourceLabel(sourceStatus.news, 'Public food news RSS'),
      count: foodNews.length,
      view: 'industry',
    },
    {
      id: 'loaded',
      label: 'Loaded',
      value: latestLoadedLabel(sourceStatus.loadedAt),
      count: recalls.length + projects.length + facilities.length + foodNews.length,
      view: 'industry',
    },
  ], [facilities.length, foodNews.length, projects.length, recalls.length, sourceStatus])

  const rankedFacilities = useMemo(() => {
    const facilityMap = new Map()

    facilities.forEach(facility => {
      const name =
        facility.name ||
        facility.facility_name ||
        facility.company ||
        'Unnamed facility'
      facilityMap.set(name.toLowerCase(), {
        facility,
        name,
        location:
          [facility.city, facility.state].filter(Boolean).join(', ') ||
          'Location pending',
        score: Number(facility.score || 35),
        signalCount: 0,
        signals: [],
      })
    })

    recalls.forEach(recall => {
      const key = String(recall.firm || '').toLowerCase()
      const record = facilityMap.get(key)
      if (!record) return
      record.score += (PRIORITY_SCORE[recall.priority] || 40) / 6
      record.signalCount += 1
      record.signals.push(`${recall.priority || 'Medium'} recall`)
    })

    projects.forEach(project => {
      const text = `${project.title || ''} ${project.description || ''}`.toLowerCase()
      facilityMap.forEach((record, key) => {
        if (key.length <= 4 || !text.includes(key)) return
        record.score += (PRIORITY_SCORE[project.priority] || 45) / 7
        record.signalCount += 1
        record.signals.push('Expansion signal')
      })
    })

    opportunities.forEach(opportunity => {
      const record = facilityMap.get(String(opportunity.facility || '').toLowerCase())
      if (!record) return
      record.score += Number(opportunity.probability || 0) / 5
      record.signalCount += 1
      record.signals.push(`${opportunity.stage || 'CRM'} opportunity`)
    })

    return [...facilityMap.values()]
      .map(record => ({
        ...record,
        score: Math.min(100, Math.round(record.score)),
      }))
      .sort((a, b) =>
        b.signalCount - a.signalCount ||
        b.score - a.score ||
        a.name.localeCompare(b.name)
      )
      .slice(0, 8)
  }, [facilities, opportunities, projects, recalls])

  const recallFirmRanking = useMemo(() => {
    const byFirm = new Map()
    recalls.forEach(recall => {
      const firm = recall.firm || 'Unknown firm'
      const key = firm.toLowerCase()
      const current = byFirm.get(key) || {
        name: firm,
        location: [recall.city, recall.state].filter(Boolean).join(', '),
        count: 0,
        score: 0,
        latestDate: '',
        signals: [],
      }

      current.count += 1
      current.score = Math.max(current.score, Number(recall.score || 0))
      if (dateTime(recall.date) >= dateTime(current.latestDate)) {
        current.latestDate = recall.date
        current.location = [recall.city, recall.state].filter(Boolean).join(', ')
        current.signals = [recall.product, recall.reason].filter(Boolean)
      }
      byFirm.set(key, current)
    })

    return [...byFirm.values()]
      .sort((a, b) =>
        b.count - a.count ||
        dateTime(b.latestDate) - dateTime(a.latestDate) ||
        b.score - a.score
      )
      .slice(0, 8)
  }, [recalls])

  const signalFeed = useMemo(() => {
    const records = [
      ...recalls.map(item => ({
        id: `recall-${item.id || item.firm}-${item.date}`,
        focus: 'recalls',
        type: 'Recall',
        source: item.officialSource || item.source || 'Official source',
        title: item.firm || 'Unknown firm',
        detail: item.reason || item.product || 'Recall record',
        date: item.date,
        priority: item.priority,
        url: item.url,
        view: 'recalls',
      })),
      ...projects.map(item => ({
        id: `project-${item.id || item.title}-${item.date}`,
        focus: 'growth',
        type: 'New construction',
        source: item.source || 'Public source',
        title: item.title || 'Construction lead',
        detail: item.description || item.stage || 'Public construction signal',
        date: item.date,
        priority: item.priority,
        url: item.url,
        view: 'construction',
      })),
    ]

    return sortNewest(records).slice(0, 12)
  }, [projects, recalls])

  const visibleMetrics = lens === 'all'
    ? metrics
    : metrics.filter(metric => metric.focus === lens)
  const visibleFeed = lens === 'all'
    ? signalFeed.slice(0, 7)
    : signalFeed.filter(item => item.focus === lens).slice(0, 7)
  const latestRecall = sortNewest(recalls)[0]
  const pipeline = opportunities.reduce(
    (sum, item) => sum + Number(item.annualValue || 0),
    0
  )
  const weighted = opportunities.reduce(
    (sum, item) =>
      sum +
      Number(item.annualValue || 0) *
        (Number(item.probability || 0) / 100),
    0
  )
  const forecast = pipeline ? Math.round((weighted / pipeline) * 100) : 0
  const sourceMix = Object.entries(countBy(recalls, 'source')).sort((a, b) => b[1] - a[1])
  const maxSourceCount = Math.max(1, ...sourceMix.map(([, value]) => value))
  const sourceErrors = [
    ...(sourceStatus.recalls?.errors || []),
    ...(sourceStatus.projects?.errors || []),
    ...(sourceStatus.facilities?.errors || []),
  ].filter(Boolean)
  const loadedRecords = recalls.length + projects.length + facilities.length
  const activeSourceCount = [
    recalls.length > 0,
    projects.length > 0,
    facilities.length > 0,
  ].filter(Boolean).length
  const aiReady = loadedRecords > 0
  const highRiskRecallCount = recalls.filter(item =>
    ['Critical', 'High'].includes(item.priority)
  ).length
  const highPriorityProjectCount = projects.filter(item =>
    ['Critical', 'High'].includes(item.priority) || Number(item.score || 0) >= 75
  ).length
  const newsCategories = countBy(foodNews, 'category')
  const dailyNews = sortNewest(foodNews).slice(0, dashboardMode === 'daily' ? 14 : 7)
  const sanitationModuleCards = SANITATION_MODULES.map(module => {
    const records = sanitationRecords[module.id] || []
    const openItems = records.filter(item =>
      !/closed|complete|approved|effective|pass|released/i.test(`${item.status || ''} ${item.verification || ''}`)
    ).length

    return {
      ...module,
      value: records.length,
      openItems,
    }
  })
  const sanitationRecordCount = sanitationModuleCards.reduce((sum, item) => sum + item.value, 0)
  const openSanitationCount = sanitationModuleCards.reduce((sum, item) => sum + item.openItems, 0)
  const dueRelationshipCount = relationships.filter(item => item.nextFollowUp && new Date(item.nextFollowUp) <= new Date()).length
  const importantRecalls = sortNewest(recalls.filter(item => isImportantRecall(item)))
  const importantProjects = sortNewest(projects.filter(item => isImportantProject(item)))
  const flaggedOutlookWork = (microsoftOps.outlookWork || []).filter(item =>
    item.item_kind !== 'Calendar event' && !['Dismissed', 'Completed', 'Removed', 'Converted to Santera task'].includes(item.work_status)
  )
  const microsoftRecoveryCount =
    (microsoftOps.conflicts || []).filter(item => item.status === 'Open').length +
    (microsoftOps.deadLetters || []).filter(item => item.status === 'Open').length +
    (microsoftOps.checkpoints || []).filter(item => ['Failed', 'Full resync required'].includes(item.status)).length
  const priorityCards = [
    sourceErrors.length ? {
      id: 'source-warning', tone: 'critical', label: 'SOURCE ATTENTION', value: sourceErrors.length,
      title: 'A live intelligence source needs review', detail: sourceErrors[0], action: 'Retry source sync', onOpen: onSync,
    } : null,
    microsoftRecoveryCount ? {
      id: 'microsoft-recovery', tone: 'critical', label: 'MICROSOFT RELIABILITY', value: microsoftRecoveryCount,
      title: 'Outlook synchronization needs review', detail: 'A delta checkpoint, conflict, or exhausted provider write requires an administrator decision.', action: 'Open reliability control', onOpen: () => onNavigate?.('integrations'),
    } : null,
    flaggedOutlookWork.length ? {
      id: 'outlook-flagged', tone: 'warning', label: 'OUTLOOK FLAGGED WORK', value: flaggedOutlookWork.length,
      title: 'Flagged email or Microsoft tasks need action', detail: flaggedOutlookWork[0].title || 'Open Outlook work is ready to convert or delegate.', action: 'Open Flagged Work', onOpen: () => onNavigate?.('integrations'),
    } : null,
    importantRecalls.length ? {
      id: 'priority-recalls', tone: 'critical', label: 'RECALL INTELLIGENCE', value: importantRecalls.length,
      title: `${importantRecalls[0].firm || 'Food manufacturer'} requires review`, detail: importantRecalls[0].reason || importantRecalls[0].product || 'High-priority official recall signal', action: 'Review recalls', onOpen: () => onNavigate?.('recalls'),
    } : null,
    openSanitationCount ? {
      id: 'sanitation-open', tone: 'warning', label: 'SANITATION CONTROL', value: openSanitationCount,
      title: 'Sanitation records remain open', detail: 'Environmental, ATP, APC, MSS, SSOP, or LOTO records require completion or verification.', action: 'Open Sanitation OS', onOpen: () => onOpenSanitationModule?.('command'),
    } : null,
    dueRelationshipCount ? {
      id: 'follow-ups-due', tone: 'warning', label: 'RELATIONSHIP WORK', value: dueRelationshipCount,
      title: 'Customer or prospect follow-ups are due', detail: 'Relationship actions scheduled for today or earlier should be reviewed and assigned.', action: 'Open CRM reporting', onOpen: () => onNavigate?.('crm'),
    } : null,
    importantProjects.length ? {
      id: 'priority-growth', tone: 'opportunity', label: 'GROWTH SIGNAL', value: importantProjects.length,
      title: importantProjects[0].title || 'High-priority construction opportunity', detail: importantProjects[0].description || importantProjects[0].stage || 'A recent expansion or construction signal is ready for qualification.', action: 'Review expansion intelligence', onOpen: () => onNavigate?.('construction'),
    } : null,
  ].filter(Boolean)
  const showSanitationCommand = ['daily', 'full', 'sanitation'].includes(dashboardMode)
  const showSalesCommand = ['daily', 'full', 'sales'].includes(dashboardMode)
  const showRecallCommand = ['daily', 'full', 'recalls'].includes(dashboardMode)
  const salesFocusCards = [
    {
      id: 'sales',
      eyebrow: 'SALES COMMAND',
      title: 'Territory pipeline and follow-up focus',
      value: money(pipeline),
      detail: `${opportunities.length.toLocaleString()} active opportunities / ${money(weighted)} weighted forecast`,
      action: 'Open sales CRM',
      view: 'crm',
    },
    {
      id: 'recalls',
      eyebrow: 'USDA + FDA RECALLS',
      title: 'Official recall pressure by importance and date',
      value: compactNumber(highRiskRecallCount),
      detail: `${recalls.length.toLocaleString()} official records loaded / newest ${latestRecall ? formatDate(latestRecall.date) : 'pending'}`,
      action: 'Review recalls',
      view: 'recalls',
    },
    {
      id: 'construction',
      eyebrow: 'NEW CONSTRUCTION',
      title: 'Plants, expansions, openings, and startup windows',
      value: compactNumber(projects.length),
      detail: `${highPriorityProjectCount.toLocaleString()} high-priority construction or expansion signals`,
      action: 'Open construction leads',
      view: 'construction',
    },
  ]
  const modeLens = {
    daily: 'all',
    full: 'all',
    sanitation: 'facilities',
    sales: 'crm',
    recalls: 'recalls',
  }

  return (
    <div className="executive-command-center">
      {priorityCards.length > 0 && (
        <section className="ecc-today-brief" aria-label="Important items for today">
          <header className="ecc-today-brief__header">
            <div>
              <p className="ecc-eyebrow">TODAY · {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()}</p>
              <h2>Start with what needs attention.</h2>
              <span>Verified operating, food-safety, customer, and growth signals ranked before general intelligence.</span>
            </div>
            <aside><strong>{priorityCards.reduce((sum, item) => sum + Number(item.value || 0), 0)}</strong><span>items requiring review</span></aside>
          </header>
          <div className="ecc-today-grid">
            {priorityCards.map(card => (
              <button className={`ecc-today-card is-${card.tone}`} key={card.id} type="button" onClick={card.onOpen}>
                <span>{card.label}</span>
                <strong>{card.value}</strong>
                <h3>{card.title}</h3>
                <p>{card.detail}</p>
                <em>{card.action} →</em>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className={`ecc-daily-brief ${priorityCards.length ? '' : 'is-opening'}`} aria-label="Daily food news opening">
        <div className="ecc-daily-brief__header">
          <div>
            <p className="ecc-eyebrow">FOOD INDUSTRY BRIEFING</p>
            <h2>{priorityCards.length ? 'Continue with today’s food-industry intelligence.' : 'No urgent operating items. Start with today’s food-industry intelligence.'}</h2>
            <span>
              Live public RSS results from the last 24 hours. Open the source for the full article and verification.
            </span>
          </div>

        </div>

        <div className="ecc-news-layout">
          <div className="ecc-news-list">
            {dailyNews.map(item => (
              <article key={item.id}>
                <div>
                  <span>{item.category}</span>
                  <small>{formatDate(item.date)}</small>
                </div>
                <h3>{item.title}</h3>
                <p>{item.description || 'Open the source for the full food-industry report.'}</p>
                <footer>
                  <small>{item.source}</small>
                  {item.url ? (
                    <button type="button" onClick={() => openExternal(item.url)}>Open source</button>
                  ) : (
                    <button type="button" disabled>Source pending</button>
                  )}
                </footer>
              </article>
            ))}

            {!dailyNews.length && (
              <div className="ecc-empty">
                <strong>No food news loaded for the last 24 hours.</strong>
                <span>Sync Data will retry the public food-news RSS feed and keep this panel empty if no source-linked records return.</span>
                <button type="button" onClick={onSync}>Load food news</button>
              </div>
            )}
          </div>

          <aside className="ecc-news-summary">
            <span>Loaded news</span>
            <strong>{foodNews.length.toLocaleString()}</strong>
            <small>{Object.entries(newsCategories).slice(0, 4).map(([key, value]) => `${key}: ${value}`).join(' / ') || 'Awaiting daily feed'}</small>
            <button type="button" onClick={() => onNavigate?.('industry')}>Open industry center</button>
          </aside>
        </div>
      </section>

      <nav className="ecc-mode-switcher" aria-label="Executive dashboard view">
        <div><span>EXECUTIVE VIEW</span><strong>Choose the operating lens</strong></div>
        <div className="ecc-dashboard-selector">
          {DASHBOARD_MODES.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={dashboardMode === id ? 'is-active' : ''}
              onClick={() => {
                setDashboardMode(id)
                setLens(modeLens[id] || 'all')
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>

      <section className="ecc-hero">
        <div className="ecc-hero__copy">
          <p className="ecc-eyebrow">SANTERA SANITATION OPERATING SYSTEM</p>
          <h2>Enterprise food sanitation command from swab to sale.</h2>
          <p>
            Santera brings environmental monitoring, ATP, APC, MSS, SSOPs, LOTO, pre-op, CAPA,
            recall intelligence, routes, territories, and sales growth into one controlled platform.
          </p>
          <div className="ecc-hero__actions">
            <button className="ecc-action ecc-action--primary" type="button" onClick={onSync}>Sync live sources</button>
            <button className="ecc-action" type="button" onClick={() => onOpenSanitationModule?.('command')}>Open Sanitation OS</button>
            <button className="ecc-action" type="button" onClick={() => onNavigate?.('construction')}>New construction</button>
            <button className="ecc-action" type="button" onClick={() => onNavigate?.('map')}>Open map</button>
          </div>
        </div>

        <aside className="ecc-command-tile">
          <span>Sanitation record base</span>
          <strong>{sanitationRecordCount.toLocaleString()}</strong>
          <small>EM, ATP, APC, MSS, SSOP, and LOTO records load from shared Santera data with browser fallback.</small>
          <button type="button" onClick={() => onOpenSanitationModule?.('command')}>Review OS</button>
        </aside>
      </section>

      {showSanitationCommand && (
        <section className="ecc-sanitation-command" aria-label="Full sanitation operating system">
          <header>
            <div>
              <p className="ecc-eyebrow">FULL SANITATION PLATFORM</p>
              <h3>Environmental monitoring, ATP, APC, MSS, SSOPs, and LOTO are first-class operating lanes.</h3>
            </div>
            <button type="button" onClick={() => onOpenSanitationModule?.('command')}>Open full OS</button>
          </header>

          <div className="ecc-sanitation-command__grid">
            {sanitationModuleCards.map(card => (
              <button key={card.id} type="button" onClick={() => onOpenSanitationModule?.(card.module)}>
                <span>{card.label}</span>
                <strong>{card.value.toLocaleString()}</strong>
                <small>{card.detail}</small>
                <em>{card.openItems ? `${card.openItems} open` : 'Ready'}</em>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="ecc-source-strip" aria-label="Data source status">
        {sourcePanels.map(panel => (
          <button key={panel.id} type="button" onClick={() => onNavigate?.(panel.view)}>
            <span>{panel.label}</span>
            <strong>{compactNumber(panel.count)}</strong>
            <small>{panel.value}</small>
          </button>
        ))}
      </section>

      {showSalesCommand && (
        <section className="ecc-growth-pillars" aria-label="Santera sales and growth focus">
          <header>
            <div>
              <p className="ecc-eyebrow">BUSINESS DEVELOPMENT PRIORITIES</p>
              <h3>Sales, recalls, and construction stay highlighted without taking over the sanitation OS.</h3>
            </div>
            <button type="button" onClick={() => onNavigate?.('territories')}>Open territory command</button>
          </header>

          <div className="ecc-growth-pillars__grid">
            {salesFocusCards.map(card => (
              <button key={card.id} type="button" onClick={() => onNavigate?.(card.view)}>
                <span>{card.eyebrow}</span>
                <strong>{card.value}</strong>
                <h4>{card.title}</h4>
                <small>{card.detail}</small>
                <em>{card.action}</em>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="ecc-ai-strip" aria-label="Santera AI status">
        <article>
          <span>AI decision layer</span>
          <strong>{aiReady ? 'Online' : 'Waiting for data'}</strong>
          <small>
            Grounded ranking across recalls, facilities, growth signals, CRM records, and follow-up context.
          </small>
        </article>
        <article>
          <span>Source coverage</span>
          <strong>{activeSourceCount}/3</strong>
          <small>Official recalls, construction signals, and D1 facility records.</small>
        </article>
        <article>
          <span>Automation posture</span>
          <strong>Approval-first</strong>
          <small>Santera can prepare work, but provider sends and tenant writes stay controlled.</small>
        </article>
        <button type="button" onClick={() => onNavigate?.('ai')}>
          Open Santera AI
        </button>
      </section>

      {sourceErrors.length > 0 && (
        <div className="ecc-source-alert">
          <strong>Source warning</strong>
          <span>{sourceErrors[0]}</span>
          <button type="button" onClick={onSync}>Retry sync</button>
        </div>
      )}

      <nav className="ecc-lens-tabs" aria-label="Dashboard filters">
        {FILTERS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={lens === id ? 'is-active' : ''}
            onClick={() => setLens(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      <section className="ecc-metrics">
        {(visibleMetrics.length ? visibleMetrics : metrics).map(metric => (
          <button key={metric.id} type="button" onClick={() => onNavigate?.(metric.view)}>
            <span>{metric.label}</span>
            <strong>{metric.display}</strong>
            <small>{metric.detail}</small>
          </button>
        ))}
      </section>

      <section className="ecc-grid ecc-grid--primary">
        <article className="ecc-panel ecc-live-feed">
          <header>
            <div>
              <p className="ecc-eyebrow">NEWEST SOURCE SIGNALS</p>
              <h3>Most recent records entering Santera</h3>
            </div>
            <button type="button" onClick={() => onNavigate?.(lens === 'growth' ? 'construction' : 'recalls')}>Open data</button>
          </header>

          <div className="ecc-signal-list">
            {visibleFeed.map(item => (
              <article key={item.id}>
                <div className="ecc-signal-type">
                  <span>{item.type}</span>
                  <small>{formatDate(item.date)}</small>
                </div>
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.detail}</p>
                  <small>{item.source} / {item.priority || 'Medium'} priority</small>
                </div>
                <div className="ecc-signal-actions">
                  <button type="button" onClick={() => onNavigate?.(item.view)}>Open module</button>
                  {item.url && item.url !== '#' && (
                    <button type="button" onClick={() => openExternal(item.url)}>Open source</button>
                  )}
                </div>
              </article>
            ))}

            {!visibleFeed.length && (
              <div className="ecc-empty">
                <strong>No records loaded for this filter.</strong>
                <span>Run Sync Data to pull official recall feeds and source-linked growth signals.</span>
                <button type="button" onClick={onSync}>Sync live sources</button>
              </div>
            )}
          </div>
        </article>

        <article className="ecc-panel ecc-forecast">
          <header>
            <div>
              <p className="ecc-eyebrow">CRM FORECAST</p>
              <h3>Pipeline from saved opportunities</h3>
            </div>
            <button type="button" onClick={() => onNavigate?.('crm')}>Open CRM reporting</button>
          </header>

          <div className="ecc-forecast-ring" style={{ '--forecast': forecast }}>
            <div>
              <strong>{forecast}%</strong>
              <span>weighted</span>
            </div>
          </div>

          <div className="ecc-forecast-values">
            <button type="button" onClick={() => onNavigate?.('crm')}>
              <span>Unweighted</span>
              <strong>{money(pipeline)}</strong>
            </button>
            <button type="button" onClick={() => onNavigate?.('crm')}>
              <span>Forecast</span>
              <strong>{money(weighted)}</strong>
            </button>
          </div>
        </article>
      </section>

      <section className="ecc-grid">
        <article className="ecc-panel ecc-ranking">
          <header>
            <div>
              <p className="ecc-eyebrow">TERRITORY PRIORITY</p>
              <h3>{rankedFacilities.length ? 'Facilities with the strongest combined signals' : 'Recall firms with the most records'}</h3>
            </div>
            <button type="button" onClick={() => onNavigate?.(rankedFacilities.length ? 'facilities' : 'recalls')}>
              View all
            </button>
          </header>

          <div className="ecc-ranking-list">
            {rankedFacilities.length > 0 && rankedFacilities.map((record, index) => (
              <button key={record.facility.id || record.name} type="button" onClick={() => onOpenFacility?.(record.facility)}>
                <span className="ecc-rank">{index + 1}</span>
                <div>
                  <strong>{record.name}</strong>
                  <small>{record.location}</small>
                  <em>{record.signals.slice(0, 2).join(' / ') || 'Facility intelligence record'}</em>
                </div>
                <span className="ecc-score">{record.signalCount || record.score}</span>
              </button>
            ))}

            {!rankedFacilities.length && recallFirmRanking.map((record, index) => (
              <button key={record.name} type="button" onClick={() => onNavigate?.('recalls')}>
                <span className="ecc-rank">{index + 1}</span>
                <div>
                  <strong>{record.name}</strong>
                  <small>{record.location || 'Location not published'}</small>
                  <em>{record.signals.filter(Boolean).slice(0, 2).join(' / ') || 'Official recall record'}</em>
                </div>
                <span className="ecc-score">{record.count}</span>
              </button>
            ))}

            {!rankedFacilities.length && !recallFirmRanking.length && (
              <div className="ecc-empty">
                <strong>No facility or recall ranking loaded.</strong>
                <span>Sync official sources to build the first territory ranking.</span>
                <button type="button" onClick={onSync}>Sync live sources</button>
              </div>
            )}
          </div>
        </article>

        {showRecallCommand && <article className="ecc-panel ecc-source-mix">
          <header>
            <div>
              <p className="ecc-eyebrow">OFFICIAL RECALL MIX</p>
              <h3>FDA and USDA record distribution</h3>
            </div>
            <button type="button" onClick={() => onNavigate?.('industry')}>Sources</button>
          </header>

          <div className="ecc-source-bars">
            {sourceMix.map(([source, count]) => (
              <button key={source} type="button" onClick={() => onNavigate?.('recalls')}>
                <span>{source}</span>
                <div><i style={{ width: `${Math.max(6, count / maxSourceCount * 100)}%` }} /></div>
                <strong>{count.toLocaleString()}</strong>
              </button>
            ))}

            {!sourceMix.length && (
              <div className="ecc-empty">
                <strong>No official recall source mix yet.</strong>
                <span>Santera will populate this from FDA/openFDA and USDA FSIS when the feed loads.</span>
                <button type="button" onClick={onSync}>Load recalls</button>
              </div>
            )}
          </div>
        </article>}
      </section>
    </div>
  )
}
