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
    records: ['integration_connections', 'external_object_links', 'calendar_events', 'pdf_artifacts'],
  },
]

const PHASES = [
  ['Phase 1', 'Executive dark UI, territory CRM, unified map, free calendar export, data/license docs'],
  ['Phase 2', 'Server-backed CRM opportunities, calendar event API, Microsoft Graph OAuth scaffolding'],
  ['Phase 3', 'Outlook draft/send approval, Teams meeting creation, SharePoint/OneDrive document references'],
  ['Phase 4', 'Advanced workflow runtime, PDF generation, audit packets, AI-assisted sanitation actions'],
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
