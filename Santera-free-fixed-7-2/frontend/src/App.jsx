import { useEffect, useMemo, useState } from 'react'
import './App.css'
import FacilityDrawer from './components/FacilityDrawer'
import FacilityMap from './components/FacilityMap'
import RoutePlanner from './components/RoutePlanner'
import GeocodingPanel from './components/GeocodingPanel'
import CollaborationPage from './components/CollaborationPage'
import AutomationPage from './components/AutomationPage'
import { Button, ThemeToggle } from './components/ui'
import ProductivityCenter from './components/ProductivityCenter'

const priorityRank = { Critical: 4, High: 3, Medium: 2, Low: 1 }
const views = {
  dashboard: 'Intelligence Overview', recalls: 'Recall Intelligence', construction: 'Construction Intelligence',
  facilities: 'Facility Database', map: 'Facility Map', route: 'Route Planner', collaboration: 'Enterprise Collaboration',
  automation: 'Automation & Grounded AI',
}

function text(value) { return String(value || '').trim() }
function normalized(value) { return text(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() }
function formatDate(value) {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return 'Date unavailable'
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}
function daysAgo(value) {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) return null
  return Math.max(0, Math.floor((Date.now() - date.getTime()) / 86400000))
}
function locationOf(item) { return [item.city, item.state].filter(Boolean).join(', ') || 'Location unavailable' }
function hasCoordinates(item) { return Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lng)) }
function scoreTone(score) { return score >= 85 ? 'Critical' : score >= 70 ? 'High' : score >= 50 ? 'Medium' : 'Low' }
function matchesSearch(item, query) { return !query || JSON.stringify(item).toLowerCase().includes(query.toLowerCase()) }

function normalizeRecall(row) {
  return {
    id: row.id, source: row.source || 'FDA', firm: row.firm_name || row.facility_name || row.company || 'Unknown facility',
    city: row.city || '', state: row.state || '', date: row.report_date || row.published_date || row.date || '',
    classification: row.classification || 'Unclassified', product: row.product || row.title || 'Food product',
    reason: row.reason || row.description || '', score: Number(row.score || 50), priority: row.priority || 'Medium',
    url: row.source_url || '#',
  }
}
function normalizeProject(row) {
  return {
    id: row.id, title: row.title || 'Construction project', description: row.description || '',
    date: row.project_date || row.date || '', stage: row.stage || 'Project Intelligence',
    source: row.source_name || row.source || 'Public source', score: Number(row.score || 50),
    priority: row.priority || 'Medium', url: row.source_url || row.link || '#', city: row.city || '', state: row.state || '',
  }
}
function sortPriority(items) {
  return [...items].sort((a, b) => (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0)
    || Number(b.score || 0) - Number(a.score || 0)
    || String(b.date || '').localeCompare(String(a.date || '')))
}
function dedupe(items, keyBuilder) {
  const map = new Map()
  for (const item of items) {
    const key = keyBuilder(item)
    if (!key) continue
    const current = map.get(key)
    if (!current || sortPriority([item, current])[0] === item) map.set(key, item)
  }
  return [...map.values()]
}
function dedupeRecalls(items) {
  return dedupe(items, item => [normalized(item.firm), normalized(item.product), text(item.date).slice(0, 10)].join('|'))
}
function dedupeProjects(items) {
  return dedupe(items, item => [normalized(item.title).replace(/\b(news|magazine|report)\b/g, ''), text(item.date).slice(0, 10)].join('|'))
}
function groupRecallFacilities(items) {
  const grouped = new Map()
  for (const item of items) {
    const key = normalized(item.firm)
    if (!key) continue
    const current = grouped.get(key)
    grouped.set(key, current ? { ...sortPriority([current, item])[0], recallCount: current.recallCount + 1 } : { ...item, recallCount: 1 })
  }
  return sortPriority([...grouped.values()])
}

function PriorityBadge({ priority, score }) {
  const tone = priority || scoreTone(Number(score || 0))
  return <span className={`priority-badge ${tone}`}>{score ?? tone}</span>
}
function EmptyState({ title, detail }) {
  return <div className="empty-state"><strong>{title}</strong><p>{detail}</p></div>
}
function Sidebar({ view, setView }) {
  const navigation = [
    ['dashboard', 'Overview'], ['recalls', 'Recall Intelligence'], ['construction', 'Construction'], ['facilities', 'Facilities'],
    ['map', 'Facility Map'], ['route', 'Route Planner'], ['collaboration', 'Team & Admin'], ['automation', 'Automation & AI'],
  ]
  return <aside className="sidebar">
    <div className="brand"><div className="brand-mark">S</div><div><strong>Santera</strong><small>Facility Intelligence</small></div></div>
    <nav>{navigation.map(([id, label]) => <button key={id} className={view === id ? 'nav active' : 'nav'} onClick={() => setView(id)}>{label}</button>)}</nav>
    <div className="database-status"><span className="status-dot" />Cloudflare D1 connected</div>
  </aside>
}

function MiniBar({ label, value, max }) {
  return <div className="mini-bar"><div><span>{label}</span><strong>{value}</strong></div><i><b style={{ width: `${max ? Math.max(3, (value / max) * 100) : 0}%` }} /></i></div>
}

function Dashboard({ recalls, projects, facilities, onNavigate }) {
  const groupedRecalls = useMemo(() => groupRecallFacilities(recalls), [recalls])
  const recentRecalls = recalls.filter(item => (daysAgo(item.date) ?? 9999) <= 30)
  const criticalSignals = recalls.filter(item => item.priority === 'Critical').length + projects.filter(item => item.priority === 'Critical').length
  const mappedFacilities = facilities.filter(hasCoordinates).length
  const contactable = facilities.filter(item => item.phone || (item.contacts || []).length).length
  const topOpportunities = useMemo(() => sortPriority([
    ...groupedRecalls.map(item => ({ ...item, type: 'recall', displayName: item.firm })),
    ...projects.map(item => ({ ...item, type: 'project', displayName: item.title })),
  ]).slice(0, 8), [groupedRecalls, projects])
  const priorities = ['Critical', 'High', 'Medium', 'Low'].map(label => ({ label, value: [...recalls, ...projects].filter(item => item.priority === label).length }))
  const maxPriority = Math.max(1, ...priorities.map(item => item.value))
  const states = Object.entries(facilities.reduce((acc, item) => { const state = text(item.state).toUpperCase(); if (state) acc[state] = (acc[state] || 0) + 1; return acc }, {}))
    .sort((a, b) => b[1] - a[1]).slice(0, 6)
  const maxState = Math.max(1, ...states.map(([, value]) => value))

  return <>
    <section className="hero executive-hero">
      <div><p className="eyebrow">SANTERA PRIORITY ENGINE · BUILD 16.3</p><h2>Turn food-manufacturing signals into a focused pursuit list.</h2>
        <p className="hero-copy">Live recall intelligence, construction signals, facility records, contact readiness, and route planning in one operating workspace.</p>
        <div className="hero-actions"><button className="primary-button" onClick={() => onNavigate('recalls')}>Review urgent signals</button><button className="secondary-button" onClick={() => onNavigate('map')}>Open territory map</button></div>
      </div>
      <div className="score-ring"><strong>{topOpportunities[0]?.score || '--'}</strong><span>Top opportunity</span></div>
    </section>

    <section className="metrics">
      <article><span>Critical signals</span><strong>{criticalSignals}</strong><small>Recall and construction urgency</small></article>
      <article><span>New recalls · 30 days</span><strong>{recentRecalls.length}</strong><small>{groupedRecalls.length} unique recall prospects</small></article>
      <article><span>Map-ready facilities</span><strong>{mappedFacilities}</strong><small>{facilities.length ? Math.round(mappedFacilities / facilities.length * 100) : 0}% geocoded</small></article>
      <article><span>Contact-ready facilities</span><strong>{contactable}</strong><small>Phone or saved contact available</small></article>
    </section>

    <section className="dashboard-grid executive-grid">
      <article className="panel span-two"><div className="panel-heading"><div><p className="eyebrow">TODAY'S PURSUIT LIST</p><h3>Top opportunities</h3></div><button className="text-button" onClick={() => onNavigate('facilities')}>Open facility database →</button></div>
        <div className="opportunity-list">{topOpportunities.length ? topOpportunities.map(item => <div className="opportunity-row" key={`${item.type}-${item.id}`}>
          <div><strong>{item.displayName}</strong><small>{formatDate(item.date)} · {item.type === 'recall' ? `${item.source} recall signal` : item.stage}</small>{item.type === 'recall' && item.recallCount > 1 && <small className="grouped-label">{item.recallCount} recall records grouped</small>}</div>
          <div className="row-meta"><span>{item.type === 'recall' ? locationOf(item) : item.source}</span><PriorityBadge priority={item.priority} score={item.score} /></div>
        </div>) : <EmptyState title="No opportunity records yet" detail="Run Refresh intelligence to load the latest sources." />}</div>
      </article>
      <article className="panel"><div className="panel-heading"><div><p className="eyebrow">SIGNAL MIX</p><h3>Priority distribution</h3></div></div>{priorities.map(item => <MiniBar key={item.label} label={item.label} value={item.value} max={maxPriority} />)}</article>
      <article className="panel"><div className="panel-heading"><div><p className="eyebrow">TERRITORY COVERAGE</p><h3>Largest facility states</h3></div></div>{states.length ? states.map(([state, value]) => <MiniBar key={state} label={state} value={value} max={maxState} />) : <EmptyState title="No state data" detail="Geocoded facility records will populate this panel." />}</article>
      <article className="panel"><div className="panel-heading"><div><p className="eyebrow">DATA READINESS</p><h3>Database quality</h3></div></div>
        <div className="quality-grid"><div><strong>{facilities.filter(item => item.phone).length}</strong><span>Plant phones</span></div><div><strong>{facilities.reduce((n, item) => n + (item.contacts || []).length, 0)}</strong><span>Saved contacts</span></div><div><strong>{facilities.filter(item => item.address && item.city && item.state).length}</strong><span>Complete addresses</span></div><div><strong>{projects.length}</strong><span>Growth signals</span></div></div>
      </article>
    </section>
  </>
}

function RecallPage({ recalls, search }) {
  const [source, setSource] = useState('all'); const [priority, setPriority] = useState('all'); const [viewMode, setViewMode] = useState('facilities'); const [sort, setSort] = useState('priority')
  const filteredRecords = useMemo(() => {
    const list = recalls.filter(item => (source === 'all' || item.source === source) && (priority === 'all' || item.priority === priority) && matchesSearch(item, search))
    return sort === 'newest' ? [...list].sort((a, b) => String(b.date).localeCompare(String(a.date))) : sortPriority(list)
  }, [recalls, source, priority, search, sort])
  const displayedItems = viewMode === 'facilities' ? groupRecallFacilities(filteredRecords) : filteredRecords
  return <><div className="section-summary"><div><strong>{displayedItems.length}</strong><span>{viewMode === 'facilities' ? 'unique facilities' : 'recall records'}</span></div><p>Duplicate records are normalized by facility, product, and report date before display.</p></div>
    <div className="toolbar"><select value={source} onChange={e => setSource(e.target.value)}><option value="all">All sources</option><option value="FDA">FDA</option><option value="USDA">USDA</option></select><select value={priority} onChange={e => setPriority(e.target.value)}><option value="all">All priorities</option>{Object.keys(priorityRank).map(item => <option key={item}>{item}</option>)}</select><select value={viewMode} onChange={e => setViewMode(e.target.value)}><option value="facilities">Group by facility</option><option value="records">Every recall record</option></select><select value={sort} onChange={e => setSort(e.target.value)}><option value="priority">Priority then newest</option><option value="newest">Newest first</option></select></div>
    {displayedItems.length ? <section className="card-grid">{displayedItems.map(item => <article className="intelligence-card" key={viewMode === 'facilities' ? `${item.source}-${item.firm}` : item.id}><div className="card-header"><span className="source-chip">{item.source} · {item.classification}</span><PriorityBadge priority={item.priority} score={item.score} /></div><h3>{item.firm}</h3>{item.recallCount > 1 && <p className="grouped-label">{item.recallCount} recall records grouped</p>}<p>{item.product}</p><p className="reason"><strong>Latest reason:</strong> {item.reason || 'Reason unavailable'}</p><div className="card-footer"><span>{locationOf(item)}</span><span>{formatDate(item.date)}</span></div><a className="secondary-button" href={item.url} target="_blank" rel="noreferrer">Official source</a></article>)}</section> : <EmptyState title="No recall results" detail="Adjust the filters or clear the workspace search." />}
  </>
}

function ConstructionPage({ projects, search }) {
  const [stage, setStage] = useState('all'); const [sort, setSort] = useState('priority')
  const stages = [...new Set(projects.map(item => item.stage).filter(Boolean))].sort()
  const filtered = useMemo(() => {
    const list = projects.filter(item => (stage === 'all' || item.stage === stage) && matchesSearch(item, search))
    return sort === 'newest' ? [...list].sort((a, b) => String(b.date).localeCompare(String(a.date))) : sortPriority(list)
  }, [projects, search, stage, sort])
  return <><div className="section-summary"><div><strong>{filtered.length}</strong><span>growth signals</span></div><p>Expansion, construction, opening, and capital-project intelligence ranked for sanitation demand.</p></div><div className="toolbar"><select value={stage} onChange={e => setStage(e.target.value)}><option value="all">All stages</option>{stages.map(item => <option key={item}>{item}</option>)}</select><select value={sort} onChange={e => setSort(e.target.value)}><option value="priority">Priority then newest</option><option value="newest">Newest first</option></select></div>
    {filtered.length ? <section className="card-grid">{filtered.map(item => <article className="intelligence-card" key={item.id}><div className="card-header"><span className="source-chip">{item.stage}</span><PriorityBadge priority={item.priority} score={item.score} /></div><h3>{item.title}</h3><p>{item.description || 'Project details are available from the public source.'}</p><div className="card-footer"><span>{item.source}</span><span>{formatDate(item.date)}</span></div><a className="secondary-button" href={item.url} target="_blank" rel="noreferrer">Open source</a></article>)}</section> : <EmptyState title="No construction results" detail="Adjust the stage filter or clear the workspace search." />}
  </>
}

function FacilitiesPage({ facilities, search, onSelectFacility }) {
  const [priority, setPriority] = useState('all'); const [readiness, setReadiness] = useState('all')
  const filtered = facilities.filter(item => matchesSearch(item, search) && (priority === 'all' || item.priority === priority) && (readiness === 'all' || (readiness === 'mapped' ? hasCoordinates(item) : Boolean(item.phone || (item.contacts || []).length))))
  return <><div className="section-summary"><div><strong>{filtered.length}</strong><span>facility records</span></div><p>Click a facility to open contacts, visits, tasks, notes, timeline, and opportunity scoring.</p></div><div className="toolbar"><select value={priority} onChange={e => setPriority(e.target.value)}><option value="all">All priorities</option>{Object.keys(priorityRank).map(item => <option key={item}>{item}</option>)}</select><select value={readiness} onChange={e => setReadiness(e.target.value)}><option value="all">All readiness</option><option value="mapped">Map ready</option><option value="contactable">Contact ready</option></select></div>
    {filtered.length ? <section className="card-grid">{filtered.map(item => <article className="intelligence-card clickable-card" key={item.id} onClick={() => onSelectFacility(item)} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && onSelectFacility(item)} role="button" tabIndex={0}><div className="card-header"><span className="source-chip">{item.status || 'Prospect'}</span><PriorityBadge priority={item.priority || 'Medium'} /></div><h3>{item.name}</h3><p>{item.parent || 'Independent / unknown parent'}</p><p>{[item.address, item.city, item.state].filter(Boolean).join(', ') || 'Address not yet verified'}</p><div className="readiness-row"><span className={hasCoordinates(item) ? 'ready' : ''}>{hasCoordinates(item) ? 'Map ready' : 'Needs geocode'}</span><span className={item.phone || (item.contacts || []).length ? 'ready' : ''}>{item.phone || (item.contacts || []).length ? 'Contact ready' : 'Needs contact'}</span></div><div className="card-footer"><span>{(item.contacts || []).length} contacts</span><span>{item.phone || 'No plant phone'}</span></div></article>)}</section> : <EmptyState title="No facility results" detail="Adjust the filters, clear the search, or run geocoding." />}
  </>
}

export default function App() {
  const [view, setView] = useState('dashboard'); const [search, setSearch] = useState(''); const [recalls, setRecalls] = useState([]); const [projects, setProjects] = useState([]); const [facilities, setFacilities] = useState([]); const [routeFacilities, setRouteFacilities] = useState([]); const [loading, setLoading] = useState(true); const [syncing, setSyncing] = useState(false); const [error, setError] = useState(''); const [lastLoaded, setLastLoaded] = useState(null); const [selectedFacility, setSelectedFacility] = useState(null); const [productivityOpen, setProductivityOpen] = useState(false)
  function addRouteFacility(facility) { if (facility) setRouteFacilities(current => current.some(item => String(item.id) === String(facility.id)) ? current : [...current, facility]) }
  function removeRouteFacility(value) { const id = typeof value === 'object' ? value?.id : value; setRouteFacilities(current => current.filter(item => String(item.id) !== String(id))) }
  async function fetchJSON(url) { const response = await fetch(url); if (!response.ok) throw new Error(`${url}: ${response.status}`); const type = response.headers.get('content-type') || ''; if (!type.includes('application/json')) throw new Error(`${url} did not return JSON`); return response.json() }
  async function loadData() {
    setLoading(true); setError('')
    try {
      const [recallData, projectData, facilityData] = await Promise.all([fetchJSON('/api/recalls'), fetchJSON('/api/projects'), fetchJSON('/api/facilities')])
      setRecalls(sortPriority(dedupeRecalls((recallData.results || []).map(normalizeRecall))))
      setProjects(sortPriority(dedupeProjects((projectData.results || []).map(normalizeProject))))
      setFacilities(facilityData.facilities || []); setLastLoaded(new Date())
    } catch (err) { setError(`${err.message}. Confirm Wrangler is running on port 8790 and the Vite proxy is active.`) } finally { setLoading(false) }
  }
  async function refreshIntelligence() { setSyncing(true); setError(''); try { await fetchJSON(`/api/sync?force=1&t=${Date.now()}`); await loadData() } catch (err) { setError(err.message) } finally { setSyncing(false) } }
  useEffect(() => { loadData() }, [])
  useEffect(() => {
    let pendingG = false; let timer
    function onKeyDown(event) {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target?.tagName) || event.target?.isContentEditable
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setProductivityOpen(true); return }
      if (event.key === 'Escape') { setProductivityOpen(false); return }
      if (typing || event.ctrlKey || event.metaKey || event.altKey) return
      const key = event.key.toLowerCase(); if (pendingG) { const destinations = { f: 'facilities', t: 'route', r: 'recalls', c: 'construction', d: 'dashboard', m: 'map' }; if (destinations[key]) { event.preventDefault(); setView(destinations[key]) } pendingG = false; clearTimeout(timer); return }
      if (key === 'g') { pendingG = true; timer = setTimeout(() => { pendingG = false }, 900) }
    }
    window.addEventListener('keydown', onKeyDown); return () => { window.removeEventListener('keydown', onKeyDown); clearTimeout(timer) }
  }, [])

  return <div className="app-shell"><Sidebar view={view} setView={setView} /><main>
    <header className="topbar"><div><p className="eyebrow">FOOD MANUFACTURING PROSPECTING</p><h1>{views[view]}</h1>{lastLoaded && <small className="last-loaded">Updated {lastLoaded.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small>}</div><div className="top-actions"><button className="command-trigger" type="button" onClick={() => setProductivityOpen(true)}><span>Search or run a command</span><kbd>⌘K</kbd></button><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Filter this workspace..." /><Button className="primary-button" onClick={refreshIntelligence} disabled={syncing}>{syncing ? 'Synchronizing…' : 'Refresh intelligence'}</Button><ThemeToggle /></div></header>
    {error && <div className="error-banner"><strong>Santera could not load all intelligence.</strong><span>{error}</span><button onClick={loadData}>Retry</button></div>}
    {loading ? <div className="loading-panel"><span className="loading-dot" />Loading Santera intelligence…</div> : <>
      {view === 'dashboard' && <Dashboard recalls={recalls} projects={projects} facilities={facilities} onNavigate={setView} />}
      {view === 'recalls' && <RecallPage recalls={recalls} search={search} />}
      {view === 'construction' && <ConstructionPage projects={projects} search={search} />}
      {view === 'facilities' && <><GeocodingPanel /><FacilitiesPage facilities={facilities} search={search} onSelectFacility={setSelectedFacility} /></>}
      {view === 'map' && <FacilityMap onOpenFacility={setSelectedFacility} onAddToRoute={addRouteFacility} routeFacilities={routeFacilities} />}
      {view === 'route' && <RoutePlanner facilities={facilities} routeFacilities={routeFacilities} onAddFacility={addRouteFacility} onRemoveFacility={removeRouteFacility} onClearRoute={() => setRouteFacilities([])} onSelectFacility={setSelectedFacility} />}
      {view === 'collaboration' && <CollaborationPage facilities={facilities} />}{view === 'automation' && <AutomationPage />}
    </>}
  </main><ProductivityCenter open={productivityOpen} onClose={() => setProductivityOpen(false)} onNavigate={next => { setView(next); setSearch('') }} onSelectFacility={facility => { setSelectedFacility(facility); setView('facilities') }} facilities={facilities} recalls={recalls} projects={projects} currentSearch={search} onApplySearch={setSearch} />
    {selectedFacility && <FacilityDrawer facility={selectedFacility} recalls={recalls} projects={projects} onClose={() => setSelectedFacility(null)} onAddToRoute={addRouteFacility} onRemoveFromRoute={removeRouteFacility} isInRoute={routeFacilities.some(item => String(item.id) === String(selectedFacility.id))} />}
  </div>
}
