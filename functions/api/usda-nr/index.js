const OFFICIAL_DATA_PAGE = 'https://www.fsis.usda.gov/science-data/data-sets-visualizations/inspection-task-data'

const json = (data, status = 200) => Response.json(data, {
  status,
  headers: {
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
  },
})

const text = value => String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
const key = value => text(value).toUpperCase().replace(/[^A-Z0-9]/g, '')
const idPart = value => text(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90)

function read(row, candidates) {
  const normalized = new Map(Object.entries(row || {}).map(([name, value]) => [name.toLowerCase().replace(/[^a-z0-9]/g, ''), value]))
  for (const candidate of candidates) {
    const value = normalized.get(candidate.toLowerCase().replace(/[^a-z0-9]/g, ''))
    if (value !== undefined && text(value)) return text(value)
  }
  return ''
}

function csvRows(source) {
  const rows = []
  let row = [], cell = '', quoted = false
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    if (char === '"' && quoted && source[index + 1] === '"') { cell += '"'; index += 1; continue }
    if (char === '"') { quoted = !quoted; continue }
    if (char === ',' && !quoted) { row.push(cell); cell = ''; continue }
    if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && source[index + 1] === '\n') index += 1
      row.push(cell); cell = ''
      if (row.some(value => text(value))) rows.push(row)
      row = []
      continue
    }
    cell += char
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  const headers = (rows.shift() || []).map(value => text(value))
  return rows.map(values => Object.fromEntries(headers.map((header, index) => [header, values[index] || ''])))
}

function parsePayload(payload, contentType = '') {
  if (typeof payload !== 'string') return Array.isArray(payload) ? payload : payload?.records || payload?.results || payload?.data || []
  if (contentType.includes('json') || /^[\s]*[\[{]/.test(payload)) {
    const parsed = JSON.parse(payload)
    return Array.isArray(parsed) ? parsed : parsed.records || parsed.results || parsed.data || []
  }
  return csvRows(payload)
}

function normalize(row, facilityByEstablishment, sourceUrl = OFFICIAL_DATA_PAGE) {
  const establishmentNumber = read(row, ['establishment_number', 'establishment number', 'est_number', 'establishment', 'establishment id', 'establishment no'])
  const nrNumber = read(row, ['nr_number', 'nr number', 'noncompliance record number', 'noncompliance number', 'record number'])
  if (!establishmentNumber || !nrNumber) return null
  const establishmentKey = key(establishmentNumber)
  const facility = [...facilityByEstablishment.entries()].find(([facilityKey]) => facilityKey === establishmentKey || facilityKey.includes(establishmentKey) || establishmentKey.includes(facilityKey))?.[1]
  return {
    id: `usda-nr-${idPart(establishmentNumber)}-${idPart(nrNumber)}`,
    facility_id: facility?.id || null,
    establishment_number: establishmentNumber,
    nr_number: nrNumber,
    task_code: read(row, ['task_code', 'task code', 'procedure code', 'inspection task code']),
    task_name: read(row, ['task_name', 'task name', 'inspection task', 'procedure name']),
    status: read(row, ['status', 'nr status', 'record status']) || 'Unknown',
    issue_date: read(row, ['issue_date', 'issue date', 'nr date', 'date', 'task date']) || null,
    regulations: read(row, ['regulations', 'regulation', 'cfr', 'regulation citation']),
    description: read(row, ['description', 'nr description', 'noncompliance description', 'findings', 'finding']),
    appeal_status: read(row, ['appeal_status', 'appeal status', 'appealed']),
    linked_nr_numbers: read(row, ['linked_nr_numbers', 'linked nr numbers', 'linked records', 'associated nrs']),
    source_dataset: read(row, ['source_dataset', 'source dataset']) || 'USDA FSIS official inspection task data',
    source_url: read(row, ['source_url', 'source url', 'url']) || sourceUrl,
    source_published_at: read(row, ['source_published_at', 'source published at', 'data as of', 'snapshot date']) || null,
    raw_json: JSON.stringify(row),
  }
}

async function facilitiesByEstablishment(db) {
  const result = await db.prepare(`SELECT id,name,establishment_number FROM facilities WHERE establishment_number IS NOT NULL AND trim(establishment_number) != ''`).all()
  return new Map((result.results || []).map(facility => [key(facility.establishment_number), facility]))
}

async function saveRecords(db, rows, sourceUrl) {
  const facilityMap = await facilitiesByEstablishment(db)
  const records = rows.map(row => normalize(row, facilityMap, sourceUrl)).filter(Boolean).slice(0, 2000)
  if (!records.length) return { imported: 0, matched: 0 }
  const statements = records.map(record => db.prepare(`
    INSERT INTO usda_noncompliance_records
      (id,facility_id,establishment_number,nr_number,task_code,task_name,status,issue_date,regulations,description,appeal_status,linked_nr_numbers,source_dataset,source_url,source_published_at,raw_json,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
    ON CONFLICT(establishment_number,nr_number) DO UPDATE SET
      facility_id=excluded.facility_id,task_code=excluded.task_code,task_name=excluded.task_name,status=excluded.status,
      issue_date=excluded.issue_date,regulations=excluded.regulations,description=excluded.description,appeal_status=excluded.appeal_status,
      linked_nr_numbers=excluded.linked_nr_numbers,source_dataset=excluded.source_dataset,source_url=excluded.source_url,
      source_published_at=excluded.source_published_at,raw_json=excluded.raw_json,updated_at=CURRENT_TIMESTAMP
  `).bind(record.id, record.facility_id, record.establishment_number, record.nr_number, record.task_code, record.task_name, record.status, record.issue_date, record.regulations, record.description, record.appeal_status, record.linked_nr_numbers, record.source_dataset, record.source_url, record.source_published_at, record.raw_json))
  for (let index = 0; index < statements.length; index += 75) await db.batch(statements.slice(index, index + 75))
  return { imported: records.length, matched: records.filter(record => record.facility_id).length }
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ mode: 'local', records: [], coverage: 'unavailable', sourcePage: OFFICIAL_DATA_PAGE, note: 'D1 is not configured. Public absence must not be interpreted as zero NRs.' })
  try {
    const url = new URL(request.url)
    const facilityId = url.searchParams.get('facility_id')
    const establishmentNumber = url.searchParams.get('establishment_number')
    let query = `SELECT n.*,f.name AS facility_name,f.city AS facility_city,f.state AS facility_state FROM usda_noncompliance_records n LEFT JOIN facilities f ON f.id=n.facility_id`
    const binds = []
    if (facilityId) { query += ' WHERE n.facility_id=?'; binds.push(facilityId) }
    else if (establishmentNumber) { query += ' WHERE n.establishment_number=?'; binds.push(establishmentNumber) }
    query += ' ORDER BY date(n.issue_date) DESC,n.nr_number DESC LIMIT 5000'
    const statement = env.DB.prepare(query)
    const result = binds.length ? await statement.bind(...binds).all() : await statement.all()
    return json({ mode: 'shared', records: result.results || [], coverage: 'official-public-and-authorized-imports', sourcePage: OFFICIAL_DATA_PAGE, publicDatasetScope: 'USDA public inspection-task datasets cover selected programs; complete establishment PHIS NR history requires authorized access or official records import.' })
  } catch (error) {
    return json({ mode: 'setup-required', records: [], coverage: 'not-loaded', sourcePage: OFFICIAL_DATA_PAGE, note: 'Apply migration 007 and import an official USDA dataset or authorized PHIS export.', detail: String(error) })
  }
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'D1 database not configured.' }, 503)
  try {
    const body = await request.json()
    if (body.action === 'sync_public') {
      if (!env.USDA_NR_DATA_URL) return json({ error: 'USDA_NR_DATA_URL is not configured. FSIS does not publish a complete all-establishment NR API; configure an official public dataset URL or import an authorized export.' }, 400)
      const response = await fetch(env.USDA_NR_DATA_URL, { headers: { accept: 'application/json,text/csv,*/*' } })
      if (!response.ok) return json({ error: `Official dataset request failed: ${response.status}` }, 502)
      const payload = await response.text()
      const rows = parsePayload(payload, response.headers.get('content-type') || '')
      return json({ ok: true, ...(await saveRecords(env.DB, rows, env.USDA_NR_DATA_URL)) })
    }
    if (body.action === 'import_records') {
      if (!Array.isArray(body.records)) return json({ error: 'records array is required.' }, 400)
      return json({ ok: true, ...(await saveRecords(env.DB, body.records, body.source_url || OFFICIAL_DATA_PAGE)) })
    }
    return json({ error: 'Unsupported action.' }, 400)
  } catch (error) {
    return json({ error: 'USDA NR operation failed.', detail: String(error) }, 500)
  }
}
