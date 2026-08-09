import { useEffect, useMemo, useState } from 'react'
import { buildIcsCalendar, downloadIcs } from '../lib/calendarInterop'
import { rankFacilityOpportunities } from '../lib/opportunityEngine'
import './CalendarCenterPage.css'

function addDays(days, hour = 9) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setHours(hour, 0, 0, 0)
  return date
}

function formatTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Time pending'
  return date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function facilityLocation(facility) {
  return [facility?.address, facility?.city, facility?.state].filter(Boolean).join(', ')
}

function buildCalendarEvents({ facilities, recalls, projects, routeFacilities }) {
  const ranked = rankFacilityOpportunities({ facilities, recalls, projects }).slice(0, 4)
  const routeEvents = routeFacilities.slice(0, 6).map((facility, index) => ({
    id: `route-${facility.id || index}`,
    title: `Plant visit: ${facility.name || facility.facility_name || 'Facility'}`,
    type: 'Plant Visit',
    startsAt: addDays(index + 1, 9 + (index % 4)).toISOString(),
    endsAt: addDays(index + 1, 10 + (index % 4)).toISOString(),
    location: facilityLocation(facility),
    description: 'Santera route stop for facility review, relationship development, and sanitation discovery.',
    source: 'Route Center',
  }))

  const opportunityEvents = ranked.map(({ facility, opportunity }, index) => ({
    id: `opportunity-${facility.id || index}`,
    title: `Executive follow-up: ${facility.name || facility.facility_name || 'Facility'}`,
    type: 'Business Development',
    startsAt: addDays(index + 2, 13).toISOString(),
    endsAt: addDays(index + 2, 14).toISOString(),
    location: facilityLocation(facility),
    description: `${opportunity.label}: ${opportunity.recommendedAction}`,
    source: 'Opportunity Engine',
    score: opportunity.score,
  }))

  const recallEvents = recalls.slice(0, 4).map((recall, index) => ({
    id: `recall-${recall.id || index}`,
    title: `${recall.source || 'FDA'} recall review: ${recall.firm || recall.firm_name || 'Facility'}`,
    type: 'Recall Review',
    startsAt: addDays(index + 1, 15).toISOString(),
    endsAt: addDays(index + 1, 16).toISOString(),
    location: [recall.city, recall.state].filter(Boolean).join(', '),
    description: `${recall.product || 'Food product'} - ${recall.reason || recall.classification || 'Review official source.'}`,
    source: recall.source || 'Official recall source',
    score: recall.score,
  }))

  const projectEvents = projects.slice(0, 4).map((project, index) => ({
    id: `project-${project.id || index}`,
    title: `Construction outreach: ${project.title || 'Food facility project'}`,
    type: 'Construction Outreach',
    startsAt: addDays(index + 3, 11).toISOString(),
    endsAt: addDays(index + 3, 12).toISOString(),
    location: [project.city, project.state].filter(Boolean).join(', '),
    description: project.description || 'Public construction or expansion signal for sanitation business development.',
    source: project.source || project.source_name || 'Public source',
    score: project.score,
  }))

  return [...routeEvents, ...opportunityEvents, ...recallEvents, ...projectEvents]
    .sort((a, b) => String(a.startsAt).localeCompare(String(b.startsAt)))
}

export default function CalendarCenterPage({
  facilities = [],
  recalls = [],
  projects = [],
  routeFacilities = [],
  onNavigate,
}) {
  const [sharedEvents, setSharedEvents] = useState([])
  const generatedEvents = useMemo(
    () => buildCalendarEvents({ facilities, recalls, projects, routeFacilities }),
    [facilities, projects, recalls, routeFacilities]
  )
  useEffect(() => {
    let mounted = true
    fetch('/api/planner').then(response => response.json()).then(data => {
      if (!mounted) return
      setSharedEvents((data.tasks || []).filter(task => task.due_at).map(task => ({ id: `work-${task.id}`, title: task.title, type: 'Delegated Task', startsAt: task.reminder_at || task.due_at, endsAt: task.due_at, description: task.description, source: task.assigned_to_name ? `Assigned to ${task.assigned_to_name}` : 'Santera Planner', score: task.priority === 'Critical' ? 100 : task.priority === 'High' ? 82 : undefined })))
    }).catch(() => {})
    return () => { mounted = false }
  }, [])
  const events = useMemo(() => [...sharedEvents, ...generatedEvents].sort((a,b)=>String(a.startsAt).localeCompare(String(b.startsAt))), [generatedEvents, sharedEvents])

  const eventGroups = useMemo(() => {
    const map = new Map()
    events.forEach(event => {
      const list = map.get(event.type) || []
      list.push(event)
      map.set(event.type, list)
    })
    return [...map.entries()]
  }, [events])

  function copyIcs() {
    navigator.clipboard?.writeText(buildIcsCalendar(events, 'Santera Executive Calendar'))
  }

  return (
    <section className="calendar-center">
      <header className="cal-hero">
        <div>
          <p className="cal-eyebrow">SANTERA CALENDAR COMMAND</p>
          <h2>Visits, recalls, construction, and follow-ups in one executive schedule.</h2>
          <span>The internal calendar works without paid services. Approved Outlook and Teams work can now enter the Microsoft operating-layer queue and remains held until tenant authorization is verified.</span>
        </div>
        <div className="cal-actions">
          <button type="button" onClick={() => onNavigate?.('planner')}>Open Planner</button>
          <button type="button" onClick={() => downloadIcs(events)}>Download ICS</button>
          <button type="button" onClick={copyIcs}>Copy ICS</button>
        </div>
      </header>

      <section className="cal-metrics">
        <article><span>Calendar records</span><strong>{events.length}</strong><small>Generated from Santera data</small></article>
        <article><span>Delegated tasks</span><strong>{sharedEvents.length}</strong><small>Planner reminders</small></article>
        <article><span>Route visits</span><strong>{routeFacilities.length}</strong><small>Ready for scheduling</small></article>
        <article><span>Recall reviews</span><strong>{recalls.slice(0, 4).length}</strong><small>Official FDA/USDA signals</small></article>
      </section>

      <div className="cal-layout">
        <section className="cal-agenda">
          <div className="cal-heading">
            <p className="cal-eyebrow">AGENDA</p>
            <h3>Next scheduled actions</h3>
          </div>
          {events.length ? events.map(event => (
            <article key={event.id} className="cal-event">
              <time>{formatTime(event.startsAt)}</time>
              <div>
                <span>{event.type}</span>
                <h4>{event.title}</h4>
                <p>{event.description}</p>
                <small>{event.location || 'Location pending'} - {event.source}</small>
              </div>
              {event.score && <strong>{event.score}</strong>}
            </article>
          )) : (
            <div className="cal-empty">Calendar records will appear after facilities, recalls, projects, or route stops load.</div>
          )}
        </section>

        <aside className="cal-side">
          <div className="cal-heading">
            <p className="cal-eyebrow">PROVIDER STATUS</p>
            <h3>Calendar outputs</h3>
          </div>
          {[
            ['Apple Calendar', 'ICS download ready'],
            ['Outlook Calendar', 'Approval queue ready'],
            ['Microsoft Teams', 'Approval queue ready'],
            ['Santera Calendar Feed', 'Revocable feed planned'],
          ].map(([name, status]) => (
            <div className="cal-provider" key={name}>
              <span>{name}</span>
              <strong>{status}</strong>
            </div>
          ))}

          <div className="cal-groups">
            {eventGroups.map(([type, list]) => (
              <div key={type}><span>{type}</span><strong>{list.length}</strong></div>
            ))}
          </div>
        </aside>
      </div>
    </section>
  )
}
