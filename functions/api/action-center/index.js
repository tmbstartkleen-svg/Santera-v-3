import { buildActionSignals } from '../../../frontend/src/lib/actionCenterEngine.js'

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

const now = () => new Date().toISOString()
const makeId = prefix => `${prefix}_${crypto.randomUUID()}`

async function all(db, sql, binds = []) {
  try {
    return (await db.prepare(sql).bind(...binds).all()).results || []
  } catch {
    return []
  }
}

function parseJson(value) {
  try { return value ? JSON.parse(value) : {} } catch { return {} }
}

function mapSanitation(row) {
  return {
    ...parseJson(row.record_json),
    id: row.id,
    module: row.module,
    facility_id: row.facility_id,
    facility_name: row.facility_name,
    status: row.status,
    severity: row.severity,
    due_at: row.due_at,
    record_date: row.record_date,
    updated_at: row.updated_at,
  }
}

function actionState(rows) {
  const state = new Map()
  for (const row of rows) {
    const key = `${row.source_type}:${row.source_record_id}`
    if (!state.has(key)) state.set(key, row)
  }
  return state
}

async function loadActionCenter(db) {
  const [recalls, projects, sanitation, actions] = await Promise.all([
    all(db, `SELECT * FROM recall_events ORDER BY report_date DESC LIMIT 250`),
    all(db, `SELECT * FROM construction_projects ORDER BY project_date DESC LIMIT 250`),
    all(db, `
      SELECT r.*, f.name AS facility_name
      FROM sanitation_records r
      LEFT JOIN facilities f ON f.id = r.facility_id
      ORDER BY datetime(r.updated_at) DESC
      LIMIT 1000
    `),
    all(db, `
      SELECT s.*, a.assigned_to, a.status AS assignment_status,
        o.outcome_type, o.detail AS outcome_detail,
        r.recommendation
      FROM action_signals s
      LEFT JOIN action_assignments a ON a.id = (
        SELECT aa.id FROM action_assignments aa WHERE aa.signal_id = s.id ORDER BY datetime(aa.created_at) DESC LIMIT 1
      )
      LEFT JOIN action_outcomes o ON o.id = (
        SELECT ao.id FROM action_outcomes ao WHERE ao.signal_id = s.id ORDER BY datetime(ao.created_at) DESC LIMIT 1
      )
      LEFT JOIN action_recommendations r ON r.id = (
        SELECT ar.id FROM action_recommendations ar WHERE ar.signal_id = s.id ORDER BY datetime(ar.created_at) DESC LIMIT 1
      )
      ORDER BY datetime(s.updated_at) DESC
    `),
  ])

  const state = actionState(actions)
  const signals = buildActionSignals({
    recalls,
    projects,
    sanitationRecords: sanitation.map(mapSanitation),
  }).map(signal => {
    const stored = state.get(`${signal.sourceType}:${signal.sourceRecordId}`)
    return stored ? {
      ...signal,
      persistedId: stored.id,
      status: stored.status || signal.status,
      assignedTo: stored.assigned_to || '',
      recommendation: stored.recommendation || signal.recommendation,
      outcome: stored.outcome_detail || stored.outcome_type || '',
      updatedAt: stored.updated_at,
    } : signal
  })

  const active = signals.filter(signal => !/completed|verified|dismissed|converted/i.test(signal.status))
  return {
    mode: 'shared',
    source_mode: 'Cloudflare D1 action center',
    signals,
    metrics: {
      total: signals.length,
      active: active.length,
      critical: active.filter(signal => signal.priority === 'Critical').length,
      assigned: active.filter(signal => signal.assignedTo).length,
      sales: active.filter(signal => ['recall', 'construction'].includes(signal.sourceType)).length,
      sanitation: active.filter(signal => signal.sourceType === 'sanitation').length,
    },
    loadedAt: now(),
  }
}

async function ensureSignal(db, signal) {
  const signalId = signal.persistedId || makeId('signal')
  const timestamp = now()
  await db.prepare(`
    INSERT INTO action_signals
      (id, organization_id, source_type, signal_type, source_record_id, facility_id, title, summary, source_name, source_url, priority, score, status, detected_at, created_at, updated_at)
    VALUES (?, 'startkleen', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(source_type, source_record_id) DO UPDATE SET
      facility_id=excluded.facility_id, title=excluded.title, summary=excluded.summary,
      source_name=excluded.source_name, source_url=excluded.source_url,
      priority=excluded.priority, score=excluded.score, updated_at=excluded.updated_at
  `).bind(
    signalId,
    signal.sourceType,
    signal.signalType || signal.sourceType,
    signal.sourceRecordId || signal.id,
    signal.facilityId || null,
    signal.title,
    signal.summary || '',
    signal.source || signal.sourceType,
    signal.sourceUrl || '',
    signal.priority || 'Medium',
    Number(signal.score || 0),
    signal.status || 'Open',
    signal.date || timestamp,
    timestamp,
    timestamp
  ).run()

  const stored = await all(db, `SELECT id FROM action_signals WHERE source_type = ? AND source_record_id = ? LIMIT 1`, [signal.sourceType, signal.sourceRecordId || signal.id])
  return stored[0]?.id || signalId
}

async function createLinkedRecord(db, actionType, signal, actionId, body) {
  const timestamp = now()
  const owner = body.assignedTo || body.owner || 'Travis Blevins'
  const dueAt = body.dueAt || new Date(Date.now() + 3 * 86_400_000).toISOString()

  if (actionType === 'create_crm') {
    const id = makeId('opportunity')
    await db.prepare(`
      INSERT INTO crm_opportunities
        (id, facility_id, territory_id, owner_user_id, name, stage, probability, annual_value, source_signal_type, source_record_id, next_step, notes, created_at, updated_at)
      VALUES (?, ?, 'territory_all', 'user_travis_blevins', ?, 'Lead', 10, ?, ?, ?, ?, ?, ?, ?)
    `).bind(id, signal.facilityId || null, signal.facility || signal.title, Number(body.annualValue || 500000), signal.sourceType, signal.sourceRecordId, signal.recommendation || '', `Created from Action Center: ${signal.summary || signal.title}`, timestamp, timestamp).run()
    return { entityType: 'crm_opportunity', entityId: id, status: 'Converted' }
  }

  if (actionType === 'open_sanitation') {
    const id = makeId('capa')
    const record = { title: `Corrective action: ${signal.title}`, status: 'Open', severity: signal.priority, owner, due: dueAt, sourceSignalId: actionId, sourceRecordId: signal.sourceRecordId, recommendation: signal.recommendation }
    await db.prepare(`
      INSERT INTO sanitation_records
        (id, organization_id, facility_id, module, record_type, title, status, severity, owner, due_at, record_date, record_json, created_at, updated_at)
      VALUES (?, 'startkleen', ?, 'nrs', 'corrective_action', ?, 'Open', ?, ?, ?, ?, ?, ?, ?)
    `).bind(id, signal.facilityId || null, record.title, signal.priority || 'High', owner, dueAt, timestamp, JSON.stringify(record), timestamp, timestamp).run()
    return { entityType: 'sanitation_record', entityId: id, status: 'Assigned' }
  }

  if (actionType === 'schedule_visit') {
    const id = makeId('event')
    const startsAt = body.startsAt || dueAt
    await db.prepare(`
      INSERT INTO calendar_events
        (id, organization_id, facility_id, title, event_type, starts_at, timezone, location, description, owner_user_id, status, created_at, updated_at)
      VALUES (?, 'startkleen', ?, ?, 'Facility visit', ?, 'America/Chicago', ?, ?, 'user_travis_blevins', 'Confirmed', ?, ?)
    `).bind(id, signal.facilityId || null, `Signal review visit: ${signal.facility || signal.title}`, startsAt, [signal.city, signal.state].filter(Boolean).join(', '), signal.recommendation || signal.summary || '', timestamp, timestamp).run()
    return { entityType: 'calendar_event', entityId: id, status: 'Scheduled' }
  }

  if (actionType === 'assign_task' && signal.facilityId) {
    const id = makeId('task')
    await db.prepare(`
      INSERT INTO facility_tasks
        (id, facility_id, title, description, priority, status, due_at, assigned_to, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 'Open', ?, ?, ?, ?)
    `).bind(id, signal.facilityId, signal.title, signal.recommendation || signal.summary || '', signal.priority || 'High', dueAt, owner, timestamp, timestamp).run()
    return { entityType: 'facility_task', entityId: id, status: 'Assigned' }
  }

  return { entityType: 'action_assignment', entityId: actionId, status: 'Assigned' }
}

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ mode: 'local', source_mode: 'Browser local fallback', signals: [], metrics: {} })
  return json(await loadActionCenter(env.DB))
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'D1 database not configured', mode: 'local' }, 503)
  const body = await request.json().catch(() => ({}))
  const signal = body.signal || {}
  const action = body.action

  try {
    if (action === 'create_action') {
      if (!signal.sourceType || !signal.title) return json({ error: 'A valid signal is required.' }, 400)
      const signalId = await ensureSignal(env.DB, signal)
      const recommendationId = makeId('recommendation')
      const assignmentId = makeId('assignment')
      const timestamp = now()
      const actionType = body.actionType || 'assign_task'
      const owner = body.assignedTo || 'Travis Blevins'

      await env.DB.prepare(`
        INSERT INTO action_recommendations (id, signal_id, action_type, recommendation, rationale, confidence, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'Accepted', ?, ?)
      `).bind(recommendationId, signalId, actionType, signal.recommendation || '', `Score ${signal.score || 0}; ${signal.priority || 'Medium'} priority`, Number(signal.score || 0), timestamp, timestamp).run()

      const linked = await createLinkedRecord(env.DB, actionType, signal, signalId, body)
      await env.DB.prepare(`
        INSERT INTO action_assignments (id, signal_id, recommendation_id, assigned_to, action_type, linked_entity_type, linked_entity_id, due_at, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(assignmentId, signalId, recommendationId, owner, actionType, linked.entityType, linked.entityId, body.dueAt || null, linked.status, timestamp, timestamp).run()

      await env.DB.prepare(`UPDATE action_signals SET status = ?, updated_at = ? WHERE id = ?`).bind(linked.status, timestamp, signalId).run()
      return json({ ok: true, signalId, assignmentId, ...linked })
    }

    if (action === 'resolve_action') {
      if (!signal.sourceType || !signal.sourceRecordId) return json({ error: 'Signal source identity is required.' }, 400)
      const signalId = await ensureSignal(env.DB, signal)
      const outcomeType = body.outcomeType || 'Completed'
      const timestamp = now()
      await env.DB.prepare(`
        INSERT INTO action_outcomes (id, signal_id, assignment_id, outcome_type, detail, verification_status, verified_by, verified_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(makeId('outcome'), signalId, body.assignmentId || null, outcomeType, body.detail || '', body.verificationStatus || (outcomeType === 'Verified' ? 'Verified' : 'Not required'), body.verifiedBy || 'Travis Blevins', outcomeType === 'Verified' ? timestamp : null, timestamp).run()
      await env.DB.prepare(`UPDATE action_signals SET status = ?, updated_at = ? WHERE id = ?`).bind(outcomeType, timestamp, signalId).run()
      return json({ ok: true, signalId, status: outcomeType })
    }

    return json({ error: 'Unsupported action-center action.' }, 400)
  } catch (error) {
    return json({ error: error.message || 'Action Center request failed.' }, 500)
  }
}
