function pad(value) {
  return String(value).padStart(2, '0')
}

function escapeIcs(value) {
  return String(value ?? '')
    .replaceAll('\\', '\\\\')
    .replaceAll('\n', '\\n')
    .replaceAll(',', '\\,')
    .replaceAll(';', '\\;')
}

function toIcsDate(value) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return [
    date.getUTCFullYear(),
    pad(date.getUTCMonth() + 1),
    pad(date.getUTCDate()),
    'T',
    pad(date.getUTCHours()),
    pad(date.getUTCMinutes()),
    pad(date.getUTCSeconds()),
    'Z',
  ].join('')
}

export function buildIcsCalendar(events = [], calendarName = 'Santera Calendar') {
  const safeEvents = events.filter(event => event?.startsAt)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Santera//Food Safety Sanitation OS//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcs(calendarName)}`,
  ]

  safeEvents.forEach(event => {
    const start = toIcsDate(event.startsAt)
    const end = toIcsDate(event.endsAt || new Date(new Date(event.startsAt).getTime() + 60 * 60 * 1000))
    if (!start || !end) return

    lines.push(
      'BEGIN:VEVENT',
      `UID:${escapeIcs(event.id || `${event.title}-${start}`)}@santera.local`,
      `DTSTAMP:${toIcsDate(new Date())}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${escapeIcs(event.title)}`,
      `DESCRIPTION:${escapeIcs(event.description)}`,
      `LOCATION:${escapeIcs(event.location)}`,
      `CATEGORIES:${escapeIcs(event.type || 'Santera')}`,
      'END:VEVENT'
    )
  })

  lines.push('END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}

export function downloadIcs(events, fileName = 'santera-calendar.ics') {
  const blob = new Blob([buildIcsCalendar(events)], {
    type: 'text/calendar;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
