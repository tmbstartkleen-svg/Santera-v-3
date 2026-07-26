import { useMemo, useState } from 'react'
import './CRMPage.css'

const defaultContacts = [
  {
    id: 'contact-1',
    name: 'Contact discovery ready',
    title: 'Plant Manager / FSQA Manager',
    facility: 'Select a facility to begin',
    email: '',
    status: 'Not searched',
    confidence: 0,
  },
]

const defaultTemplates = [
  {
    id: 'plant-visit',
    name: 'Plant visit introduction',
    subject: 'Introduction and facility visit request',
    body: `Hi {{first_name}},\n\nMy name is {{sender_name}}, and I am the Regional Manager for StartKleen. I would appreciate the opportunity to introduce our third-generation food safety and sanitation company and learn more about {{facility_name}}.\n\nWe support food manufacturing facilities with multi-shift sanitation coverage, transition planning, chemical solutions, and transparent operational reviews. Even if you are satisfied with your current provider, I would value the opportunity to connect and tour the facility.\n\nThank you,\n{{sender_name}}`,
  },
  {
    id: 'fsqa',
    name: 'FSQA introduction',
    subject: 'Food safety and sanitation introduction',
    body: `Hi {{first_name}},\n\nI wanted to introduce myself and StartKleen. We provide third-party sanitation services for food manufacturing facilities, with a strong focus on food safety, documentation, accountability, and dependable multi-shift coverage.\n\nI would welcome a brief conversation about {{facility_name}} and any sanitation or operational priorities your team is working through.\n\nBest,\n{{sender_name}}`,
  },
]

function loadStored(key, fallback) {
  try {
    const stored = window.localStorage.getItem(key)
    return stored ? JSON.parse(stored) : fallback
  } catch {
    return fallback
  }
}

function saveStored(key, value) {
  window.localStorage.setItem(key, JSON.stringify(value))
}

function StatusPill({ children, tone = 'neutral' }) {
  return <span className={`crm-status crm-status--${tone}`}>{children}</span>
}

export default function CRMPage({ facilities = [], onSelectFacility }) {
  const [activeTab, setActiveTab] = useState('pipeline')
  const [contacts, setContacts] = useState(() => loadStored('santera-crm-contacts', defaultContacts))
  const [templates, setTemplates] = useState(() => loadStored('santera-crm-templates', defaultTemplates))
  const [selectedTemplateId, setSelectedTemplateId] = useState(defaultTemplates[0].id)
  const [drafts, setDrafts] = useState(() => loadStored('santera-crm-drafts', []))
  const [newTemplateName, setNewTemplateName] = useState('')
  const [newTemplateSubject, setNewTemplateSubject] = useState('')
  const [newTemplateBody, setNewTemplateBody] = useState('')
  const [search, setSearch] = useState('')

  const selectedTemplate = templates.find(item => item.id === selectedTemplateId) || templates[0]

  const facilityRows = useMemo(() => {
    const query = search.trim().toLowerCase()
    return facilities
      .filter(item => !query || JSON.stringify(item).toLowerCase().includes(query))
      .slice(0, 30)
  }, [facilities, search])

  const pipeline = useMemo(() => {
    const stages = [
      ['Detected', facilities.length],
      ['Qualified', Math.min(facilities.length, Math.max(0, Math.round(facilities.length * 0.24)))],
      ['Contacted', drafts.filter(item => item.status === 'Ready').length],
      ['Plant Visit', drafts.filter(item => item.status === 'Meeting requested').length],
      ['Proposal', drafts.filter(item => item.status === 'Proposal').length],
    ]
    return stages
  }, [facilities.length, drafts])

  function addTemplate(event) {
    event.preventDefault()
    if (!newTemplateName.trim() || !newTemplateSubject.trim() || !newTemplateBody.trim()) return

    const template = {
      id: `template-${Date.now()}`,
      name: newTemplateName.trim(),
      subject: newTemplateSubject.trim(),
      body: newTemplateBody.trim(),
    }

    const next = [...templates, template]
    setTemplates(next)
    saveStored('santera-crm-templates', next)
    setSelectedTemplateId(template.id)
    setNewTemplateName('')
    setNewTemplateSubject('')
    setNewTemplateBody('')
  }

  function createDraft(facility) {
    const facilityName = facility.name || facility.facility_name || facility.company || 'Facility'
    const contact = contacts.find(item => item.facility === facilityName)
    const draft = {
      id: `draft-${Date.now()}`,
      facilityId: facility.id,
      facility: facilityName,
      contact: contact?.name || 'Decision maker not selected',
      email: contact?.email || '',
      subject: selectedTemplate?.subject || 'Introduction',
      body: (selectedTemplate?.body || '')
        .replaceAll('{{first_name}}', contact?.name?.split(' ')[0] || 'there')
        .replaceAll('{{facility_name}}', facilityName)
        .replaceAll('{{sender_name}}', 'Travis Blevins'),
      status: 'Draft',
      createdAt: new Date().toISOString(),
    }
    const next = [draft, ...drafts]
    setDrafts(next)
    saveStored('santera-crm-drafts', next)
    setActiveTab('drafts')
  }

  function addContactForFacility(facility) {
    const facilityName = facility.name || facility.facility_name || facility.company || 'Facility'
    if (contacts.some(item => item.facility === facilityName)) return
    const contact = {
      id: `contact-${Date.now()}`,
      name: 'Management contact research needed',
      title: 'Plant Manager / FSQA Manager',
      facility: facilityName,
      email: '',
      status: 'Pending verification',
      confidence: 0,
    }
    const next = [contact, ...contacts.filter(item => item.id !== 'contact-1')]
    setContacts(next)
    saveStored('santera-crm-contacts', next)
    setActiveTab('contacts')
  }

  function updateDraftStatus(id, status) {
    const next = drafts.map(item => item.id === id ? { ...item, status } : item)
    setDrafts(next)
    saveStored('santera-crm-drafts', next)
  }

  return (
    <div className="crm-page">
      <section className="crm-hero">
        <div>
          <p className="crm-eyebrow">CUSTOMER ACQUISITION + RELATIONSHIP MANAGEMENT</p>
          <h2>Executive CRM & Outreach Center</h2>
          <p>Qualify facilities, identify decision makers, verify professional email addresses, prepare personalized drafts, and manage every opportunity from discovery through award.</p>
        </div>
        <div className="crm-hero__stats">
          <div><span>Facilities</span><strong>{facilities.length}</strong></div>
          <div><span>Contacts</span><strong>{contacts.filter(item => item.id !== 'contact-1').length}</strong></div>
          <div><span>Drafts</span><strong>{drafts.length}</strong></div>
        </div>
      </section>

      <nav className="crm-tabs" aria-label="CRM workspaces">
        {[
          ['pipeline', 'Pipeline'],
          ['prospects', 'Prospects'],
          ['contacts', 'Contact Intelligence'],
          ['templates', 'Template Studio'],
          ['drafts', 'Draft Approval'],
          ['connections', 'Connected Accounts'],
        ].map(([id, label]) => (
          <button key={id} type="button" className={activeTab === id ? 'is-active' : ''} onClick={() => setActiveTab(id)}>{label}</button>
        ))}
      </nav>

      {activeTab === 'pipeline' && (
        <section className="crm-panel">
          <div className="crm-panel__heading"><div><p className="crm-eyebrow">SANITATION SALES PIPELINE</p><h3>Customer acquisition stages</h3></div></div>
          <div className="crm-pipeline">
            {pipeline.map(([stage, count], index) => (
              <article key={stage}><span>0{index + 1}</span><h4>{stage}</h4><strong>{count}</strong><small>active records</small></article>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'prospects' && (
        <section className="crm-panel">
          <div className="crm-panel__heading">
            <div><p className="crm-eyebrow">PROSPECT WORKSPACE</p><h3>Facilities ready for qualification</h3></div>
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search facilities…" />
          </div>
          <div className="crm-table-wrap">
            <table className="crm-table">
              <thead><tr><th>Facility</th><th>Location</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {facilityRows.map(facility => {
                  const name = facility.name || facility.facility_name || facility.company || 'Unnamed facility'
                  const location = [facility.city, facility.state].filter(Boolean).join(', ') || 'Location pending'
                  return (
                    <tr key={facility.id || name}>
                      <td><strong>{name}</strong><small>{facility.industry || facility.category || 'Food manufacturing'}</small></td>
                      <td>{location}</td>
                      <td><StatusPill tone="positive">Detected</StatusPill></td>
                      <td><div className="crm-actions"><button type="button" onClick={() => onSelectFacility?.(facility)}>Open</button><button type="button" onClick={() => addContactForFacility(facility)}>Find contacts</button><button type="button" onClick={() => createDraft(facility)}>Draft email</button></div></td>
                    </tr>
                  )
                })}
                {!facilityRows.length && <tr><td colSpan="4" className="crm-empty">No matching facilities loaded.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'contacts' && (
        <section className="crm-panel">
          <div className="crm-panel__heading"><div><p className="crm-eyebrow">CONTACT INTELLIGENCE</p><h3>Decision makers and verification status</h3></div><button type="button" className="crm-primary" onClick={() => setActiveTab('prospects')}>Find decision makers</button></div>
          <div className="crm-contact-grid">
            {contacts.map(contact => (
              <article key={contact.id}>
                <div className="crm-contact-card__top"><div className="crm-avatar">{contact.name.split(' ').map(part => part[0]).slice(0, 2).join('')}</div><StatusPill tone={contact.confidence >= 85 ? 'positive' : contact.confidence > 0 ? 'warning' : 'neutral'}>{contact.status}</StatusPill></div>
                <h4>{contact.name}</h4><p>{contact.title}</p><small>{contact.facility}</small>
                <div className="crm-contact-card__email"><span>{contact.email || 'Email not verified'}</span><strong>{contact.confidence ? `${contact.confidence}%` : '--'}</strong></div>
              </article>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'templates' && (
        <section className="crm-template-layout">
          <aside className="crm-panel crm-template-list"><div className="crm-panel__heading"><div><p className="crm-eyebrow">LIBRARY</p><h3>Email templates</h3></div></div>{templates.map(template => <button key={template.id} type="button" className={selectedTemplateId === template.id ? 'is-active' : ''} onClick={() => setSelectedTemplateId(template.id)}><strong>{template.name}</strong><small>{template.subject}</small></button>)}</aside>
          <section className="crm-panel"><div className="crm-panel__heading"><div><p className="crm-eyebrow">TEMPLATE STUDIO</p><h3>Create reusable outreach</h3></div></div><form className="crm-template-form" onSubmit={addTemplate}><label>Template name<input value={newTemplateName} onChange={event => setNewTemplateName(event.target.value)} placeholder="Expansion introduction" /></label><label>Subject<input value={newTemplateSubject} onChange={event => setNewTemplateSubject(event.target.value)} placeholder="Introduction to StartKleen" /></label><label>Message<textarea rows="12" value={newTemplateBody} onChange={event => setNewTemplateBody(event.target.value)} placeholder="Use variables such as {{first_name}}, {{facility_name}}, and {{sender_name}}." /></label><button className="crm-primary" type="submit">Save template</button></form></section>
        </section>
      )}

      {activeTab === 'drafts' && (
        <section className="crm-panel">
          <div className="crm-panel__heading"><div><p className="crm-eyebrow">APPROVAL-FIRST OUTREACH</p><h3>Email drafts</h3></div><StatusPill tone="positive">Nothing sends automatically</StatusPill></div>
          <div className="crm-draft-list">
            {drafts.map(draft => <article key={draft.id}><div className="crm-draft__header"><div><strong>{draft.subject}</strong><small>{draft.facility} · {draft.contact}</small></div><StatusPill tone={draft.status === 'Ready' ? 'positive' : 'neutral'}>{draft.status}</StatusPill></div><pre>{draft.body}</pre><div className="crm-actions"><button type="button" onClick={() => updateDraftStatus(draft.id, 'Ready')}>Approve draft</button><button type="button" onClick={() => updateDraftStatus(draft.id, 'Meeting requested')}>Mark meeting requested</button><button type="button" onClick={() => updateDraftStatus(draft.id, 'Proposal')}>Move to proposal</button></div></article>)}
            {!drafts.length && <div className="crm-empty">No drafts yet. Open Prospects and create a draft from a facility.</div>}
          </div>
        </section>
      )}

      {activeTab === 'connections' && (
        <section className="crm-connections">
          {[['Microsoft 365', 'Outlook email, calendar, contacts, and Teams collaboration'], ['Google Workspace', 'Gmail drafts, sending approval, calendar, and contacts'], ['Hunter', 'Professional contact discovery and email verification']].map(([name, description]) => <article key={name}><div><span className="crm-connection-icon">{name[0]}</span><div><h3>{name}</h3><p>{description}</p></div></div><button type="button" disabled>Connection setup coming next</button></article>)}
          <div className="crm-connection-note"><strong>Security model</strong><p>Santera will research, verify, and prepare outreach automatically. Sending remains approval-based until an authorized user explicitly enables a sequence.</p></div>
        </section>
      )}
    </div>
  )
}
