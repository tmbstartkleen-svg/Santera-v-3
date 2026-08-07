const DAY_MS = 86400000

function recordTime(value) {
  const text = String(value || '')
  const compact = text.match(/\b(20\d{2})[-/]?(\d{2})[-/]?(\d{2})\b/)
  const parsed = compact
    ? new Date(`${compact[1]}-${compact[2]}-${compact[3]}T12:00:00`).getTime()
    : new Date(text).getTime()
  return Number.isFinite(parsed) ? parsed : 0
}

export function isImportantRecall(item, now = Date.now()) {
  if (!['Critical', 'High'].includes(item?.priority)) return false
  const timestamp = recordTime(item.date || item.report_date)
  return timestamp >= now - 90 * DAY_MS || /active|open/i.test(item.status || '')
}

export function isImportantProject(item, now = Date.now()) {
  if (!['Critical', 'High'].includes(item?.priority) && Number(item?.score || 0) < 80) return false
  const timestamp = recordTime(item.date || item.report_date || item.project_date)
  return !timestamp || timestamp >= now - 90 * DAY_MS
}
