function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
}
function id(prefix) { return `${prefix}_${crypto.randomUUID()}` }
function now() { return new Date().toISOString() }
async function safeAll(db, sql, binds = []) {
  try { return (await db.prepare(sql).bind(...binds).all()).results || [] } catch { return [] }
}
async function recordAudit(db, { actorId = '', actorName = 'Travis Blevins', action, entityType, entityId = '', summary = '' }) {
  await db.prepare(`INSERT INTO audit_log (id, actor_id, actor_name, action, entity_type, entity_id, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(id('audit'), actorId, actorName, action, entityType, entityId, summary, now()).run()
}
async function recordActivity(db, { actorId = '', actorName = 'Travis Blevins', eventType, title, detail = '', entityType = '', entityId = '' }) {
  await db.prepare(`INSERT INTO organization_activity (id, actor_id, actor_name, event_type, title, detail, entity_type, entity_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(id('activity'), actorId, actorName, eventType, title, detail, entityType, entityId, now()).run()
}

export async function onRequestGet({ env }) {
  const db = env.DB
  const [users, notifications, activity, audit, assignments, orgChartDocuments, orgChartNodes] = await Promise.all([
    safeAll(db, `SELECT * FROM organization_users ORDER BY CASE status WHEN 'Active' THEN 0 ELSE 1 END, name ASC`),
    safeAll(db, `SELECT * FROM notifications ORDER BY created_at DESC LIMIT 100`),
    safeAll(db, `SELECT * FROM organization_activity ORDER BY created_at DESC LIMIT 100`),
    safeAll(db, `SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 150`),
    safeAll(db, `SELECT * FROM facility_assignments WHERE ended_at IS NULL ORDER BY created_at DESC`),
    safeAll(db, `SELECT * FROM organization_chart_documents ORDER BY created_at DESC LIMIT 25`),
    safeAll(db, `SELECT * FROM organization_chart_nodes ORDER BY sort_order, display_name`),
  ])
  return json({ users, notifications, activity, audit, assignments, orgChartDocuments, orgChartNodes })
}

export async function onRequestPost({ request, env }) {
  const db = env.DB
  const body = await request.json().catch(() => ({}))
  const action = body.action
  try {
    if (action === 'create_user') {
      if (!body.name || !body.email) return json({ error: 'Name and email are required.' }, 400)
      const userId = id('user'); const timestamp = now()
      await db.prepare(`INSERT INTO organization_users (id, organization_id, name, email, title, role, territory, department, manager_id, status, created_at, updated_at) VALUES (?, 'startkleen', ?, ?, ?, ?, ?, ?, '', 'Active', ?, ?)`)
        .bind(userId, body.name.trim(), body.email.trim().toLowerCase(), body.title || '', body.role || 'Sales Representative', body.territory || '', body.department || 'Sales', timestamp, timestamp).run()
      await recordActivity(db, { eventType: 'user_created', title: `${body.name} joined the Santera workspace`, detail: `${body.role || 'Sales Representative'} · ${body.department || 'Sales'}`, entityType: 'user', entityId: userId })
      await recordAudit(db, { action: 'create', entityType: 'user', entityId: userId, summary: `Created ${body.name} as ${body.role || 'Sales Representative'}` })
      return json({ ok: true, id: userId }, 201)
    }
    if (action === 'assign_facility') {
      if (!body.facility_id || !body.user_id) return json({ error: 'Facility and user are required.' }, 400)
      const assignmentId = id('assignment'); const timestamp = now()
      await db.prepare(`UPDATE facility_assignments SET ended_at = ? WHERE facility_id = ? AND assignment_type = ? AND ended_at IS NULL`).bind(timestamp, body.facility_id, body.assignment_type || 'Facility owner').run()
      await db.prepare(`INSERT INTO facility_assignments (id, facility_id, user_id, assignment_type, created_by, created_at, ended_at) VALUES (?, ?, ?, ?, 'Travis Blevins', ?, NULL)`)
        .bind(assignmentId, body.facility_id, body.user_id, body.assignment_type || 'Facility owner', timestamp).run()
      const user = await db.prepare(`SELECT name FROM organization_users WHERE id = ?`).bind(body.user_id).first()
      const facility = await db.prepare(`SELECT name FROM facilities WHERE id = ?`).bind(body.facility_id).first()
      await recordActivity(db, { eventType: 'facility_assigned', title: `${facility?.name || 'Facility'} assigned to ${user?.name || 'team member'}`, detail: body.assignment_type || 'Facility owner', entityType: 'facility', entityId: body.facility_id })
      await recordAudit(db, { action: 'assign', entityType: 'facility', entityId: body.facility_id, summary: `${body.assignment_type || 'Facility owner'}: ${user?.name || body.user_id}` })
      return json({ ok: true, id: assignmentId }, 201)
    }
    if (action === 'mark_notification_read') {
      if (!body.id) return json({ error: 'Notification id is required.' }, 400)
      await db.prepare(`UPDATE notifications SET read_at = ? WHERE id = ?`).bind(now(), body.id).run()
      return json({ ok: true })
    }
    if (action === 'save_org_chart_document') {
      if (!body.file_name) return json({ error: 'File name is required.' }, 400)
      const documentId = id('org_chart'); const timestamp = now()
      await db.prepare(`INSERT INTO organization_chart_documents (id,organization_id,file_name,mime_type,file_size,storage_provider,external_url,status,uploaded_by,created_at) VALUES (?,'startkleen',?,?,?,?,?,?,?,?)`)
        .bind(documentId, body.file_name, body.mime_type || '', Number(body.file_size || 0), body.storage_provider || 'Browser preview', body.external_url || '', body.status || 'Staged', body.uploaded_by || 'Travis Blevins', timestamp).run()
      await recordActivity(db, { eventType: 'org_chart_uploaded', title: 'Organization chart staged', detail: body.file_name, entityType: 'organization_chart', entityId: documentId })
      await recordAudit(db, { action: 'upload', entityType: 'organization_chart', entityId: documentId, summary: `Staged ${body.file_name}` })
      return json({ ok: true, id: documentId }, 201)
    }
    if (action === 'save_org_chart_node') {
      if (!body.display_name) return json({ error: 'Display name is required.' }, 400)
      const nodeId = body.id || id('org_node'); const timestamp = now()
      await db.prepare(`INSERT INTO organization_chart_nodes (id,organization_id,user_id,display_name,title,department,manager_node_id,sort_order,created_at,updated_at) VALUES (?,'startkleen',?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET user_id=excluded.user_id,display_name=excluded.display_name,title=excluded.title,department=excluded.department,manager_node_id=excluded.manager_node_id,sort_order=excluded.sort_order,updated_at=excluded.updated_at`)
        .bind(nodeId, body.user_id || null, body.display_name, body.title || '', body.department || '', body.manager_node_id || null, Number(body.sort_order || 0), body.created_at || timestamp, timestamp).run()
      return json({ ok: true, id: nodeId }, body.id ? 200 : 201)
    }
    return json({ error: 'Unsupported action.' }, 400)
  } catch (error) {
    return json({ error: error.message || 'Collaboration request failed.' }, 500)
  }
}
