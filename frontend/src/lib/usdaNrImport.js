export function parseDelimitedRecords(source) {
  const rows = []
  let row = [], cell = '', quoted = false
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    if (char === '"' && quoted && source[index + 1] === '"') { cell += '"'; index += 1; continue }
    if (char === '"') { quoted = !quoted; continue }
    if (char === ',' && !quoted) { row.push(cell.trim()); cell = ''; continue }
    if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && source[index + 1] === '\n') index += 1
      row.push(cell.trim()); cell = ''
      if (row.some(Boolean)) rows.push(row)
      row = []
      continue
    }
    cell += char
  }
  if (cell || row.length) { row.push(cell.trim()); rows.push(row) }
  const headers = (rows.shift() || []).map(value => value.trim())
  return rows.map(values => Object.fromEntries(headers.map((header, index) => [header, values[index] || ''])))
}

export function parseUSDAImportFile(text, type = '') {
  const trimmed = text.trimStart()
  if (type.includes('json') || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(text)
    const records = Array.isArray(parsed) ? parsed : parsed.records || parsed.results || parsed.data
    if (!Array.isArray(records)) throw new Error('JSON must contain a records, results, or data array.')
    return records
  }
  return parseDelimitedRecords(text)
}
