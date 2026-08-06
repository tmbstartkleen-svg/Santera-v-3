import { useEffect, useMemo, useState } from 'react'
import './ExecutiveCommandLayer.css'

const COMMANDS = [
  ['growth', 'Open Growth Command', 'Review FDA/USDA recalls, construction, and expansion signals'],
  ['facilities', 'Open Facility Intelligence', 'Search food manufacturing facilities and plant profiles'],
  ['travel', 'Open Travel & Territory', 'Plan routes, airports, hotels, restaurants, and nearby prospects'],
  ['crm', 'Open Sales CRM', 'Manage cold calls, outreach, follow-ups, bids, and pipeline'],
  ['operations', 'Open Sanitation Operations', 'Manage SSOPs, MSS, pre-op, NRs, CAPA, chemicals, and audits'],
]

export default function ExecutiveCommandLayer({ activeTab, onNavigate, intelligenceCount = 0, facilityCount = 0 }) {
  const [open, setOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [query, setQuery] = useState('')

  useEffect(() => {
    const handler = event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(current => !current)
      }
      if (event.key === 'Escape') {
        setOpen(false)
        setNotificationsOpen(false)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const commands = useMemo(() => COMMANDS.filter(([, title, detail]) => {
    const text = `${title} ${detail}`.toLowerCase()
    return !query || text.includes(query.toLowerCase())
  }), [query])

  const notifications = [
    { tone: 'critical', title: `${intelligenceCount} priority intelligence signals`, detail: 'Review high-value recall, new build, and expansion opportunities.' },
    { tone: 'info', title: `${facilityCount} facilities available`, detail: 'Open Facility Intelligence to build call lists and territory routes.' },
    { tone: 'warning', title: 'Follow-up discipline required', detail: 'Every call, email, visit, proposal, and bid should have an owner and next date.' },
  ]

  function navigate(id) {
    onNavigate(id)
    setOpen(false)
    setQuery('')
  }

  return <>
    <div className="executive-dock" aria-label="Executive quick actions">
      <button type="button" onClick={() => setOpen(true)}><span>⌘K</span> Command</button>
      <button type="button" className={activeTab === 'growth' ? 'active' : ''} onClick={() => onNavigate('growth')}>Growth</button>
      <button type="button" className={activeTab === 'travel' ? 'active' : ''} onClick={() => onNavigate('travel')}>Territory</button>
      <button type="button" className={activeTab === 'operations' ? 'active' : ''} onClick={() => onNavigate('operations')}>Operations</button>
      <button type="button" className="notification-trigger" onClick={() => setNotificationsOpen(current => !current)}>Alerts<b>{notifications.length}</b></button>
    </div>

    {notificationsOpen && <aside className="executive-notifications">
      <header><div><span>Executive alerts</span><strong>Action center</strong></div><button onClick={() => setNotificationsOpen(false)}>×</button></header>
      <div>{notifications.map(item => <button type="button" key={item.title} onClick={() => navigate(item.tone === 'info' ? 'facilities' : 'growth')}><i className={item.tone} /><span><strong>{item.title}</strong><small>{item.detail}</small></span><b>→</b></button>)}</div>
    </aside>}

    {open && <div className="command-palette-overlay" onClick={() => setOpen(false)}>
      <section className="command-palette" onClick={event => event.stopPropagation()}>
        <header><span>⌕</span><input autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder="Search commands, modules, or actions…" /><kbd>ESC</kbd></header>
        <div className="command-results">
          <p>Navigate Santera</p>
          {commands.map(([id, title, detail], index) => <button type="button" key={id} onClick={() => navigate(id)}><span>{String(index + 1).padStart(2, '0')}</span><div><strong>{title}</strong><small>{detail}</small></div><b>↵</b></button>)}
          {!commands.length && <div className="command-empty">No matching command.</div>}
        </div>
      </section>
    </div>}
  </>
}
