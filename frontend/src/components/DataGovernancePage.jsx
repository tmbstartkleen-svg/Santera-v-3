import './DataGovernancePage.css'

const DATA_SECTIONS = [
  {
    name: 'Official Recall Intelligence',
    owner: 'FDA / USDA source records',
    use: 'Risk review, facility matching, customer readiness, and food-safety outreach context',
    restriction: 'Do not imply fault beyond the official source record.',
    records: ['recall_events', 'sync_runs', 'facility_timeline'],
  },
  {
    name: 'Construction and Expansion Signals',
    owner: 'Public-source discovery',
    use: 'New business development, startup sanitation planning, and territory qualification',
    restriction: 'Every lead must be verified at the linked public source before outreach.',
    records: ['construction_projects', 'business_development_signals', 'facilities'],
  },
  {
    name: 'Facility 360',
    owner: 'Santera controlled records',
    use: 'Customer profile, contacts, sanitation areas, equipment, documents, tasks, visits, and full timeline',
    restriction: 'Customer or prospect data is proprietary and must stay inside authorized Santera use.',
    records: ['facilities', 'facility_profiles', 'contacts', 'facility_tasks', 'facility_visits'],
  },
  {
    name: 'CRM and Territory Development',
    owner: 'StartKleen / Santera business records',
    use: 'Pipeline, follow-ups, account ownership, route planning, revenue forecasting, and territory coverage',
    restriction: 'Pipeline, scoring, outreach templates, and prospect strategy are confidential business assets.',
    records: ['crm_opportunities', 'territories', 'organization_users', 'facility_assignments'],
  },
  {
    name: 'Microsoft, Calendar, and Document Metadata',
    owner: 'Authorized user or customer tenant',
    use: 'Approved email, meetings, calendar sync, Teams notifications, SharePoint links, and PDF exports',
    restriction: 'Store metadata and secure references only; do not store secrets in browser storage.',
    records: ['microsoft_tenant_connections', 'microsoft_sync_queue', 'microsoft_user_mappings', 'calendar_events', 'pdf_artifacts'],
  },
]

const PHASES = [
  ['Phase 1', 'Executive dark UI, territory CRM, unified map, free calendar export, data/license docs'],
  ['Phase 2 · Complete', 'Server-backed CRM opportunities, calendar event API, identity and access foundation'],
  ['Phase 3 · Complete', 'Microsoft tenant readiness, Graph capability registry, people mapping, and approved sync queue'],
  ['Phase 4 · Complete', 'PKCE tenant OAuth, AES-GCM token vault, refresh rotation, and approval-controlled Graph workers'],
  ['Phase 5 · Next', 'Microsoft change notifications, conflict review, dead-letter recovery, and administrator release monitoring'],
]

const CONNECTIVITY_AUDIT = [
  {
    area: 'Executive Command',
    data: 'Daily news, live-first recalls, live-first construction, D1 facilities',
    status: 'Live + D1',
    action: 'Monitor source failures and expose freshness timestamps per panel.',
  },
  {
    area: 'Recall Intelligence',
    data: 'FDA openFDA food enforcement and USDA FSIS recall API',
    status: 'Live-first',
    action: 'Keep newest-first, source, priority, and date filters as release gate tests.',
  },
  {
    area: 'Expansion Intelligence',
    data: 'Public RSS construction and food plant announcement discovery',
    status: 'Live-first',
    action: 'Add verification workflow before any outreach is marked qualified.',
  },
  {
    area: 'Facility 360',
    data: 'Facilities, contacts, notes, visits, tasks, timeline',
    status: 'D1-backed',
    action: 'Complete geocoding and contact verification before treating records as field-ready.',
  },
  {
    area: 'CRM',
    data: 'Opportunities, CRM contacts, templates, drafts, activities',
    status: 'D1-backed',
    action: 'Add full pipeline activities, account hierarchy, and external CRM sync after OAuth.',
  },
  {
    area: 'Sanitation OS',
    data: 'Environmental monitoring, ATP, APC/micro, MSS, SSOP, LOTO, CAPA records',
    status: 'D1-backed',
    action: 'Add signatures, attachments, import gates, and audit history before operational deployment.',
  },
  {
    area: 'Calendar',
    data: 'Generated visit, recall review, construction outreach, and route events',
    status: 'D1 + ICS + sync queue',
    action: 'Verify tenant OAuth before releasing approved Outlook Calendar or Teams writes.',
  },
  {
    area: 'Microsoft + Apple Integrations',
    data: 'Tenant readiness, capability permissions, user mappings, approved queue, and connection audit activity',
    status: 'OAuth + worker ready',
    action: 'Add encrypted runtime credentials, authorize the tenant, configure destinations, and verify the first controlled write.',
  },
  {
    area: 'Team + Admin',
    data: 'Users, notifications, activity, audit log, assignments',
    status: 'D1 model',
    action: 'Enforce identity at the API boundary before multi-user production.',
  },
  {
    area: 'Santera Copilot',
    data: 'Loaded facilities, recalls, construction, and company intelligence',
    status: 'Grounded + cited',
    action: 'Keep external model use disabled until governance, approval, and provider controls are explicitly configured.',
  },
]

export default function DataGovernancePage() {
  return (
    <section className="data-governance">
      <header className="dg-hero">
        <div>
          <p className="dg-eyebrow">DATA GOVERNANCE + PRODUCT ROADMAP</p>
          <h2>Santera data is divided, explainable, and protected.</h2>
          <span>Food safety intelligence, sanitation records, customer development, and integration metadata remain separate layers that connect through Facility 360.</span>
        </div>
        <div className="dg-license">
          <span>License posture</span>
          <strong>Proprietary</strong>
          <small>No public data resale, redistribution, or commercial reuse without written permission.</small>
        </div>
      </header>

      <section className="dg-section-grid">
        {DATA_SECTIONS.map(section => (
          <article className="dg-section" key={section.name}>
            <div className="dg-section__top">
              <span>{section.owner}</span>
              <strong>{section.name}</strong>
            </div>
            <p>{section.use}</p>
            <div className="dg-restriction">{section.restriction}</div>
            <div className="dg-records">
              {section.records.map(record => <code key={record}>{record}</code>)}
            </div>
          </article>
        ))}
      </section>

      <section className="dg-panel dg-audit">
        <div className="dg-audit__heading">
          <div>
            <p className="dg-eyebrow">CONNECTIVITY AUDIT</p>
            <h3>What is live, local, connected, or still setup-only</h3>
          </div>
          <span>{CONNECTIVITY_AUDIT.length} platform areas</span>
        </div>

        <div className="dg-audit-table">
          <div className="dg-audit-row dg-audit-head">
            <span>Area</span>
            <span>Data path</span>
            <span>Status</span>
            <span>Next action</span>
          </div>
          {CONNECTIVITY_AUDIT.map(item => (
            <div className="dg-audit-row" key={item.area}>
              <strong>{item.area}</strong>
              <span>{item.data}</span>
              <code>{item.status}</code>
              <span>{item.action}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="dg-layout">
        <section className="dg-panel">
          <p className="dg-eyebrow">PHASE TEST GATES</p>
          <h3>Build discipline</h3>
          {[
            'Pure scoring and territory functions must pass Node tests.',
            'React production build must pass before deployment.',
            'Public-source leads require source verification before outreach.',
            'Microsoft and Apple calendar actions must preserve Santera record ownership.',
            'No secrets, customer exports, or proprietary prospect files belong in source control.',
          ].map(item => <div className="dg-check" key={item}>{item}</div>)}
        </section>

        <section className="dg-panel">
          <p className="dg-eyebrow">PRODUCT PHASES</p>
          <h3>Execution sequence</h3>
          <div className="dg-phases">
            {PHASES.map(([phase, description]) => (
              <article key={phase}>
                <b>{phase}</b>
                <span>{description}</span>
              </article>
            ))}
          </div>
        </section>
      </div>
    </section>
  )
}
