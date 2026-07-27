import { useMemo, useState } from 'react'
import './RelationshipIntelligencePage.css'

const ROLE_WEIGHTS = {
  'Plant Manager': 95,
  'General Manager': 100,
  'Operations Manager': 88,
  'FSQA Manager': 90,
  'Maintenance Manager': 72,
  'Engineering Manager': 78,
  Procurement: 84,
  'Corporate QA': 92,
  'VP Operations': 98,
}

function loadStored(key, fallback) {
  try {
    const value = window.localStorage.getItem(key)
    return value ? JSON.parse(value) : fallback
  } catch {
    return fallback
  }
}

function saveStored(key, value) {
  window.localStorage.setItem(key, JSON.stringify(value))
}

function relationshipLabel(score) {
  if (score >= 90) return 'Strategic Partner'
  if (score >= 75) return 'Strong Relationship'
  if (score >= 50) return 'Developing'
  if (score >= 25) return 'Weak'
  return 'Unknown'
}

function formatDate(value) {
  if (!value) return 'No activity yet'
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function buildSeedContacts(facilities) {
  return facilities.flatMap(facility => {
    const facilityName = facility.name || facility.facility_name || facility.company || 'Unnamed facility'
    return (facility.contacts || []).map((contact, index) => ({
      id: contact.id || `${facility.id || facilityName}-${index}`,
      facilityId: facility.id,
      facility: facilityName,
      company: facility.parent || facility.company || facilityName,
      name: contact.name || 'Unknown contact',
      title: contact.title || contact.role || 'Management contact',
      email: contact.email || '',
      phone: contact.phone || '',
      linkedin: contact.linkedin || '',
      influence: ROLE_WEIGHTS[contact.title || contact.role] || 60,
      authority: ROLE_WEIGHTS[contact.title || contact.role] || 55,
      champion: 25,
      strength: 20,
      preferredChannel: 'Email',
      lastContact: '',
      nextFollowUp: '',
      notes: '',
      activities: [],
    }))
  })
}

export default function RelationshipIntelligencePage({ facilities = [], onOpenFacility }) {
  const [contacts, setContacts] = useState(() => {
    const stored = loadStored('santera-relationship-contacts', null)
    return stored || buildSeedContacts(facilities)
  })
  const [selectedId, setSelectedId] = useState(null)
  const [search, setSearch] = useState('')
  const [facilityFilter, setFacilityFilter] = useState('all')
  const [activityType, setActivityType] = useState('Meeting')
  const [activityNote, setActivityNote] = useState('')

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return contacts.filter(contact => {
      const facilityMatch = facilityFilter === 'all' || contact.facility === facilityFilter
      const queryMatch = !query || JSON.stringify(contact).toLowerCase().includes(query)
      return facilityMatch && queryMatch
    })
  }, [contacts, search, facilityFilter])

  const selected = contacts.find(contact => contact.id === selectedId) || null
  const facilitiesWithContacts = [...new Set(contacts.map(contact => contact.facility))].sort()

  const metrics = useMemo(() => {
    const strong = contacts.filter(contact => contact.strength >= 75).length
    const missingFollowUp = contacts.filter(contact => !contact.nextFollowUp).length
    const avg = contacts.length
      ? Math.round(contacts.reduce((sum, contact) => sum + Number(contact.strength || 0), 0) / contacts.length)
      : 0
    const coveredFacilities = new Set(contacts.map(contact => contact.facility)).size
    return { strong, missingFollowUp, avg, coveredFacilities }
  }, [contacts])

  function updateContact(id, patch) {
    const next = contacts.map(contact => contact.id === id ? { ...contact, ...patch } : contact)
    setContacts(next)
    saveStored('santera-relationship-contacts', next)
  }

  function addActivity(event) {
    event.preventDefault()
    if (!selected || !activityNote.trim()) return
    const activity = {
      id: `activity-${Date.now()}`,
      type: activityType,
      note: activityNote.trim(),
      date: new Date().toISOString(),
    }
    const activities = [activity, ...(selected.activities || [])]
    const strength = Math.min(100, Number(selected.strength || 0) + 5)
    updateContact(selected.id, {
      activities,
      strength,
      lastContact: activity.date,
    })
    setActivityNote('')
  }

  return (
    <div className="relationship-page">
      <section className="relationship-hero">
        <div>
          <p className="relationship-eyebrow">BUYING COMMITTEE + EXECUTIVE RELATIONSHIPS</p>
          <h2>Relationship Intelligence</h2>
          <p>Map decision makers, measure relationship strength, track every interaction, and identify the next action needed to move each facility forward.</p>
        </div>
        <div className="relationship-hero__score">
          <strong>{metrics.avg}</strong>
          <span>Portfolio relationship score</span>
        </div>
      </section>

      <section className="relationship-metrics">
        <article><span>Known contacts</span><strong>{contacts.length}</strong><small>Across active facility records</small></article>
        <article><span>Facilities covered</span><strong>{metrics.coveredFacilities}</strong><small>With at least one stakeholder</small></article>
        <article><span>Strong relationships</span><strong>{metrics.strong}</strong><small>Score of 75 or higher</small></article>
        <article><span>Follow-ups missing</span><strong>{metrics.missingFollowUp}</strong><small>Contacts without a next step</small></article>
      </section>

      <section className="relationship-toolbar">
        <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search contacts, roles, companies, or facilities…" />
        <select value={facilityFilter} onChange={event => setFacilityFilter(event.target.value)}>
          <option value="all">All facilities</option>
          {facilitiesWithContacts.map(name => <option key={name}>{name}</option>)}
        </select>
      </section>

      <section className="relationship-layout">
        <div className="relationship-directory">
          {filtered.map(contact => (
            <button key={contact.id} type="button" className={selectedId === contact.id ? 'is-active' : ''} onClick={() => setSelectedId(contact.id)}>
              <span className="relationship-avatar">{contact.name.split(' ').map(part => part[0]).slice(0, 2).join('')}</span>
              <span className="relationship-directory__copy">
                <strong>{contact.name}</strong>
                <small>{contact.title}</small>
                <em>{contact.facility}</em>
              </span>
              <span className="relationship-score"><strong>{contact.strength}</strong><small>{relationshipLabel(contact.strength)}</small></span>
            </button>
          ))}
          {!filtered.length && <div className="relationship-empty">No contacts match the current filters.</div>}
        </div>

        <div className="relationship-insight-panel">
          {selected ? (
            <>
              <header className="relationship-profile-header">
                <div><p className="relationship-eyebrow">EXECUTIVE CONTACT PROFILE</p><h3>{selected.name}</h3><span>{selected.title} · {selected.facility}</span></div>
                <div className="relationship-profile-score"><strong>{selected.strength}</strong><span>{relationshipLabel(selected.strength)}</span></div>
              </header>

              <div className="relationship-profile-grid">
                <label>Email<input value={selected.email} onChange={event => updateContact(selected.id, { email: event.target.value })} placeholder="Professional email" /></label>
                <label>Phone<input value={selected.phone} onChange={event => updateContact(selected.id, { phone: event.target.value })} placeholder="Direct or mobile number" /></label>
                <label>Preferred communication<select value={selected.preferredChannel} onChange={event => updateContact(selected.id, { preferredChannel: event.target.value })}><option>Email</option><option>Phone</option><option>Text</option><option>LinkedIn</option><option>In person</option></select></label>
                <label>Next follow-up<input type="date" value={selected.nextFollowUp} onChange={event => updateContact(selected.id, { nextFollowUp: event.target.value })} /></label>
              </div>

              <section className="relationship-buying-grid">
                <article><span>Decision authority</span><strong>{selected.authority}</strong><input type="range" min="0" max="100" value={selected.authority} onChange={event => updateContact(selected.id, { authority: Number(event.target.value) })} /></article>
                <article><span>Influence</span><strong>{selected.influence}</strong><input type="range" min="0" max="100" value={selected.influence} onChange={event => updateContact(selected.id, { influence: Number(event.target.value) })} /></article>
                <article><span>Champion score</span><strong>{selected.champion}</strong><input type="range" min="0" max="100" value={selected.champion} onChange={event => updateContact(selected.id, { champion: Number(event.target.value) })} /></article>
              </section>

              <section className="relationship-next-action">
                <p className="relationship-eyebrow">AI NEXT BEST ACTION</p>
                <h4>{!selected.lastContact ? 'Establish first contact' : selected.strength < 50 ? 'Schedule a plant visit or discovery call' : !selected.nextFollowUp ? 'Set the next executive follow-up' : 'Continue stakeholder coverage'}</h4>
                <p>{!selected.lastContact ? 'No completed interaction is recorded for this contact.' : `Last interaction was ${formatDate(selected.lastContact)}. Relationship strength is ${selected.strength}/100.`}</p>
              </section>

              <label className="relationship-notes">Executive notes<textarea rows="4" value={selected.notes} onChange={event => updateContact(selected.id, { notes: event.target.value })} placeholder="Priorities, concerns, influence, commitments, and personal context…" /></label>

              <form className="relationship-activity-form" onSubmit={addActivity}>
                <select value={activityType} onChange={event => setActivityType(event.target.value)}><option>Meeting</option><option>Phone call</option><option>Email</option><option>Plant visit</option><option>Proposal</option><option>Note</option></select>
                <input value={activityNote} onChange={event => setActivityNote(event.target.value)} placeholder="Record the interaction or next step…" />
                <button type="submit">Add activity</button>
              </form>

              <div className="relationship-timeline">
                {(selected.activities || []).map(activity => <article key={activity.id}><span>{activity.type}</span><div><strong>{activity.note}</strong><small>{formatDate(activity.date)}</small></div></article>)}
                {!(selected.activities || []).length && <div className="relationship-empty">No timeline activity recorded yet.</div>}
              </div>

              <button type="button" className="relationship-open-facility" onClick={() => onOpenFacility?.(facilities.find(item => String(item.id) === String(selected.facilityId)))}>Open facility intelligence</button>
            </>
          ) : (
            <div className="relationship-empty relationship-empty--large">Select a contact to open the executive relationship workspace.</div>
          )}
        </div>
      </section>
    </div>
  )
}
