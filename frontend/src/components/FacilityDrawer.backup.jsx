import { useEffect, useMemo, useState } from 'react'
import './FacilityDrawer.css'
import { calculateOpportunity } from '../utils/opportunityEngine'

function normalize(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
}

function formatDate(value) {
  if (!value) return 'Date unavailable'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable'
  }

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function buildAddress(facility) {
  return [
    facility.address,
    facility.city,
    facility.state,
  ]
    .filter(Boolean)
    .join(', ')
}

function createMapsUrl(facility) {
  const address = buildAddress(facility)

  if (!address) return ''

  return (
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(address)
  )
}

function DrawerTab({
  active,
  children,
  onClick,
}) {
  return (
    <button
      type="button"
      className={
        active
          ? 'facility-drawer-tab active'
          : 'facility-drawer-tab'
      }
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function EmptyState({ children }) {
  return (
    <p className="facility-drawer-empty">
      {children}
    </p>
  )
}

export default function FacilityDrawer({
  facility,
  recalls = [],
  projects = [],
  onClose,
  onAddToRoute,
  onRemoveFromRoute,
  isInRoute = false,
}) {
  const [activeTab, setActiveTab] = useState('overview')

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose?.()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener(
        'keydown',
        handleKeyDown
      )
    }
  }, [onClose])

  useEffect(() => {
    setActiveTab('overview')
  }, [facility?.id])

  const facilityName =
    facility?.name ||
    facility?.firm ||
    'Unknown facility'

  const relatedRecalls = useMemo(() => {
    const selectedName = normalize(facilityName)

    return recalls
      .filter(recall => {
        const recallName = normalize(
          recall.firm ||
          recall.company ||
          recall.facility_name
        )

        return (
          recallName.includes(selectedName) ||
          selectedName.includes(recallName)
        )
      })
      .sort((a, b) =>
        String(
          b.date ||
          b.report_date ||
          b.published_date ||
          ''
        ).localeCompare(
          String(
            a.date ||
            a.report_date ||
            a.published_date ||
            ''
          )
        )
      )
  }, [facilityName, recalls])

  const relatedProjects = useMemo(() => {
    const selectedName = normalize(facilityName)
    const selectedParent = normalize(facility?.parent)

    return projects
      .filter(project => {
        const text = normalize(
          [
            project.title,
            project.description,
            project.company,
          ]
            .filter(Boolean)
            .join(' ')
        )

        return (
          text.includes(selectedName) ||
          (
            selectedParent &&
            text.includes(selectedParent)
          )
        )
      })
      .sort((a, b) =>
        String(
          b.date ||
          b.project_date ||
          ''
        ).localeCompare(
          String(
            a.date ||
            a.project_date ||
            ''
          )
        )
      )
  }, [facilityName, facility?.parent, projects])

  const opportunity = useMemo(
  () =>
    calculateOpportunity({
      facility: facility || {},
      recalls,
      projects,
    }),
  [facility, recalls, projects]
)

const opportunityScore = opportunity.score

if (!facility) return null

const address = buildAddress(facility)
const mapsUrl = createMapsUrl(facility)
const contacts = facility.contacts || []

const opportunity = useMemo(
  () =>
    calculateOpportunity({
      facility: facility || {},
      recalls,
      projects,
    }),
  [facility, recalls, projects]
)

const opportunityScore = opportunity.score

if (!facility) return null

const address = buildAddress(facility)
const mapsUrl = createMapsUrl(facility)
const contacts = facility.contacts || []

  return (
    <div
      className="facility-drawer-overlay"
      onClick={onClose}
    >
      <aside
        className="facility-intelligence-drawer"
        onClick={event => event.stopPropagation()}
      >
        <header className="facility-drawer-header">
          <div>
            <p className="eyebrow">
              FACILITY INTELLIGENCE
            </p>

            <h2>{facilityName}</h2>

            <p>
              {address || 'Location unavailable'}
            </p>
          </div>

          <button
            type="button"
            className="facility-drawer-close"
            onClick={onClose}
            aria-label="Close facility intelligence"
          >
            ×
          </button>
        </header>

        <section className="facility-score-card">
          <div className="facility-score-copy">
            <span>Opportunity score</span>
            <strong>{opportunityScore}</strong>
            <small>
              {opportunity.label}
            </small>
          </div>

          <div
            className="facility-score-ring"
            style={{
              '--facility-score':
                `${opportunityScore * 3.6}deg`,
            }}
          >
            <span>{opportunityScore}</span>
          </div>
        </section>

        <nav className="facility-drawer-tabs">
          <DrawerTab
            active={activeTab === 'overview'}
            onClick={() => setActiveTab('overview')}
          >
            Overview
          </DrawerTab>

          <DrawerTab
            active={activeTab === 'timeline'}
            onClick={() => setActiveTab('timeline')}
          >
            Timeline
          </DrawerTab>

          <DrawerTab
            active={activeTab === 'contacts'}
            onClick={() => setActiveTab('contacts')}
          >
            Contacts
          </DrawerTab>

          <DrawerTab
            active={activeTab === 'notes'}
            onClick={() => setActiveTab('notes')}
          >
            Notes
          </DrawerTab>
        </nav>

        <div className="facility-drawer-content">
          {activeTab === 'overview' && (
            <>
              <section className="facility-drawer-section">
                <div className="facility-section-heading">
                  <h3>Facility profile</h3>
                  <span>
                    {facility.status || 'Prospect'}
                  </span>
                </div>

                <dl className="facility-detail-grid">
                  <div>
                    <dt>Parent company</dt>
                    <dd>
                      {facility.parent ||
                        'Not available'}
                    </dd>
                  </div>

                  <div>
                    <dt>Category</dt>
                    <dd>
                      {facility.category ||
                        'Not available'}
                    </dd>
                  </div>

                  <div>
                    <dt>Products</dt>
                    <dd>
                      {facility.products ||
                        'Not available'}
                    </dd>
                  </div>

                  <div>
                    <dt>Plant phone</dt>
                    <dd>
                      {facility.phone ||
                        'Not available'}
                    </dd>
                  </div>

                  <div>
                    <dt>Website</dt>
                    <dd>
                      {facility.website ||
                        'Not available'}
                    </dd>
                  </div>

                  <div>
                    <dt>USDA establishment</dt>
                    <dd>
                      {facility.establishment_number ||
                        'Not available'}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="facility-drawer-section">
                <div className="facility-section-heading">
                  <h3>Intelligence summary</h3>
                </div>

                <div className="facility-intelligence-summary">
                  <article>
                    <strong>
                      {relatedRecalls.length}
                    </strong>
                    <span>Linked recalls</span>
                  </article>

                  <article>
                    <strong>
                      {relatedProjects.length}
                    </strong>
                    <span>Growth signals</span>
                  </article>

                  <article>
                    <strong>{contacts.length}</strong>
                    <span>Contacts</span>
                  </article>

                  <article>
                    <strong>
                      {facility.priority || 'Medium'}
                    </strong>
                    <span>Priority</span>
                  </article>
                </div>
              </section>

              <section className="facility-drawer-section">
                <div className="facility-section-heading">
                  <h3>Recommended action</h3>
                </div>

                <div className="facility-recommendation">
                  <span>Next best action</span>

                  <strong>
                    {opportunity.recommendedAction}
                  </strong>

                  <p>
                    {relatedRecalls.length
                      ? 'Use recent food-safety activity as context while emphasizing preventive sanitation, transition planning and multi-shift support.'
                      : relatedProjects.length
                        ? 'Lead with growth support, staffing stability and scalable sanitation coverage.'
                        : 'Confirm the facility profile, identify decision-makers and build the relationship before presenting service options.'}
                  </p>
                </div>
              </section>
            </>
          )}

          {activeTab === 'timeline' && (
            <section className="facility-drawer-section">
              <div className="facility-section-heading">
                <h3>Intelligence timeline</h3>

                <span>
                  {relatedRecalls.length +
                    relatedProjects.length}{' '}
                  events
                </span>
              </div>

              {!relatedRecalls.length &&
              !relatedProjects.length ? (
                <EmptyState>
                  No linked intelligence events were found.
                </EmptyState>
              ) : (
                <div className="facility-timeline">
                  {[
                    ...relatedRecalls.map(item => ({
                      id: `recall-${item.id}`,
                      type: 'Food safety',
                      title:
                        item.product ||
                        item.title ||
                        'Recall activity',
                      date:
                        item.date ||
                        item.report_date ||
                        item.published_date,
                      detail:
                        item.reason ||
                        item.description ||
                        '',
                    })),
                    ...relatedProjects.map(item => ({
                      id: `project-${item.id}`,
                      type: 'Growth',
                      title:
                        item.title ||
                        'Growth project',
                      date:
                        item.date ||
                        item.project_date,
                      detail:
                        item.description || '',
                    })),
                  ]
                    .sort((a, b) =>
                      String(b.date || '').localeCompare(
                        String(a.date || '')
                      )
                    )
                    .map(event => (
                      <article
                        className="facility-timeline-item"
                        key={event.id}
                      >
                        <span
                          className={
                            event.type === 'Food safety'
                              ? 'facility-timeline-dot recall'
                              : 'facility-timeline-dot growth'
                          }
                        />

                        <div>
                          <small>
                            {event.type} ·{' '}
                            {formatDate(event.date)}
                          </small>

                          <strong>{event.title}</strong>

                          {event.detail && (
                            <p>{event.detail}</p>
                          )}
                        </div>
                      </article>
                    ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'contacts' && (
            <section className="facility-drawer-section">
              <div className="facility-section-heading">
                <h3>Facility contacts</h3>
                <span>{contacts.length}</span>
              </div>

              {!contacts.length ? (
                <EmptyState>
                  No facility contacts have been added.
                </EmptyState>
              ) : (
                <div className="facility-contact-list">
                  {contacts.map(contact => (
                    <article
                      className="facility-contact-card"
                      key={
                        contact.id ||
                        contact.email ||
                        contact.name
                      }
                    >
                      <div>
                        <strong>
                          {contact.name ||
                            'Unnamed contact'}
                        </strong>

                        <span>
                          {contact.role ||
                            'Facility contact'}
                        </span>
                      </div>

                      <div className="facility-contact-actions">
                        {contact.phone && (
                          <a
                            href={`tel:${contact.phone}`}
                          >
                            Call
                          </a>
                        )}

                        {contact.email && (
                          <a
                            href={`mailto:${contact.email}`}
                          >
                            Email
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'notes' && (
            <section className="facility-drawer-section">
              <div className="facility-section-heading">
                <h3>Facility notes</h3>
              </div>

              {typeof facility.notes === 'string' &&
              facility.notes ? (
                <p className="facility-notes-copy">
                  {facility.notes}
                </p>
              ) : Array.isArray(facility.notes) &&
                facility.notes.length ? (
                <div className="facility-note-list">
                  {facility.notes.map((note, index) => (
                    <article key={note.id || index}>
                      <p>
                        {note.text ||
                          note.note ||
                          String(note)}
                      </p>

                      {note.created_at && (
                        <small>
                          {formatDate(
                            note.created_at
                          )}
                        </small>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState>
                  No facility notes have been added.
                </EmptyState>
              )}
            </section>
          )}
        </div>

        <footer className="facility-drawer-actions">
          {facility.phone && (
            <a
              className="facility-action secondary"
              href={`tel:${facility.phone}`}
            >
              Call plant
            </a>
          )}

          {facility.website && (
            <a
              className="facility-action secondary"
              href={facility.website}
              target="_blank"
              rel="noreferrer"
            >
              Website
            </a>
          )}

          {mapsUrl && (
            <a
              className="facility-action secondary"
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
            >
              Directions
            </a>
          )}

          <button
            type="button"
            className={
              isInRoute
                ? 'facility-action route added'
                : 'facility-action route'
            }
            onClick={() => {
              if (isInRoute) {
                onRemoveFromRoute?.(facility.id)
              } else {
                onAddToRoute?.(facility)
              }
            }}
          >
            {isInRoute
              ? 'Remove from route'
              : 'Add to route'}
          </button>
        </footer>
      </aside>
    </div>
  )
}