import { useEffect, useMemo, useState } from 'react'
import './App.css'
import './DarkThemeOverrides.css'
import AppShell from './components/shell/AppShell'
import FacilityDrawer from './components/FacilityDrawer'
import FacilityMap from './components/FacilityMap'
import RoutePlanner from './components/RoutePlanner'
import GeocodingPanel from './components/GeocodingPanel'
import CollaborationPage from './components/CollaborationPage'
import CompanySetupPage from './components/CompanySetupPage'
import AccessSecurityPage from './components/AccessSecurityPage'
import ControlledDocumentsPage from './components/ControlledDocumentsPage'
import FSQACommandCenterPage from './components/FSQACommandCenterPage'
import AutomationPage from './components/AutomationPage'
import ProductivityCenter from './components/ProductivityCenter'
import CRMPage from './components/CRMPage'
import CalendarCenterPage from './components/CalendarCenterPage'
import DataGovernancePage from './components/DataGovernancePage'
import ExecutiveCommandCenterPage from './components/ExecutiveCommandCenterPage'
import ExpansionIntelligencePage from './components/ExpansionIntelligencePage'
import IntegrationCenterPage from './components/IntegrationCenterPage'
import IndustryIntelligencePage from './components/IndustryIntelligencePage'
import MissionControl from './components/MissionControl'
import SanteraCopilot from './components/SanteraCopilot'
import TerritoryMap from './components/TerritoryMap'
import ActionCenterPage from './components/ActionCenterPage'
import SanteraAIWorkstation from './components/SanteraAIWorkstation'
import PlannerPage from './components/PlannerPage'
import USDANRTracker from './components/USDANRTracker'
import './ExecutivePlatform.css'
import './EliteTheme.css'

const priorityRank = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
}

function formatDate(value) {
  const text = String(value || '')
  const match = text.match(/(20\d{2})[-/]?(\d{2})[-/]?(\d{2})/)

  if (!match) return 'Date unavailable'

  return new Date(
    `${match[1]}-${match[2]}-${match[3]}T12:00:00`
  ).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function dateValue(value) {
  const text = String(value || '')
  const match = text.match(/(20\d{2})[-/]?(\d{2})[-/]?(\d{2})/)

  if (match) {
    return new Date(`${match[1]}-${match[2]}-${match[3]}T12:00:00`).getTime()
  }

  const parsed = new Date(text).getTime()
  return Number.isFinite(parsed) ? parsed : 0
}

function cleanDisplayText(value, fallback = '') {
  const cleaned = String(value || fallback || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/^\[+|\]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  return cleaned || fallback
}

function usableUrl(value) {
  const url = String(value || '').trim()
  return url && url !== '#' ? url : ''
}

function normalizeRecall(row) {
  return {
    id: row.id,
    source: row.source || 'FDA',
    firm:
      cleanDisplayText(
        row.firm_name ||
          row.facility_name ||
          row.company,
        'Unknown facility'
      ),
    city: cleanDisplayText(row.city),
    state: cleanDisplayText(row.state),
    date:
      row.report_date ||
      row.published_date ||
      row.recall_initiation_date ||
      row.date ||
      '',
    classification: cleanDisplayText(row.classification, 'Unclassified'),
    product: cleanDisplayText(row.product || row.title, 'Food product'),
    reason: cleanDisplayText(row.reason || row.description),
    score: Number(row.score || 50),
    priority: row.priority || 'Medium',
    url: usableUrl(row.source_url || row.url),
    officialSource: cleanDisplayText(row.official_source || row.source_mode || row.source, 'Official source'),
  }
}

function normalizeProject(row) {
  return {
    id: row.id,
    title: cleanDisplayText(row.title, 'Construction project'),
    description: cleanDisplayText(row.description),
    date: row.project_date || row.date || '',
    stage: cleanDisplayText(row.stage, 'Project Intelligence'),
    source: cleanDisplayText(row.source_name || row.source, 'Public source'),
    score: Number(row.score || 50),
    priority: row.priority || 'Medium',
    url: usableUrl(row.source_url || row.link),
  }
}

function normalizeNews(row) {
  return {
    id: row.id,
    title: cleanDisplayText(row.title, 'Food industry news'),
    description: cleanDisplayText(row.description),
    date: row.date || row.published_at || '',
    category: cleanDisplayText(row.category, 'Food Industry'),
    source: cleanDisplayText(row.source || row.source_name, 'Public news source'),
    score: Number(row.score || 50),
    url: usableUrl(row.url || row.link || row.source_url),
  }
}

function sortNewest(items) {
  return [...items].sort((a, b) => {
    const dateDifference =
      dateValue(b.date) - dateValue(a.date)

    if (dateDifference) return dateDifference

    const priorityDifference =
      (priorityRank[b.priority] || 0) -
      (priorityRank[a.priority] || 0)

    if (priorityDifference) return priorityDifference

    return Number(b.score || 0) - Number(a.score || 0)
  })
}

function sortImportance(items) {
  return [...items].sort((a, b) => {
    const priorityDifference =
      (priorityRank[b.priority] || 0) -
      (priorityRank[a.priority] || 0)

    if (priorityDifference) return priorityDifference

    const scoreDifference =
      Number(b.score || 0) - Number(a.score || 0)

    if (scoreDifference) return scoreDifference

    return dateValue(b.date) - dateValue(a.date)
  })
}

function withinDateWindow(item, windowDays) {
  if (windowDays === 'all') return true

  const itemDate = dateValue(item.date)
  if (!itemDate) return false

  const days = Number(windowDays)
  const cutoff = new Date()
  cutoff.setHours(0, 0, 0, 0)
  cutoff.setDate(cutoff.getDate() - days)

  return itemDate >= cutoff.getTime()
}

function groupRecallFacilities(items, sorter = sortNewest) {
  const grouped = new Map()

  for (const item of items) {
    const company = String(item.firm || '').trim()
    const key = company.toLowerCase()

    if (!key) continue

    const current = grouped.get(key)

    if (!current) {
      grouped.set(key, {
        ...item,
        recallCount: 1,
      })
      continue
    }

    const strongest = sorter([current, item])[0]

    grouped.set(key, {
      ...strongest,
      firm: company,
      recallCount: current.recallCount + 1,
    })
  }

  return sorter([...grouped.values()])
}

function PriorityBadge({ priority, score }) {
  return (
    <span className={`priority-badge ${priority}`}>
      {score ?? priority}
    </span>
  )
}

function RecallPage({ recalls, facilities, search }) {
  const [workspace, setWorkspace] = useState('recalls')
  const [source, setSource] = useState('both')
  const [priority, setPriority] = useState('all')
  const [viewMode, setViewMode] = useState('facilities')
  const [dateWindow, setDateWindow] = useState('all')
  const [sortMode, setSortMode] = useState('importance')

  const filteredRecords = useMemo(() => {
    const sorter = sortMode === 'recent' ? sortNewest : sortImportance

    return sorter(
      recalls.filter(item => {
        const sourceMatch =
          source === 'both' || item.source === source

        const priorityMatch =
          priority === 'all' || item.priority === priority

        const dateMatch = withinDateWindow(item, dateWindow)

        const searchMatch =
          !search ||
          JSON.stringify(item)
            .toLowerCase()
            .includes(search.toLowerCase())

        return sourceMatch && priorityMatch && dateMatch && searchMatch
      })
    )
  }, [dateWindow, priority, recalls, search, sortMode, source])

  const groupedFacilities = useMemo(() => {
    return groupRecallFacilities(
      filteredRecords,
      sortMode === 'recent' ? sortNewest : sortImportance
    )
  }, [filteredRecords, sortMode])

  const displayedItems =
    viewMode === 'facilities'
      ? groupedFacilities
      : filteredRecords

  const sourceCounts = useMemo(() => {
    return recalls.reduce(
      (totals, item) => ({
        ...totals,
        [item.source]: (totals[item.source] || 0) + 1,
      }),
      {}
    )
  }, [recalls])

  const recordsForPriorityCounts = useMemo(() => {
    return recalls.filter(item => {
      const sourceMatch =
        source === 'both' || item.source === source

      const dateMatch = withinDateWindow(item, dateWindow)

      const searchMatch =
        !search ||
        JSON.stringify(item)
          .toLowerCase()
          .includes(search.toLowerCase())

      return sourceMatch && dateMatch && searchMatch
    })
  }, [dateWindow, recalls, search, source])

  const priorityCounts = useMemo(() => {
    return recordsForPriorityCounts.reduce(
      (totals, item) => ({
        ...totals,
        [item.priority]: (totals[item.priority] || 0) + 1,
      }),
      {}
    )
  }, [recordsForPriorityCounts])

  const newestRecord = sortNewest(filteredRecords)[0]

  return (
    <>
      <nav className="recall-workspace-tabs" aria-label="USDA and FDA compliance intelligence">
        <button type="button" className={workspace === 'recalls' ? 'is-active' : ''} onClick={() => setWorkspace('recalls')}><span>FDA + USDA</span><strong>Recall Intelligence</strong></button>
        <button type="button" className={workspace === 'nr' ? 'is-active' : ''} onClick={() => setWorkspace('nr')}><span>USDA FSIS</span><strong>NR Tracker</strong></button>
      </nav>

      {workspace === 'nr' ? <USDANRTracker facilities={facilities} search={search} /> : <>
      <section className="recall-command">
        <div className="recall-command__heading">
          <div>
            <p className="eyebrow">OFFICIAL RECALL COMMAND</p>
            <h2>FDA and USDA recalls ranked by importance and date.</h2>
          </div>
          <div className="recall-command__summary">
            <span>Loaded records</span>
            <strong>{filteredRecords.length.toLocaleString()}</strong>
            <small>{newestRecord ? `Newest: ${formatDate(newestRecord.date)}` : 'No matching records'}</small>
          </div>
        </div>

        <div className="recall-filter-grid">
          <div className="recall-filter-group">
            <span>Source</span>
            <div className="recall-segment">
              {[
                ['both', `Both (${recalls.length.toLocaleString()})`],
                ['FDA', `FDA (${sourceCounts.FDA || 0})`],
                ['USDA', `USDA (${sourceCounts.USDA || 0})`],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={source === id ? 'is-active' : ''}
                  onClick={() => setSource(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="recall-filter-group">
            <span>Date window</span>
            <div className="recall-segment">
              {[
                ['30', '30 days'],
                ['90', '90 days'],
                ['180', '180 days'],
                ['365', '1 year'],
                ['all', 'All dates'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={dateWindow === id ? 'is-active' : ''}
                  onClick={() => setDateWindow(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="recall-filter-group">
            <span>Sort</span>
            <div className="recall-segment">
              {[
                ['importance', 'Importance'],
                ['recent', 'Most recent'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={sortMode === id ? 'is-active' : ''}
                  onClick={() => setSortMode(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="recall-filter-group">
            <span>View</span>
            <div className="recall-segment">
              {[
                ['facilities', 'Facilities'],
                ['records', 'Every record'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={viewMode === id ? 'is-active' : ''}
                  onClick={() => setViewMode(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="recall-priority-row">
          {[
            ['all', `All priorities (${recordsForPriorityCounts.length})`],
            ['Critical', `Critical (${priorityCounts.Critical || 0})`],
            ['High', `High (${priorityCounts.High || 0})`],
            ['Medium', `Medium (${priorityCounts.Medium || 0})`],
            ['Low', `Low (${priorityCounts.Low || 0})`],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={priority === id ? 'is-active' : ''}
              onClick={() => setPriority(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {displayedItems.length === 0 ? (
        <div className="empty-panel">
          No recall records are loaded yet. Use Sync Data to pull current FDA/openFDA and USDA FSIS records from their official sources.
        </div>
      ) : (
        <section className="card-grid">
          {displayedItems.map(item => (
          <article
            className="intelligence-card"
            key={
              viewMode === 'facilities'
                ? `${item.source}-${item.firm}`
                : item.id
            }
          >
            <div className="card-header">
              <span className="source-chip">
                {item.source} · {item.classification}
              </span>

              <PriorityBadge
                priority={item.priority}
                score={item.score}
              />
            </div>

            <h3>{item.firm}</h3>

            {viewMode === 'facilities' &&
              item.recallCount > 1 && (
                <p className="grouped-label">
                  {item.recallCount} recall records grouped
                </p>
              )}

            <p>{item.product}</p>

            <p className="reason">
              <strong>Latest reason:</strong> {item.reason}
            </p>

            <div className="card-footer">
              <span>
                {[item.city, item.state]
                  .filter(Boolean)
                  .join(', ')}
              </span>

              <span>{formatDate(item.date)} · {sortMode === 'recent' ? 'recent sort' : 'importance sort'}</span>
            </div>

            {item.url ? (
              <a
                className="secondary-button"
                href={item.url}
                target="_blank"
                rel="noreferrer"
              >
                Open official source
              </a>
            ) : (
              <button className="secondary-button is-disabled" type="button" disabled>
                Official source pending
              </button>
            )}
          </article>
          ))}
        </section>
      )}
      </>}
    </>
  )
}

function FacilitiesPage({ facilities, search, onSelectFacility }) {
  const filtered = facilities.filter(item =>
    !search
      ? true
      : JSON.stringify(item)
          .toLowerCase()
          .includes(search.toLowerCase())
  )

  return (
    <>
      {filtered.length === 0 ? (
        <div className="empty-panel">
          No facility records are loaded yet. Run the official intelligence sync, then geocode imported facilities to place them on the map.
        </div>
      ) : (
        <section className="card-grid">
          {filtered.map(item => (
        <article
          className="intelligence-card"
          key={item.id}
          onClick={() => onSelectFacility(item)}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') {
              onSelectFacility(item)
            }
          }}
          role="button"
          tabIndex={0}
        >
          <div className="card-header">
            <span className="source-chip">
              {item.status || 'Prospect'}
            </span>

            <PriorityBadge
              priority={item.priority || 'Medium'}
            />
          </div>

          <h3>{item.name}</h3>

          <p>{item.parent || 'Independent / unknown parent'}</p>

          <p>
            {[item.address, item.city, item.state]
              .filter(Boolean)
              .join(', ')}
          </p>

          <div className="card-footer">
            <span>{(item.contacts || []).length} contacts</span>
            <span>{item.phone || 'No plant phone'}</span>
          </div>
        </article>
          ))}
        </section>
      )}
    </>
  )
}

export default function App() {
  const [view, setView] = useState('dashboard')
  const [search, setSearch] = useState('')
  const [recalls, setRecalls] = useState([])
  const [projects, setProjects] = useState([])
  const [facilities, setFacilities] = useState([])
  const [foodNews, setFoodNews] = useState([])
  const [routeFacilities, setRouteFacilities] = useState([])
  const [sourceStatus, setSourceStatus] = useState({})
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [syncStatus, setSyncStatus] = useState('')
  const [error, setError] = useState('')
  const [selectedFacility, setSelectedFacility] = useState(null)
  const [productivityOpen, setProductivityOpen] = useState(false)
  const [sosInitialModule, setSosInitialModule] = useState('command')

  function addRouteFacility(facility) {
    if (!facility) return

    setRouteFacilities(current => {
      const alreadySelected = current.some(
        item => String(item.id) === String(facility.id)
      )

      return alreadySelected ? current : [...current, facility]
    })
  }

  function removeRouteFacility(idOrFacility) {
    const id =
      typeof idOrFacility === 'object'
        ? idOrFacility?.id
        : idOrFacility

    setRouteFacilities(current =>
      current.filter(item => String(item.id) !== String(id))
    )
  }

  function clearRoute() {
    setRouteFacilities([])
  }

  function openSanitationModule(module = 'command') {
    setSosInitialModule(module)
    setView('automation')
    setSearch('')
  }

  async function fetchJSON(url) {
    const response = await fetch(url)

    if (!response.ok) {
      throw new Error(`${url}: ${response.status}`)
    }

    return response.json()
  }

  async function fetchJSONOptional(url, fallback) {
    try {
      return await fetchJSON(url)
    } catch (requestError) {
      return {
        ...fallback,
        mode: 'unavailable',
        source_mode: fallback.source_mode || 'Source unavailable',
        error: requestError.message,
        errors: [requestError.message],
      }
    }
  }

  async function fetchLiveThenCached(liveUrl, cachedUrl, fallback) {
    try {
      return await fetchJSON(liveUrl)
    } catch (liveError) {
      try {
        const cached = await fetchJSON(cachedUrl)
        return {
          ...cached,
          mode: cached.mode ? `${cached.mode}-fallback` : 'cached-fallback',
          source_mode: `${cached.source_mode || fallback.source_mode || 'Cached source'} after live source failure`,
          errors: [
            `Live source failed: ${liveError.message}`,
            ...(cached.errors || []),
          ],
        }
      } catch (cachedError) {
        return {
          ...fallback,
          mode: 'unavailable',
          source_mode: fallback.source_mode || 'Source unavailable',
          error: cachedError.message,
          errors: [
            `Live source failed: ${liveError.message}`,
            `Cached source failed: ${cachedError.message}`,
          ],
        }
      }
    }
  }

  async function fetchCoreData() {
    const [recallData, projectData, facilityData, newsData] =
      await Promise.all([
        fetchLiveThenCached('/api/recalls?live=1&limit=250', '/api/recalls?limit=250', {
          results: [],
          source_mode: 'FDA/openFDA and USDA FSIS',
        }),
        fetchLiveThenCached('/api/projects?live=1&limit=250', '/api/projects?limit=250', {
          results: [],
          source_mode: 'Public construction feeds',
        }),
        fetchJSONOptional('/api/facilities', {
          facilities: [],
          source_mode: 'Cloudflare D1',
        }),
        fetchJSONOptional('/api/news?hours=24&limit=80', {
          results: [],
          source_mode: 'Public food news RSS',
        }),
      ])

    return {
      recalls: (recallData.results || []).map(normalizeRecall),
      projects: (projectData.results || []).map(normalizeProject),
      facilities: facilityData.facilities || [],
      foodNews: (newsData.results || []).map(normalizeNews),
      sources: {
        recalls: {
          mode: recallData.mode || 'unknown',
          sourceMode: recallData.source_mode || 'Unknown recall source',
          errors: recallData.errors || [],
        },
        projects: {
          mode: projectData.mode || 'unknown',
          sourceMode: projectData.source_mode || 'Unknown project source',
          errors: projectData.errors || [],
        },
        facilities: {
          mode: facilityData.mode || 'unknown',
          sourceMode: facilityData.source_mode || 'Cloudflare D1',
          errors: facilityData.errors || (facilityData.error ? [facilityData.error] : []),
        },
        news: {
          mode: newsData.mode || 'unknown',
          sourceMode: newsData.source_mode || 'Public food news RSS',
          errors: newsData.errors || (newsData.error ? [newsData.error] : []),
        },
        loadedAt: new Date().toISOString(),
      },
    }
  }

  function applyCoreData(data) {
    setRecalls(data.recalls)
    setProjects(data.projects)
    setFacilities(data.facilities)
    setFoodNews(data.foodNews || [])
    setSourceStatus(data.sources || {})
  }

  function dataCount(data) {
    return data.recalls.length + data.projects.length + data.facilities.length
  }

  function describeLoadedData(data) {
    return [
      `${data.recalls.length.toLocaleString()} recalls`,
      `${data.projects.length.toLocaleString()} construction signals`,
      `${data.facilities.length.toLocaleString()} facilities`,
      `${(data.foodNews || []).length.toLocaleString()} food news items`,
    ].join(' · ')
  }

  function describeSyncResult(result, data) {
    if (result?.skipped) {
      return `Recent sync already completed. Loaded ${describeLoadedData(data)}.`
    }

    const imported = [
      `${Number(result?.fda_records || 0).toLocaleString()} FDA`,
      `${Number(result?.usda_records || 0).toLocaleString()} USDA`,
      `${Number(result?.construction_records || 0).toLocaleString()} construction`,
    ].join(' · ')

    if (dataCount(data) > 0) {
      return `Official sync ${result?.status || 'complete'}: ${imported}. Loaded ${describeLoadedData(data)}.`
    }

    if (result?.errors?.length) {
      return `Sync ran, but no records loaded yet. First issue: ${result.errors[0]}`
    }

    return 'Sync ran, but no records matched the current import window yet.'
  }

  async function runOfficialSync() {
    const result = await fetchJSON(`/api/sync?force=1&t=${Date.now()}`)

    if (result?.error) {
      throw new Error(result.detail || result.error)
    }

    return result
  }

  async function loadData({ autoSyncEmpty = false } = {}) {
    setLoading(true)
    setError('')
    if (!autoSyncEmpty) setSyncStatus('')

    try {
      let nextData = await fetchCoreData()

      if (autoSyncEmpty && dataCount(nextData) === 0) {
        setSyncing(true)
        setSyncStatus(
          'Local intelligence database is empty. Connecting to FDA/openFDA, USDA FSIS, construction feeds, and facility records now.'
        )

        const syncResult = await runOfficialSync()
        nextData = await fetchCoreData()
        setSyncStatus(describeSyncResult(syncResult, nextData))
      }

      applyCoreData(nextData)
    } catch (loadError) {
      setError(loadError.message)
      if (autoSyncEmpty) {
        setSyncStatus(
          'Santera could not complete the first intelligence sync. Check the local Pages/D1 dev server, then use Refresh.'
        )
      }
    } finally {
      setSyncing(false)
      setLoading(false)
    }
  }

  async function refreshIntelligence() {
    setSyncing(true)
    setError('')
    setSyncStatus('Refreshing official FDA, USDA, construction, facility, and daily food-news intelligence...')

    try {
      const syncResult = await runOfficialSync()
      const nextData = await fetchCoreData()
      applyCoreData(nextData)
      setSyncStatus(describeSyncResult(syncResult, nextData))
    } catch (syncError) {
      try {
        const nextData = await fetchCoreData()
        applyCoreData(nextData)
        setSyncStatus(`D1 sync did not complete, but live official sources loaded: ${describeLoadedData(nextData)}.`)
      } catch (fallbackError) {
        setError(`${syncError.message}; live fallback also failed: ${fallbackError.message}`)
        setSyncStatus('Refresh did not complete. Santera kept the last loaded dataset on screen.')
      }
    } finally {
      setSyncing(false)
    }
  }

  useEffect(() => {
    loadData({ autoSyncEmpty: true })
  }, [])

  useEffect(() => {
    let pendingG = false
    let timer

    function onKeyDown(event) {
      const target = event.target
      const typing = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setProductivityOpen(true)
        return
      }

      if (event.key === 'Escape') {
        setProductivityOpen(false)
        return
      }

      if (typing || event.ctrlKey || event.metaKey || event.altKey) return

      const key = event.key.toLowerCase()
      if (pendingG) {
        const destinations = {
          f: 'facilities',
          t: 'route',
          r: 'recalls',
          c: 'construction',
          d: 'dashboard',
          m: 'map',
          p: 'crm',
        }
        if (destinations[key]) {
          event.preventDefault()
          setView(destinations[key])
        }
        pendingG = false
        clearTimeout(timer)
        return
      }

      if (key === 'g') {
        pendingG = true
        timer = setTimeout(() => { pendingG = false }, 900)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => { window.removeEventListener('keydown', onKeyDown); clearTimeout(timer) }
  }, [])

  const pageTitle = {
    dashboard: 'Today',
    actions: 'Signal-to-Action Command Center',
    ai: 'Santera AI Workstation',
    planner: 'Company Planner',
    mission: 'Mission Control',
    recalls: 'Recall & NR Intelligence',
    construction: 'Expansion Intelligence',
    facilities: 'Facility Database',
    map: 'GIS Opportunity Map',
    territories: 'Territory Command',
    crm: 'CRM Opportunity Engine',
    calendar: 'Calendar Command',
    integrations: 'Integration Center',
    industry: 'Industry Intelligence',
    route: 'Route Center',
    admin: 'Team & Admin',
    setup: 'Company Setup',
    access: 'Access & Security',
    documents: 'Controlled Document Center',
    fsqa: 'FSQA Command Center',
    collaboration: 'Team & Admin',
    automation: 'Sanitation Operating System',
    reports: 'Data & License',
  }[view]

  return (
    <>
      <AppShell
        view={view}
        setView={nextView => {
          setView(nextView)
          setSearch('')
        }}
        title={pageTitle}
        eyebrow="SANTERA ENTERPRISE"
        search={search}
        setSearch={setSearch}
        onRefresh={refreshIntelligence}
        refreshing={syncing}
        sourceStatus={sourceStatus}
        routeCount={routeFacilities.length}
        facilityCount={facilities.length}
      >
        {error && <div className="error-banner">{error}</div>}
        {syncStatus && <div className="sync-banner">{syncStatus}</div>}

        {loading ? (
          <div className="loading-panel">
            Loading Santera intelligence…
          </div>
        ) : (
          <>
            {view === 'dashboard' && (
              <ExecutiveCommandCenterPage
                recalls={recalls}
                projects={projects}
                facilities={facilities}
                foodNews={foodNews}
                sourceStatus={sourceStatus}
                onNavigate={setView}
                onOpenFacility={setSelectedFacility}
                onOpenSanitationModule={openSanitationModule}
                onSync={refreshIntelligence}
              />
            )}

            {view === 'actions' && (
              <ActionCenterPage
                recalls={recalls}
                projects={projects}
                onNavigate={setView}
                onSelectFacility={setSelectedFacility}
              />
            )}

            {view === 'ai' && (
              <SanteraAIWorkstation facilities={facilities} recalls={recalls} projects={projects} onNavigate={setView} />
            )}

            {view === 'planner' && (
              <PlannerPage facilities={facilities} onNavigate={setView} />
            )}

            {view === 'mission' && (
              <MissionControl
                recalls={recalls}
                projects={projects}
                facilities={facilities}
                onNavigate={setView}
                onSelectFacility={setSelectedFacility}
              />
            )}

            {view === 'recalls' && (
              <RecallPage recalls={recalls} facilities={facilities} search={search} />
            )}

            {view === 'construction' && (
              <ExpansionIntelligencePage
                projects={projects}
                search={search}
                onCreateOpportunity={() => setView('crm')}
              />
            )}

            {view === 'facilities' && (
  <>
    <GeocodingPanel />

    <FacilitiesPage
      facilities={facilities}
      search={search}
      onSelectFacility={setSelectedFacility}
    />
  </>
)}

            {view === 'map' && (
              <FacilityMap
                onOpenFacility={setSelectedFacility}
                onAddToRoute={addRouteFacility}
                routeFacilities={routeFacilities}
                recalls={recalls}
                projects={projects}
              />
            )}

            {view === 'territories' && (
              <TerritoryMap
                facilities={facilities}
                recalls={recalls}
                projects={projects}
                onSelectFacility={setSelectedFacility}
                onSelectRecall={recall => {
                  setSearch(recall.firm || recall.firm_name || '')
                  setView('recalls')
                }}
                onSelectProject={project => {
                  setSearch(project.title || '')
                  setView('construction')
                }}
                onAddToRoute={addRouteFacility}
                routeFacilities={routeFacilities}
              />
            )}

            {view === 'crm' && (
              <CRMPage
                facilities={facilities}
                recalls={recalls}
                projects={projects}
                onSelectFacility={setSelectedFacility}
                onNavigate={setView}
              />
            )}

            {view === 'calendar' && (
              <CalendarCenterPage
                facilities={facilities}
                recalls={recalls}
                projects={projects}
                routeFacilities={routeFacilities}
                onNavigate={setView}
              />
            )}

            {view === 'integrations' && (
              <IntegrationCenterPage onNavigate={setView} />
            )}

            {view === 'industry' && (
              <IndustryIntelligencePage
                recalls={recalls}
                projects={projects}
                facilities={facilities}
                foodNews={foodNews}
                onNavigate={setView}
                onSync={refreshIntelligence}
              />
            )}

            {view === 'route' && (
              <RoutePlanner
                facilities={facilities}
                routeFacilities={routeFacilities}
                onAddFacility={addRouteFacility}
                onRemoveFacility={removeRouteFacility}
                onClearRoute={clearRoute}
                onSelectFacility={setSelectedFacility}
              />
            )}

            {(view === 'admin' || view === 'collaboration') && (
              <CollaborationPage facilities={facilities} />
            )}

            {view === 'setup' && (
              <CompanySetupPage />
            )}

            {view === 'access' && (
              <AccessSecurityPage />
            )}

            {view === 'documents' && (
              <ControlledDocumentsPage />
            )}

            {view === 'fsqa' && (
              <FSQACommandCenterPage onNavigate={setView} />
            )}

            {view === 'automation' && (
              <AutomationPage initialModule={sosInitialModule} onNavigate={setView} />
            )}

            {view === 'reports' && (
              <DataGovernancePage />
            )}

          </>
        )}
      </AppShell>

      <ProductivityCenter
        open={productivityOpen}
        onClose={() => setProductivityOpen(false)}
        onNavigate={nextView => { setView(nextView); setSearch('') }}
        onSelectFacility={facility => { setSelectedFacility(facility); setView('facilities') }}
        facilities={facilities}
        recalls={recalls}
        projects={projects}
        currentSearch={search}
        onApplySearch={setSearch}
      />

      <SanteraCopilot
        facilities={facilities}
        recalls={recalls}
        projects={projects}
        onNavigate={nextView => { setView(nextView); setSearch('') }}
        onSelectFacility={facility => { setSelectedFacility(facility); setView('facilities') }}
      />

      {selectedFacility && (
        <FacilityDrawer
          facility={selectedFacility}
          recalls={recalls}
          projects={projects}
          onClose={() => setSelectedFacility(null)}
          onAddToRoute={addRouteFacility}
          onRemoveFromRoute={removeRouteFacility}
          onFacilityUpdated={updated => {
            setFacilities(current => current.map(item => String(item.id) === String(updated.id) ? { ...item, ...updated } : item))
            setSelectedFacility(current => current && String(current.id) === String(updated.id) ? { ...current, ...updated } : current)
          }}
          isInRoute={routeFacilities.some(
            item =>
              String(item.id) === String(selectedFacility.id)
          )}
        />
      )}
    </>
  )
}
