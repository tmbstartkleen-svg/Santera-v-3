import { useEffect, useMemo, useState } from 'react'
import './IntegrationCenterPage.css'

const MICROSOFT_STACK = [
  {
    id: 'microsoft365',
    name: 'Microsoft 365 / Entra ID',
    scope: 'Tenant identity, Graph authorization, consent, and secure token exchange.',
    mode: 'Server-side OAuth required',
    status: 'Requires tenant OAuth',
    priority: 'Critical',
    docsUrl: 'https://learn.microsoft.com/en-us/graph/auth/',
    actionLabel: 'Graph auth docs',
  },
  {
    id: 'outlook-mail',
    name: 'Outlook Mail',
    scope: 'Approved outreach drafts, reply metadata, and facility timeline links.',
    mode: 'Graph Mail API after approval workflow',
    status: 'Requires Graph mail consent',
    priority: 'High',
    docsUrl: 'https://learn.microsoft.com/en-us/graph/api/resources/mail-api-overview',
    actionLabel: 'Mail API docs',
    view: 'crm',
  },
  {
    id: 'outlook-calendar',
    name: 'Outlook Calendar',
    scope: 'Plant visits, audits, travel, follow-ups, and meeting invitations.',
    mode: 'Provider-neutral event model plus Graph calendar writes',
    status: 'Requires Graph calendar consent',
    priority: 'High',
    docsUrl: 'https://learn.microsoft.com/en-us/graph/api/resources/calendar',
    actionLabel: 'Calendar API docs',
    view: 'calendar',
  },
  {
    id: 'teams',
    name: 'Microsoft Teams',
    scope: 'Meetings, agendas, action items, channel notifications, and executive updates.',
    mode: 'Graph Teams adapter',
    status: 'Requires Teams Graph consent',
    priority: 'High',
    docsUrl: 'https://learn.microsoft.com/en-us/graph/teams-concept-overview',
    actionLabel: 'Teams docs',
    view: 'calendar',
  },
  {
    id: 'sharepoint-onedrive',
    name: 'SharePoint / OneDrive',
    scope: 'Controlled document links, PDF exports, source references, and audit packets.',
    mode: 'External object links through Microsoft Graph',
    status: 'Requires files consent',
    priority: 'Medium',
    docsUrl: 'https://learn.microsoft.com/en-us/graph/onedrive-concept-overview',
    actionLabel: 'Files docs',
    view: 'reports',
  },
  {
    id: 'excel',
    name: 'Microsoft Excel',
    scope: 'Facility, SSOP, equipment, training, and prospect import/export workflows.',
    mode: 'Validated imports before database write',
    status: 'Local import model only',
    priority: 'Medium',
    docsUrl: 'https://learn.microsoft.com/en-us/graph/api/resources/excel',
    actionLabel: 'Excel API docs',
    view: 'reports',
  },
]

const PROVIDER_STACK = [
  {
    id: 'apple-calendar',
    name: 'Apple Calendar',
    scope: 'One-way event files for visits, audits, follow-ups, and travel planning.',
    mode: 'Free ICS export',
    status: 'Local export available',
    priority: 'High',
    docsUrl: 'https://support.apple.com/guide/calendar/import-or-export-calendars-icl1023/mac',
    actionLabel: 'Apple ICS docs',
    view: 'calendar',
  },
  {
    id: 'pdf-engine',
    name: 'PDF Reports',
    scope: 'SSOPs, CAPAs, audit packets, visit reports, proposals, and source references.',
    mode: 'Generated Santera artifacts',
    status: 'Local generation available',
    priority: 'High',
    view: 'reports',
  },
  {
    id: 'google-calendar',
    name: 'Google Calendar',
    scope: 'Optional provider-neutral calendar adapter after Microsoft priority.',
    mode: 'Future OAuth adapter',
    status: 'Not connected',
    priority: 'Low',
    docsUrl: 'https://developers.google.com/calendar/api/guides/overview',
    actionLabel: 'Google docs',
    view: 'calendar',
  },
]

function normalizeProvider(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
}

function Badge({ children, tone = '' }) {
  return <span className={`ic-badge ${String(tone).toLowerCase()}`}>{children}</span>
}

function statusTone(status, priority) {
  const text = String(status || '').toLowerCase()
  if (/connected|active/.test(text)) return 'connected'
  if (/available|local/.test(text)) return 'available'
  if (/requires/.test(text)) return 'requires'
  return priority
}

function IntegrationCard({ item, connection, onNavigate }) {
  const status = connection?.status || item.status
  const connected = /connected|active/i.test(status)
  const lastSync =
    connection?.last_sync_at ||
    connection?.last_synced_at ||
    (connected ? 'Connected' : 'Not connected')

  return (
    <article className="ic-card">
      <div className="ic-card__top">
        <div className="ic-mark">{item.name.slice(0, 2).toUpperCase()}</div>
        <Badge tone={statusTone(status, item.priority)}>{status}</Badge>
      </div>
      <h3>{item.name}</h3>
      <p>{item.scope}</p>
      <dl>
        <div><dt>Mode</dt><dd>{item.mode}</dd></div>
        <div><dt>Priority</dt><dd>{item.priority}</dd></div>
        <div><dt>Last sync</dt><dd>{lastSync}</dd></div>
      </dl>
      <div className="ic-card__actions">
        {item.view && (
          <button type="button" onClick={() => onNavigate?.(item.view)}>
            Open Santera data
          </button>
        )}
        {item.docsUrl && (
          <a href={item.docsUrl} target="_blank" rel="noreferrer">
            {item.actionLabel || 'Open docs'}
          </a>
        )}
      </div>
    </article>
  )
}

export default function IntegrationCenterPage({ onNavigate }) {
  const [connections, setConnections] = useState([])
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false
    async function loadConnections() {
      try {
        const response = await fetch('/api/automation')
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Integration status unavailable.')
        if (!cancelled) {
          setConnections(data.integrations || [])
          setMessage('')
        }
      } catch (error) {
        if (!cancelled) setMessage(error.message)
      }
    }

    loadConnections()
    return () => { cancelled = true }
  }, [])

  const connectionMap = useMemo(() => {
    const map = new Map()
    connections.forEach(connection => {
      map.set(normalizeProvider(connection.provider), connection)
      map.set(normalizeProvider(connection.display_name), connection)
    })
    return map
  }, [connections])

  const connectedCount = useMemo(
    () => connections.filter(item => /connected|active/i.test(item.status)).length,
    [connections]
  )
  const trackedCount = MICROSOFT_STACK.length + PROVIDER_STACK.length

  return (
    <section className="integration-center">
      <header className="ic-hero">
        <div>
          <p className="ic-eyebrow">ENTERPRISE CONNECTION CONTROL</p>
          <h2>Microsoft, Apple, calendar, mail, Teams, and document readiness.</h2>
          <span>
            Santera only marks a provider connected when the backend reports an active connection.
            Everything else is an actionable setup path, so there are no fake green lights.
          </span>
          <div className="ic-hero__actions">
            <button type="button" onClick={() => onNavigate?.('calendar')}>Open calendar</button>
            <button type="button" onClick={() => onNavigate?.('crm')}>Open CRM</button>
            <a href="https://learn.microsoft.com/en-us/graph/overview" target="_blank" rel="noreferrer">Microsoft Graph</a>
          </div>
        </div>
        <div className="ic-status-block">
          <span>Connected apps</span>
          <strong>{connectedCount}</strong>
          <small>{trackedCount} tracked capabilities</small>
        </div>
      </header>

      {message && <div className="ic-message">Connection status API note: {message}</div>}

      <section className="ic-guardrails">
        <article><span>Cost posture</span><strong>Free stack first</strong><small>Cloudflare, D1, public data, local drafts, and ICS export.</small></article>
        <article><span>Security posture</span><strong>No browser tokens</strong><small>OAuth tokens belong server-side with encrypted storage.</small></article>
        <article><span>Outreach posture</span><strong>Approval before send</strong><small>Drafts can be prepared; people approve release.</small></article>
        <article><span>Record posture</span><strong>Facility 360 first</strong><small>External objects must link back to Santera records.</small></article>
      </section>

      <div className="ic-layout">
        <section>
          <div className="ic-section-heading">
            <p className="ic-eyebrow">MICROSOFT 365 PRIORITY STACK</p>
            <h3>Graph connections to wire next</h3>
          </div>
          <div className="ic-card-grid">
            {MICROSOFT_STACK.map(item => (
              <IntegrationCard
                key={item.id}
                item={item}
                connection={connectionMap.get(normalizeProvider(item.id)) || connectionMap.get(normalizeProvider(item.name))}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </section>

        <aside className="ic-roadmap">
          <p className="ic-eyebrow">IMPLEMENTATION ORDER</p>
          <h3>Connector phases</h3>
          {[
            ['01', 'Santera calendar and free ICS export'],
            ['02', 'Microsoft tenant registration and Graph OAuth'],
            ['03', 'Outlook Calendar create/update adapter'],
            ['04', 'Outlook approved email send and reply metadata'],
            ['05', 'Teams meeting creation and notifications'],
          ].map(([step, label]) => (
            <button key={step} type="button" onClick={() => onNavigate?.(step === '01' ? 'calendar' : 'integrations')}>
              <b>{step}</b><span>{label}</span>
            </button>
          ))}
        </aside>
      </div>

      <section>
        <div className="ic-section-heading">
          <p className="ic-eyebrow">CALENDAR + OUTPUT FOUNDATION</p>
          <h3>Free and provider-neutral capabilities</h3>
        </div>
        <div className="ic-card-grid ic-card-grid--three">
          {PROVIDER_STACK.map(item => (
            <IntegrationCard
              key={item.id}
              item={item}
              connection={connectionMap.get(normalizeProvider(item.id)) || connectionMap.get(normalizeProvider(item.name))}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      </section>
    </section>
  )
}
