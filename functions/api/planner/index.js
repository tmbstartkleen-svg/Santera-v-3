const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
const makeId = prefix => `${prefix}_${crypto.randomUUID()}`
const now = () => new Date().toISOString()
async function all(db, sql, binds = []) { try { return (await db.prepare(sql).bind(...binds).all()).results || [] } catch { return [] } }

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ mode: 'local', plans: [], tasks: [], users: [], integrations: [] })
  const [plans, tasks, users, integrations] = await Promise.all([
    all(env.DB, `SELECT * FROM work_plans WHERE status!='Archived' ORDER BY updated_at DESC`),
    all(env.DB, `SELECT w.*, u.name AS assigned_to_name, u.title AS assigned_to_title, f.name AS facility_name FROM work_items w LEFT JOIN organization_users u ON u.id=w.assigned_to_user_id LEFT JOIN facilities f ON f.id=w.facility_id ORDER BY CASE w.status WHEN 'Completed' THEN 1 ELSE 0 END, datetime(w.due_at), datetime(w.created_at) DESC LIMIT 500`),
    all(env.DB, `SELECT id,name,title,department,status FROM organization_users WHERE status='Active' ORDER BY name`),
    all(env.DB, `SELECT provider,display_name,status,last_sync_at FROM integration_connections ORDER BY display_name`),
  ])
  return json({ mode: 'shared', plans, tasks, users, integrations })
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'D1 database not configured.' }, 503)
  const body = await request.json().catch(() => ({})); const timestamp = now()
  try {
    if (body.action === 'create_plan') {
      if (!String(body.name || '').trim()) return json({ error: 'Plan name is required.' }, 400)
      const id = makeId('plan')
      await env.DB.prepare(`INSERT INTO work_plans (id,organization_id,name,description,owner_user_id,status,created_at,updated_at) VALUES (?,'startkleen',?,?,?,'Active',?,?)`)
        .bind(id, body.name.trim(), body.description || '', body.ownerUserId || null, timestamp, timestamp).run()
      return json({ ok: true, id }, 201)
    }
    if (body.action === 'save_task') {
      if (!String(body.title || '').trim()) return json({ error: 'Task title is required.' }, 400)
      const id = body.id || makeId('work')
      let calendarEventId = body.calendarEventId || null
      if (body.addToCalendar && body.dueAt) {
        calendarEventId ||= makeId('event')
        const startsAt = body.startsAt || body.reminderAt || body.dueAt
        await env.DB.prepare(`INSERT INTO calendar_events (id,organization_id,facility_id,title,event_type,starts_at,ends_at,timezone,description,owner_user_id,status,created_at,updated_at) VALUES (?,'startkleen',?,?, 'Delegated task',?,?,'America/Chicago',?,?, 'Confirmed',?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,starts_at=excluded.starts_at,ends_at=excluded.ends_at,description=excluded.description,owner_user_id=excluded.owner_user_id,updated_at=excluded.updated_at`)
          .bind(calendarEventId, body.facilityId || null, body.title.trim(), startsAt, body.dueAt, body.description || '', body.assignedToUserId || null, timestamp, timestamp).run()
      }
      const status = body.status || 'To Do'; const completedAt = status === 'Completed' ? (body.completedAt || timestamp) : null
      await env.DB.prepare(`INSERT INTO work_items (id,organization_id,plan_id,facility_id,title,description,priority,status,assigned_to_user_id,delegated_by_user_id,delegated_by_name,starts_at,due_at,reminder_at,calendar_event_id,provider_sync_status,completed_at,created_at,updated_at) VALUES (?,'startkleen',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, ?,?) ON CONFLICT(id) DO UPDATE SET plan_id=excluded.plan_id,facility_id=excluded.facility_id,title=excluded.title,description=excluded.description,priority=excluded.priority,status=excluded.status,assigned_to_user_id=excluded.assigned_to_user_id,starts_at=excluded.starts_at,due_at=excluded.due_at,reminder_at=excluded.reminder_at,calendar_event_id=excluded.calendar_event_id,provider_sync_status=excluded.provider_sync_status,completed_at=excluded.completed_at,updated_at=excluded.updated_at`)
        .bind(id, body.planId || 'plan_company_priorities', body.facilityId || null, body.title.trim(), body.description || '', body.priority || 'Medium', status, body.assignedToUserId || null, body.delegatedByUserId || null, body.delegatedByName || 'Travis Blevins', body.startsAt || null, body.dueAt || null, body.reminderAt || null, calendarEventId, calendarEventId ? 'Ready for provider sync' : 'Santera only', completedAt, body.createdAt || timestamp, timestamp).run()
      if (body.assignedToUserId) {
        await env.DB.prepare(`INSERT INTO notifications (id,organization_id,user_id,category,title,body,entity_type,entity_id,created_at) VALUES (?,'startkleen',?,'assignment',?,?, 'work_item',?,?)`)
          .bind(makeId('notification'), body.assignedToUserId, `Task delegated: ${body.title.trim()}`, body.description || `Due ${body.dueAt || 'date pending'}`, id, timestamp).run()
      }
      return json({ ok: true, id, calendarEventId }, body.id ? 200 : 201)
    }
    return json({ error: 'Unsupported planner action.' }, 400)
  } catch (error) { return json({ error: error.message || 'Planner request failed.' }, 500) }
}
