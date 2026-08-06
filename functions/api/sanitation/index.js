function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

const now = () => new Date().toISOString()
const makeId = prefix => `${prefix}_${crypto.randomUUID()}`

const recordModules = [
  'environmental',
  'atp',
  'apc',
  'ssops',
  'mss',
  'nrs',
  'verification',
  'documents',
  'preop',
  'loto',
  'chemicals',
  'equipment',
  'workforce',
  'training',
  'audits',
]

function emptyRecords() {
  return Object.fromEntries(recordModules.map(module => [module, []]))
}

function normalizeModule(module) {
  const value = String(module || '').trim().toLowerCase()
  if (value === 'nr' || value === 'capa') return 'nrs'
  if (value === 'document') return 'documents'
  if (value === 'audit') return 'audits'
  return recordModules.includes(value) ? value : 'documents'
}

function parseJson(value) {
  try {
    return value ? JSON.parse(value) : {}
  } catch {
    return {}
  }
}

function text(value, fallback = '') {
  const clean = String(value || '').trim()
  return clean || fallback
}

function titleFor(module, record) {
  return text(
    record.title ||
      record.task ||
      record.finding ||
      record.location ||
      record.sample ||
      record.equipment ||
      record.area ||
      record.type,
    `${module.toUpperCase()} record`
  )
}

function statusFor(record) {
  return text(record.status || record.result || record.workflow, 'Pending')
}

function severityFor(record) {
  return text(record.severity || record.risk || record.priority, '')
}

function dueFor(record) {
  return record.due || record.dueAt || record.due_at || null
}

function dateFor(record) {
  return record.date || record.labDate || record.lab_date || record.time || record.createdAt || null
}

function rowToRecord(row) {
  const module = normalizeModule(row.module)
  const payload = parseJson(row.record_json)
  return {
    ...payload,
    id: row.id,
    module,
    facilityId: row.facility_id || payload.facilityId || '',
    title: payload.title || row.title,
    status: payload.status || row.status || 'Pending',
    severity: payload.severity || row.severity || '',
    owner: payload.owner || row.owner || '',
    due: payload.due || row.due_at || '',
    recordDate: payload.recordDate || row.record_date || '',
    createdAt: row.created_at || payload.createdAt || '',
    updatedAt: row.updated_at || payload.updatedAt || '',
    dataSource: 'D1',
  }
}

async function all(db, sql, binds = []) {
  try {
    return (await db.prepare(sql).bind(...binds).all()).results || []
  } catch {
    return []
  }
}

async function loadSanitation(db) {
  const rows = await all(db, `
    SELECT *
    FROM sanitation_records
    ORDER BY datetime(updated_at) DESC
    LIMIT 2000
  `)
  const records = emptyRecords()

  for (const row of rows) {
    const module = normalizeModule(row.module)
    records[module].push(rowToRecord(row))
  }

  return {
    mode: 'shared',
    source_mode: 'Cloudflare D1 sanitation operating records',
    records,
    recordCount: rows.length,
    loadedAt: now(),
  }
}

export async function onRequestGet({ env }) {
  if (!env.DB) {
    return json({
      mode: 'local',
      source_mode: 'Browser local fallback',
      records: emptyRecords(),
      recordCount: 0,
    })
  }

  return json(await loadSanitation(env.DB))
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'D1 database not configured', mode: 'local' }, 503)

  const body = await request.json().catch(() => ({}))
  const action = body.action
  const timestamp = now()

  try {
    if (action === 'save_record') {
      const record = body.record || {}
      const module = normalizeModule(body.module || record.module)
      const recordId = record.id || makeId(module)
      const payload = {
        ...record,
        id: recordId,
        module,
        updatedAt: timestamp,
        createdAt: record.createdAt || record.created_at || timestamp,
      }

      await env.DB.prepare(`
        INSERT INTO sanitation_records
          (id, organization_id, facility_id, module, record_type, title, status, severity, owner, due_at, record_date, record_json, created_at, updated_at)
        VALUES (?, 'startkleen', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          facility_id=excluded.facility_id,
          module=excluded.module,
          record_type=excluded.record_type,
          title=excluded.title,
          status=excluded.status,
          severity=excluded.severity,
          owner=excluded.owner,
          due_at=excluded.due_at,
          record_date=excluded.record_date,
          record_json=excluded.record_json,
          updated_at=excluded.updated_at
      `).bind(
        recordId,
        record.facilityId || record.facility_id || null,
        module,
        record.recordType || record.record_type || '',
        titleFor(module, record),
        statusFor(record),
        severityFor(record),
        record.owner || record.assignee || record.authorized || '',
        dueFor(record),
        dateFor(record),
        JSON.stringify(payload),
        payload.createdAt,
        timestamp
      ).run()

      return json({ ok: true, id: recordId, module, record: payload })
    }

    if (action === 'delete_record') {
      if (!body.id) return json({ error: 'Record id is required.' }, 400)
      await env.DB.prepare(`DELETE FROM sanitation_records WHERE id = ?`).bind(body.id).run()
      return json({ ok: true, id: body.id })
    }

    return json({ error: 'Unsupported sanitation action.' }, 400)
  } catch (error) {
    return json({ error: error.message || 'Sanitation request failed.' }, 500)
  }
}
