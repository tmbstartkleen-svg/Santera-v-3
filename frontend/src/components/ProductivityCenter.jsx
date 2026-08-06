import { useEffect, useMemo, useRef, useState } from 'react'
import './ProductivityCenter.css'

const NAVIGATION = [
  ['dashboard', 'Executive Command'],
  ['mission', 'Mission Control'],
  ['map', 'GIS Opportunity Map'],
  ['territories', 'Territory Command'],
  ['crm', 'CRM Opportunity Engine'],
  ['calendar', 'Calendar Command'],
  ['integrations', 'Integration Center'],
  ['recalls', 'Recall Intelligence'],
  ['construction', 'Expansion Intelligence'],
  ['facilities', 'Facilities'],
  ['route', 'Route Center'],
  ['admin', 'Team & Admin'],
  ['automation', 'Sanitation OS'],
  ['reports', 'Data & License'],
]

const BUILT_IN_SEARCHES = [
  { id: 'critical', name: 'Critical opportunities', query: 'Critical', view: 'recalls' },
  { id: 'high', name: 'High-priority opportunities', query: 'High', view: 'dashboard' },
  { id: 'recalls', name: 'Recent recall prospects', query: 'recall', view: 'recalls' },
  { id: 'construction', name: 'Construction opportunities', query: 'construction', view: 'construction' },
  { id: 'territories', name: 'Territory opportunities', query: '', view: 'territories' },
  { id: 'microsoft', name: 'Microsoft integrations', query: '', view: 'integrations' },
]

function text(value) {
  return String(value || '').trim()
}

function facilityName(facility) {
  return text(facility.name || facility.facility_name || facility.company || facility.legal_name) || 'Unnamed facility'
}

function facilityLocation(facility) {
  return [facility.city, facility.state].filter(Boolean).join(', ') || text(facility.address) || 'Location unavailable'
}

export default function ProductivityCenter({
  open,
  onClose,
  onNavigate,
  onSelectFacility,
  facilities = [],
  recalls = [],
  projects = [],
  currentSearch = '',
  onApplySearch,
}) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [savedSearches, setSavedSearches] = useState(() => {
    try { return JSON.parse(localStorage.getItem('santera-saved-searches') || '[]') } catch { return [] }
  })
  const inputRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActiveIndex(0)
    requestAnimationFrame(() => inputRef.current?.focus())
  }, [open])

  useEffect(() => {
    localStorage.setItem('santera-saved-searches', JSON.stringify(savedSearches))
  }, [savedSearches])

  const results = useMemo(() => {
    const q = query.toLowerCase().trim()
    const commands = NAVIGATION.map(([view, label]) => ({
      key: `nav-${view}`,
      group: 'Navigate',
      title: label,
      subtitle: `Open ${label}`,
      run: () => onNavigate(view),
    }))

    const quickActions = [
      { key: 'action-refresh-search', group: 'Quick actions', title: 'Search current workspace', subtitle: currentSearch ? `Current filter: ${currentSearch}` : 'Move focus to the workspace search', run: () => onApplySearch(currentSearch) },
      { key: 'action-new-task', group: 'Quick actions', title: 'Create a follow-up task', subtitle: 'Open Automation & AI', run: () => onNavigate('automation') },
      { key: 'action-team', group: 'Quick actions', title: 'Assign work to a teammate', subtitle: 'Open Team & Admin', run: () => onNavigate('admin') },
      { key: 'action-route', group: 'Quick actions', title: 'Plan a facility route', subtitle: 'Open Route Planner', run: () => onNavigate('route') },
      { key: 'action-calendar', group: 'Quick actions', title: 'Export calendar to Apple or Outlook', subtitle: 'Open Calendar Command', run: () => onNavigate('calendar') },
      { key: 'action-crm', group: 'Quick actions', title: 'Open territory CRM', subtitle: 'Open CRM Opportunity Engine', run: () => onNavigate('crm') },
    ]

    const facilityResults = facilities.slice(0, 500).map(facility => ({
      key: `facility-${facility.id}`,
      group: 'Facilities',
      title: facilityName(facility),
      subtitle: facilityLocation(facility),
      searchText: `${facilityName(facility)} ${facilityLocation(facility)} ${text(facility.industry)} ${text(facility.status)}`,
      run: () => onSelectFacility(facility),
    }))

    const recallResults = recalls.slice(0, 200).map(recall => ({
      key: `recall-${recall.id}`,
      group: 'Recalls',
      title: text(recall.firm) || 'Recall record',
      subtitle: [recall.product, recall.classification].filter(Boolean).join(' · '),
      searchText: `${recall.firm} ${recall.product} ${recall.reason} ${recall.classification} ${recall.city} ${recall.state}`,
      run: () => { onNavigate('recalls'); onApplySearch(text(recall.firm)) },
    }))

    const projectResults = projects.slice(0, 200).map(project => ({
      key: `project-${project.id}`,
      group: 'Construction',
      title: text(project.title) || 'Construction project',
      subtitle: [project.stage, project.source].filter(Boolean).join(' · '),
      searchText: `${project.title} ${project.description} ${project.stage} ${project.source}`,
      run: () => { onNavigate('construction'); onApplySearch(text(project.title)) },
    }))

    const searchResults = [...BUILT_IN_SEARCHES, ...savedSearches].map(search => ({
      key: `search-${search.id}`,
      group: search.userCreated ? 'Saved searches' : 'Smart searches',
      title: search.name,
      subtitle: search.query ? `Filter: ${search.query}` : 'Open saved workspace',
      searchText: `${search.name} ${search.query}`,
      run: () => { onNavigate(search.view || 'facilities'); onApplySearch(search.query || '') },
    }))

    const all = [...commands, ...quickActions, ...searchResults, ...facilityResults, ...recallResults, ...projectResults]
    if (!q) return all.slice(0, 30)
    return all.filter(item => `${item.title} ${item.subtitle} ${item.searchText || ''}`.toLowerCase().includes(q)).slice(0, 50)
  }, [query, facilities, recalls, projects, savedSearches, currentSearch, onNavigate, onSelectFacility, onApplySearch])

  useEffect(() => {
    setActiveIndex(index => Math.min(index, Math.max(results.length - 1, 0)))
  }, [results.length])

  if (!open) return null

  function execute(item) {
    item?.run?.()
    onClose()
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex(index => Math.min(index + 1, results.length - 1)) }
    if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex(index => Math.max(index - 1, 0)) }
    if (event.key === 'Enter') { event.preventDefault(); execute(results[activeIndex]) }
    if (event.key === 'Escape') onClose()
  }

  function saveCurrentQuery() {
    const value = query.trim()
    if (!value) return
    const next = { id: `user-${Date.now()}`, name: value, query: value, view: 'facilities', userCreated: true }
    setSavedSearches(current => [next, ...current].slice(0, 12))
  }

  let lastGroup = ''
  return (
    <div className="productivity-backdrop" onMouseDown={onClose}>
      <section className="productivity-center" role="dialog" aria-modal="true" aria-label="Santera command center" onMouseDown={event => event.stopPropagation()}>
        <div className="productivity-search-row">
          <span aria-hidden="true">⌕</span>
          <input ref={inputRef} value={query} onChange={event => { setQuery(event.target.value); setActiveIndex(0) }} onKeyDown={onKeyDown} placeholder="Search facilities, recalls, projects, or run a command…" />
          <kbd>Esc</kbd>
        </div>
        <div className="productivity-results">
          {results.map((item, index) => {
            const heading = item.group !== lastGroup
            lastGroup = item.group
            return (
              <div key={item.key}>
                {heading && <p className="productivity-group">{item.group}</p>}
                <button type="button" className={index === activeIndex ? 'is-active' : ''} onMouseEnter={() => setActiveIndex(index)} onClick={() => execute(item)}>
                  <span><strong>{item.title}</strong><small>{item.subtitle}</small></span>
                  <kbd>↵</kbd>
                </button>
              </div>
            )
          })}
          {!results.length && <div className="productivity-empty"><strong>No matches found</strong><span>Try a company, city, state, or module name.</span></div>}
        </div>
        <footer className="productivity-footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span><span><kbd>Enter</kbd> Open</span>
          {query.trim() && <button type="button" onClick={saveCurrentQuery}>＋ Save “{query.trim()}”</button>}
        </footer>
      </section>
    </div>
  )
}
