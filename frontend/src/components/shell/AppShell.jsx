import { useEffect, useMemo, useState } from 'react'
import './AppShell.css'

const NAV_ITEMS = [
  ['dashboard', 'Today', 'home'],
  ['actions', 'Action Center', 'bolt'],
  ['ai', 'Santera AI', 'spark'],
  ['planner', 'Planner', 'checklist'],
  ['mission', 'Mission Control', 'target'],
  ['map', 'GIS Map', 'map'],
  ['territories', 'Territories', 'layers'],
  ['facilities', 'Plants', 'building'],
  ['crm', 'CRM', 'users'],
  ['calendar', 'Calendar', 'calendar'],
  ['integrations', 'Integrations', 'plug'],
  ['industry', 'Industry Sources', 'book'],
  ['route', 'Route Center', 'route'],
  ['recalls', 'Recall + NR', 'alert'],
  ['construction', 'Expansion Intel', 'factory'],
  ['automation', 'Sanitation OS', 'chart'],
  ['fsqa', 'FSQA Command', 'shield'],
  ['documents', 'Document Center', 'document'],
  ['setup', 'Company Setup', 'building'],
  ['access', 'Access & Security', 'shield'],
  ['admin', 'Team & Admin', 'settings'],
  ['reports', 'Data & License', 'shield'],
]

const PRIMARY_NAV_IDS = ['dashboard', 'actions', 'mission', 'facilities', 'crm', 'planner']

const NAV_GROUPS = [
  ['Command', ['dashboard', 'actions', 'mission', 'ai', 'planner']],
  ['Growth', ['crm', 'territories', 'map', 'route', 'construction']],
  ['Operations', ['facilities', 'recalls', 'automation', 'fsqa', 'documents', 'calendar']],
  ['Organization', ['setup', 'access', 'admin', 'integrations', 'industry', 'reports']],
]

function Icon({ name, size = 18 }) {
  const paths = {
    home: <><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9 21v-7h6v7"/></>,
    factory: <><path d="M3 21V10l6 3V9l6 3V5l6 3v13Z"/><path d="M7 21v-4h3v4M14 17h3M14 13h3"/></>,
    map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z"/><path d="M9 3v15M15 6v15"/></>,
    building: <><path d="M4 21V5l8-3v19M12 8h8v13M7 8h2M7 12h2M7 16h2M15 11h2M15 15h2"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    route: <><circle cx="6" cy="19" r="3"/><circle cx="18" cy="5" r="3"/><path d="M6 16V8a3 3 0 0 1 3-3h6"/><path d="m15 13 3 3 3-3"/></>,
    layers: <><path d="m12 2 9 5-9 5-9-5Z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/></>,
    alert: <><path d="M10.3 2.9 1.8 17a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 2.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></>,
    chart: <><path d="M3 3v18h18"/><path d="m7 16 4-5 4 3 5-7"/></>,
    document: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>,
    calendar: <><path d="M8 2v4M16 2v4M3 10h18"/><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/></>,
    plug: <><path d="M12 22v-5M9 8V2M15 8V2M7 8h10v4a5 5 0 0 1-10 0Z"/><path d="M12 17a5 5 0 0 0 5-5"/></>,
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-5"/></>,
    target: <><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></>,
    bolt: <><path d="m13 2-9 12h7l-1 8 9-12h-7Z"/></>,
    spark: <><path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6Z"/><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9Z"/></>,
    checklist: <><path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/></>,
    book: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H21"/><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H21v20H6.5A2.5 2.5 0 0 1 4 19.5Z"/><path d="M8 7h9M8 11h7"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V21h-4v-.09A1.7 1.7 0 0 0 9 19.35a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.63 15 1.7 1.7 0 0 0 3.07 14H3v-4h.09A1.7 1.7 0 0 0 4.65 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.63 1.7 1.7 0 0 0 10 3.07V3h4v.09A1.7 1.7 0 0 0 15 4.65a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.37 9 1.7 1.7 0 0 0 20.93 10H21v4h-.09A1.7 1.7 0 0 0 19.4 15Z"/></>,
    apps: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    search: <><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
    close: <><path d="m6 6 12 12M18 6 6 18"/></>,
  }

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name] || paths.home}
    </svg>
  )
}

function AppLauncher({ open, onClose, onNavigate }) {
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  if (!open) return null

  const normalizedQuery = query.trim().toLowerCase()

  return (
    <div className="cc-launcher-backdrop" onMouseDown={onClose}>
      <section className="cc-launcher" role="dialog" aria-modal="true" aria-label="Santera workspace launcher" onMouseDown={event => event.stopPropagation()}>
        <header className="cc-launcher__header">
          <div>
            <p>SANTERA OS</p>
            <h2>Workspace launcher</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close workspace launcher"><Icon name="close" /></button>
        </header>
        <label className="cc-launcher__search">
          <Icon name="search" />
          <input autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder="Find a workspace…" />
        </label>
        <div className="cc-launcher__groups">
          {NAV_GROUPS.map(([group, ids]) => {
            const items = ids
              .map(id => NAV_ITEMS.find(item => item[0] === id))
              .filter(item => item && (!normalizedQuery || item[1].toLowerCase().includes(normalizedQuery)))
            if (!items.length) return null
            return (
              <section className="cc-launcher__group" key={group}>
                <h3>{group}</h3>
                <div className="cc-launcher__grid">
                  {items.map(([id, label, icon]) => (
                    <button key={id} type="button" onClick={() => { onNavigate(id); onClose() }}>
                      <span><Icon name={icon} size={21} /></span>
                      <strong>{label}</strong>
                    </button>
                  ))}
                </div>
              </section>
            )
          })}
          {normalizedQuery && !NAV_ITEMS.some(([, label]) => label.toLowerCase().includes(normalizedQuery)) && <p className="cc-launcher__empty">No matching workspace.</p>}
        </div>
      </section>
    </div>
  )
}

function CommandPalette({ open, onClose, onNavigate }) {
  const [query, setQuery] = useState('')
  const commands = useMemo(() => {
    const base = NAV_ITEMS.map(([id, label, icon]) => ({ id, label: `Open ${label}`, icon }))
    return query ? base.filter(item => item.label.toLowerCase().includes(query.toLowerCase())) : base
  }, [query])

  useEffect(() => {
    if (!open) setQuery('')
  }, [open])

  if (!open) return null

  return (
    <div className="cc-command-backdrop" onMouseDown={onClose}>
      <div className="cc-command" role="dialog" aria-modal="true" aria-label="Command palette" onMouseDown={event => event.stopPropagation()}>
        <div className="cc-command__search">
          <Icon name="search" />
          <input autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder="Search commands and modules…" />
          <kbd>Esc</kbd>
        </div>
        <div className="cc-command__list">
          {commands.map(command => (
            <button key={command.id} type="button" onClick={() => { onNavigate(command.id); onClose() }}>
              <Icon name={command.icon} />
              <span>{command.label}</span>
              <kbd>↵</kbd>
            </button>
          ))}
          {!commands.length && <p>No matching commands.</p>}
        </div>
      </div>
    </div>
  )
}

export default function AppShell({
  view,
  setView,
  title,
  eyebrow = 'SANTERA COMMAND CENTER',
  search,
  setSearch,
  onRefresh,
  refreshing = false,
  routeCount = 0,
  children,
  rightPanel,
}) {
  const [collapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)
  const [launcherOpen, setLauncherOpen] = useState(false)
  const primaryItems = NAV_ITEMS.filter(([id]) => PRIMARY_NAV_IDS.includes(id))
  const activeSecondaryItem = PRIMARY_NAV_IDS.includes(view) ? null : NAV_ITEMS.find(([id]) => id === view)

  useEffect(() => {
    function onKeyDown(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen(true)
      }
      if (event.key === 'Escape') {
        setCommandOpen(false)
        setLauncherOpen(false)
        setMobileOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function navigate(nextView) {
    setView(nextView)
    setMobileOpen(false)
  }

  return (
    <div className={`cc-shell ${collapsed ? 'is-collapsed' : ''} ${rightPanel ? 'has-right-panel' : ''}`}>
      <aside className={`cc-sidebar ${mobileOpen ? 'is-mobile-open' : ''}`}>
        <div className="cc-brand">
          <div className="cc-brand__mark">S</div>
          <div className="cc-brand__copy">
            <strong>Santera</strong>
            <span>Command Center</span>
          </div>
          <button className="cc-sidebar__mobile-close" type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><Icon name="close" /></button>
        </div>

        <nav className="cc-nav" aria-label="Primary navigation">
          <span className="cc-nav__label">Pinned</span>
          {primaryItems.map(([id, label, icon]) => (
            <button key={id} type="button" className={view === id ? 'is-active' : ''} onClick={() => navigate(id)} title={collapsed ? label : undefined}>
              <Icon name={icon} />
              <span>{label}</span>
              {id === 'route' && routeCount > 0 && <em>{routeCount}</em>}
            </button>
          ))}
          {activeSecondaryItem && (
            <>
              <span className="cc-nav__label">Open</span>
              <button type="button" className="is-active" onClick={() => navigate(activeSecondaryItem[0])}>
                <Icon name={activeSecondaryItem[2]} />
                <span>{activeSecondaryItem[1]}</span>
              </button>
            </>
          )}
          <span className="cc-nav__label">System</span>
          <button className="cc-nav__launcher" type="button" onClick={() => setLauncherOpen(true)}>
            <Icon name="apps" />
            <span>All Workspaces</span>
            <em>18</em>
          </button>
        </nav>

      </aside>

      <div className="cc-main-column">
        <header className="cc-topbar">
          <div className="cc-topbar__heading">
            <button className="cc-mobile-menu" type="button" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Icon name="menu" /></button>
            <div><p>{eyebrow}</p><h1>{title}</h1></div>
          </div>

          <div className="cc-topbar__actions">
            <button className="cc-global-search" type="button" onClick={() => setCommandOpen(true)}>
              <Icon name="search" />
              <span>Search or run a command</span>
              <kbd>⌘ K</kbd>
            </button>
            {setSearch && (
              <label className="cc-page-search">
                <Icon name="search" size={16} />
                <input value={search || ''} onChange={event => setSearch(event.target.value)} placeholder="Filter this workspace…" />
              </label>
            )}
            {onRefresh && <button className="cc-refresh" type="button" onClick={onRefresh} disabled={refreshing}>{refreshing ? 'Syncing…' : 'Sync Data'}</button>}
            <button className="cc-icon-button" type="button" aria-label="Notifications" onClick={() => navigate('admin')}><Icon name="bell" /><span className="cc-notification-dot" /></button>
            <button className="cc-profile" type="button" aria-label="User profile" onClick={() => navigate('admin')}>
              <span>TB</span>
              <div>
                <strong>Travis Blevins</strong>
                <small>Regional Manager</small>
              </div>
            </button>
          </div>
        </header>

        <main className="cc-workspace">{children}</main>

      </div>

      {rightPanel && <aside className="cc-intelligence-panel">{rightPanel}</aside>}
      {mobileOpen && <button className="cc-mobile-backdrop" type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}

      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} onNavigate={navigate} />
      <AppLauncher open={launcherOpen} onClose={() => setLauncherOpen(false)} onNavigate={navigate} />
    </div>
  )
}
