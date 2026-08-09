const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
const makeId = prefix => `${prefix}_${crypto.randomUUID()}`
const now = () => new Date().toISOString()
const clean = value => String(value ?? '').trim()
async function all(db, sql, binds = []) { try { return (await db.prepare(sql).bind(...binds).all()).results || [] } catch { return [] } }
async function first(db, sql, binds = []) { try { return await db.prepare(sql).bind(...binds).first() } catch { return null } }

export function nextRecurringDate(value, rule) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime()) || !rule) return null
  if (rule === 'Daily') date.setUTCDate(date.getUTCDate() + 1)
  else if (rule === 'Weekdays') { do { date.setUTCDate(date.getUTCDate() + 1) } while ([0, 6].includes(date.getUTCDay())) }
  else if (rule === 'Weekly') date.setUTCDate(date.getUTCDate() + 7)
  else if (rule === 'Monthly') date.setUTCMonth(date.getUTCMonth() + 1)
  else if (rule === 'Quarterly') date.setUTCMonth(date.getUTCMonth() + 3)
  else if (rule === 'Yearly') date.setUTCFullYear(date.getUTCFullYear() + 1)
  else return null
  return date.toISOString()
}

export function workloadHealth(tasks = [], nowValue = Date.now()) {
  const open = tasks.filter(task => task.status !== 'Completed')
  const overdue = open.filter(task => task.due_at && new Date(task.due_at).getTime() < nowValue).length
  const estimatedMinutes = open.reduce((sum, task) => sum + Number(task.estimated_minutes || 0), 0)
  return { open: open.length, overdue, estimatedMinutes, hours: Math.round(estimatedMinutes / 6) / 10 }
}

async function actorFor(db, request) {
  const url = new URL(request.url)
  if (['localhost', '127.0.0.1'].includes(url.hostname)) return { id: 'user_travis_blevins', name: 'Travis Blevins', permissions: ['tasks.delegate', 'security.manage'] }
  const email = clean(request.headers.get('cf-access-authenticated-user-email')).toLowerCase()
  if (!email) return null
  const actor = await first(db, `SELECT u.id,u.name,u.status,r.permissions_json FROM organization_users u LEFT JOIN user_security_profiles s ON s.user_id=u.id LEFT JOIN access_roles r ON r.role_key=s.role_key WHERE lower(u.email)=?`, [email])
  if (!actor || actor.status === 'Inactive') return null
  try { actor.permissions = JSON.parse(actor.permissions_json || '[]') } catch { actor.permissions = [] }
  return actor
}

async function activity(db, actor, eventType, detail, workItemId = null, planId = null) {
  await db.prepare(`INSERT INTO planner_activity (id,organization_id,work_item_id,plan_id,actor_user_id,actor_name,event_type,detail,created_at) VALUES (?,'startkleen',?,?,?,?,?,?,?)`)
    .bind(makeId('planner_event'), workItemId, planId, actor.id, actor.name, eventType, detail, now()).run()
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ mode: 'local', plans: [], tasks: [], users: [], integrations: [], comments: [], activity: [] })
  const actor = await actorFor(env.DB, request)
  if (!actor) return json({ error: 'Authenticated company identity required.' }, 401)
  const [plans, tasks, users, integrations, comments, plannerActivity] = await Promise.all([
    all(env.DB, `SELECT p.*,m.department,m.plan_type,m.visibility,m.color,m.starts_at AS plan_starts_at,m.target_at,m.completion_percent,u.name AS owner_name FROM work_plans p LEFT JOIN work_plan_metadata m ON m.plan_id=p.id LEFT JOIN organization_users u ON u.id=p.owner_user_id WHERE p.status!='Archived' ORDER BY p.updated_at DESC`),
    all(env.DB, `SELECT w.*,u.name AS assigned_to_name,u.title AS assigned_to_title,u.department AS assigned_to_department,f.name AS facility_name,p.name AS plan_name,d.recurrence_rule,d.recurrence_parent_id,d.estimated_minutes,d.actual_minutes,d.progress_percent,d.tags,d.checklist_json,d.dependency_item_id,d.blocked_reason,d.source_type,d.source_id,cb.name AS completed_by_name,(SELECT COUNT(*) FROM work_item_comments c WHERE c.work_item_id=w.id) AS comment_count FROM work_items w LEFT JOIN work_item_details d ON d.work_item_id=w.id LEFT JOIN organization_users u ON u.id=w.assigned_to_user_id LEFT JOIN organization_users cb ON cb.id=d.completed_by_user_id LEFT JOIN facilities f ON f.id=w.facility_id LEFT JOIN work_plans p ON p.id=w.plan_id ORDER BY CASE w.status WHEN 'Completed' THEN 1 ELSE 0 END,datetime(w.due_at),datetime(w.created_at) DESC LIMIT 1000`),
    all(env.DB, `SELECT id,name,title,department,status FROM organization_users WHERE status='Active' ORDER BY name`),
    all(env.DB, `SELECT provider,display_name,status,last_sync_at FROM integration_connections ORDER BY display_name`),
    all(env.DB, `SELECT c.*,u.name AS author_display_name FROM work_item_comments c LEFT JOIN organization_users u ON u.id=c.author_user_id ORDER BY c.created_at DESC LIMIT 500`),
    all(env.DB, `SELECT * FROM planner_activity ORDER BY created_at DESC LIMIT 200`),
  ])
  return json({ mode: 'shared', actor, plans, tasks, users, integrations, comments, activity: plannerActivity })
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'D1 database not configured.' }, 503)
  const actor = await actorFor(env.DB, request)
  if (!actor) return json({ error: 'Authenticated company identity required.' }, 401)
  const body = await request.json().catch(() => ({})); const timestamp = now()
  try {
    if (body.action === 'create_plan') {
      if (!clean(body.name)) return json({ error: 'Plan name is required.' }, 400)
      const planId = makeId('plan')
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO work_plans (id,organization_id,name,description,owner_user_id,status,created_at,updated_at) VALUES (?,'startkleen',?,?,?,'Active',?,?)`).bind(planId, clean(body.name), clean(body.description), clean(body.ownerUserId)||actor.id, timestamp, timestamp),
        env.DB.prepare(`INSERT INTO work_plan_metadata (plan_id,organization_id,department,plan_type,visibility,color,starts_at,target_at,completion_percent,created_by_user_id,updated_by_user_id,created_at,updated_at) VALUES (?,'startkleen',?,?,?,?,?,?,0,?,?,?,?)`).bind(planId, clean(body.department), clean(body.planType)||'Shared plan', clean(body.visibility)||'Company', clean(body.color)||'Gold', clean(body.startsAt)||null, clean(body.targetAt)||null, actor.id, actor.id, timestamp, timestamp),
      ])
      await activity(env.DB, actor, 'plan_created', `Created plan ${clean(body.name)}`, null, planId)
      return json({ ok: true, id: planId }, 201)
    }
    if (body.action === 'save_task') {
      if (!clean(body.title)) return json({ error: 'Task title is required.' }, 400)
      const workId = body.id || makeId('work')
      const existing = body.id ? await first(env.DB, `SELECT assigned_to_user_id,delegated_by_user_id,status FROM work_items WHERE id=?`, [workId]) : null
      const isAdmin = actor.permissions.includes('security.manage')
      if (existing && !isAdmin && ![existing.assigned_to_user_id, existing.delegated_by_user_id].includes(actor.id)) return json({ error: 'You can only update work assigned by or to you.' }, 403)
      let calendarEventId = body.calendarEventId || null
      if (body.addToCalendar && body.dueAt) {
        calendarEventId ||= makeId('event')
        const startsAt = body.startsAt || body.reminderAt || body.dueAt
        await env.DB.prepare(`INSERT INTO calendar_events (id,organization_id,facility_id,title,event_type,starts_at,ends_at,timezone,description,owner_user_id,status,created_at,updated_at) VALUES (?,'startkleen',?,?,'Delegated task',?,?,'America/Chicago',?,?,'Confirmed',?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,starts_at=excluded.starts_at,ends_at=excluded.ends_at,description=excluded.description,owner_user_id=excluded.owner_user_id,updated_at=excluded.updated_at`)
          .bind(calendarEventId, body.facilityId || null, clean(body.title), startsAt, body.dueAt, clean(body.description), body.assignedToUserId || null, timestamp, timestamp).run()
      }
      const status = body.status || 'To Do'; const completedAt = status === 'Completed' ? (body.completedAt || timestamp) : null
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO work_items (id,organization_id,plan_id,facility_id,title,description,priority,status,assigned_to_user_id,delegated_by_user_id,delegated_by_name,starts_at,due_at,reminder_at,calendar_event_id,provider_sync_status,completed_at,created_at,updated_at) VALUES (?,'startkleen',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, ?,?) ON CONFLICT(id) DO UPDATE SET plan_id=excluded.plan_id,facility_id=excluded.facility_id,title=excluded.title,description=excluded.description,priority=excluded.priority,status=excluded.status,assigned_to_user_id=excluded.assigned_to_user_id,starts_at=excluded.starts_at,due_at=excluded.due_at,reminder_at=excluded.reminder_at,calendar_event_id=excluded.calendar_event_id,provider_sync_status=excluded.provider_sync_status,completed_at=excluded.completed_at,updated_at=excluded.updated_at`)
          .bind(workId, body.planId || 'plan_company_priorities', body.facilityId || null, clean(body.title), clean(body.description), body.priority || 'Medium', status, body.assignedToUserId || null, body.delegatedByUserId || actor.id, body.delegatedByName || actor.name, body.startsAt || null, body.dueAt || null, body.reminderAt || null, calendarEventId, calendarEventId ? 'Ready for provider sync' : 'Santera only', completedAt, body.createdAt || timestamp, timestamp),
        env.DB.prepare(`INSERT INTO work_item_details (work_item_id,organization_id,recurrence_rule,recurrence_parent_id,estimated_minutes,actual_minutes,progress_percent,tags,checklist_json,dependency_item_id,blocked_reason,source_type,source_id,completed_by_user_id,updated_by_user_id,created_at,updated_at) VALUES (?,'startkleen',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(work_item_id) DO UPDATE SET recurrence_rule=excluded.recurrence_rule,estimated_minutes=excluded.estimated_minutes,actual_minutes=excluded.actual_minutes,progress_percent=excluded.progress_percent,tags=excluded.tags,checklist_json=excluded.checklist_json,dependency_item_id=excluded.dependency_item_id,blocked_reason=excluded.blocked_reason,completed_by_user_id=excluded.completed_by_user_id,updated_by_user_id=excluded.updated_by_user_id,updated_at=excluded.updated_at`)
          .bind(workId, clean(body.recurrenceRule), body.recurrenceParentId || null, Number(body.estimatedMinutes||0), Number(body.actualMinutes||0), status==='Completed'?100:Number(body.progressPercent||0), clean(body.tags), JSON.stringify(body.checklist||[]), body.dependencyItemId||null, clean(body.blockedReason), clean(body.sourceType)||'Manual', clean(body.sourceId), status==='Completed'?actor.id:null, actor.id, body.createdAt||timestamp, timestamp),
      ])
      if (body.assignedToUserId && (!existing || existing.assigned_to_user_id !== body.assignedToUserId)) {
        await env.DB.prepare(`INSERT INTO notifications (id,organization_id,user_id,category,title,body,entity_type,entity_id,created_at) VALUES (?,'startkleen',?,'assignment',?,?,'work_item',?,?)`)
          .bind(makeId('notification'), body.assignedToUserId, `Task delegated: ${clean(body.title)}`, clean(body.description)||`Due ${body.dueAt||'date pending'}`, workId, timestamp).run()
      }
      await activity(env.DB, actor, existing ? 'task_updated' : 'task_created', `${clean(body.title)} · ${status}`, workId, body.planId||'plan_company_priorities')
      let recurringTaskId = null
      if (status === 'Completed' && body.recurrenceRule && body.dueAt && existing?.status !== 'Completed') {
        const nextDue = nextRecurringDate(body.dueAt, body.recurrenceRule)
        if (nextDue) {
          recurringTaskId = makeId('work')
          const nextReminder = body.reminderAt ? nextRecurringDate(body.reminderAt, body.recurrenceRule) : null
          await env.DB.batch([
            env.DB.prepare(`INSERT INTO work_items (id,organization_id,plan_id,facility_id,title,description,priority,status,assigned_to_user_id,delegated_by_user_id,delegated_by_name,due_at,reminder_at,provider_sync_status,created_at,updated_at) VALUES (?,'startkleen',?,?,?,?,?,'To Do',?,?,?,?,?,'Santera only',?,?)`).bind(recurringTaskId,body.planId||'plan_company_priorities',body.facilityId||null,clean(body.title),clean(body.description),body.priority||'Medium',body.assignedToUserId||null,actor.id,actor.name,nextDue,nextReminder,timestamp,timestamp),
            env.DB.prepare(`INSERT INTO work_item_details (work_item_id,organization_id,recurrence_rule,recurrence_parent_id,estimated_minutes,progress_percent,tags,checklist_json,source_type,source_id,updated_by_user_id,created_at,updated_at) VALUES (?,'startkleen',?,?,?,0,?,?,'Recurring',?,?,?,?)`).bind(recurringTaskId,clean(body.recurrenceRule),workId,Number(body.estimatedMinutes||0),clean(body.tags),JSON.stringify(body.checklist||[]),workId,actor.id,timestamp,timestamp),
          ])
          await activity(env.DB, actor, 'recurrence_created', `Created next ${body.recurrenceRule.toLowerCase()} occurrence`, recurringTaskId, body.planId||'plan_company_priorities')
        }
      }
      return json({ ok: true, id: workId, calendarEventId, recurringTaskId }, body.id ? 200 : 201)
    }
    if (body.action === 'add_comment') {
      if (!clean(body.workItemId) || !clean(body.body)) return json({ error: 'Task and comment are required.' }, 400)
      const commentId=makeId('comment')
      await env.DB.prepare(`INSERT INTO work_item_comments (id,organization_id,work_item_id,author_user_id,author_name,body,created_at) VALUES (?,'startkleen',?,?,?,?,?)`).bind(commentId,clean(body.workItemId),actor.id,actor.name,clean(body.body),timestamp).run()
      await activity(env.DB,actor,'comment_added',clean(body.body).slice(0,140),clean(body.workItemId),null)
      return json({ok:true,id:commentId},201)
    }
    if (body.action === 'archive_plan') {
      if (!clean(body.planId)) return json({error:'Plan is required.'},400)
      await env.DB.prepare(`UPDATE work_plans SET status='Archived',updated_at=? WHERE id=?`).bind(timestamp,clean(body.planId)).run()
      await activity(env.DB,actor,'plan_archived','Archived company plan',null,clean(body.planId))
      return json({ok:true})
    }
    return json({ error: 'Unsupported planner action.' }, 400)
  } catch (error) { return json({ error: error.message || 'Planner request failed.' }, 500) }
}
