const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
const makeId = prefix => `${prefix}_${crypto.randomUUID()}`
const now = () => new Date().toISOString()

async function all(db, sql, binds = []) {
  try { return (await db.prepare(sql).bind(...binds).all()).results || [] } catch { return [] }
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ mode: 'local', workspaces: [], members: [], messages: [], users: [], integrations: [] })
  const workspaceId = new URL(request.url).searchParams.get('workspace_id') || 'ai_workspace_startkleen'
  const [workspaces, members, messages, users, integrations] = await Promise.all([
    all(env.DB, `SELECT * FROM ai_workspaces WHERE status != 'Archived' ORDER BY updated_at DESC`),
    all(env.DB, `SELECT m.*, u.name, u.title, u.department FROM ai_workspace_members m LEFT JOIN organization_users u ON u.id=m.user_id WHERE m.workspace_id=? ORDER BY m.joined_at`, [workspaceId]),
    all(env.DB, `SELECT * FROM ai_workspace_messages WHERE workspace_id=? ORDER BY datetime(created_at) ASC LIMIT 250`, [workspaceId]),
    all(env.DB, `SELECT id,name,title,department,status FROM organization_users WHERE status='Active' ORDER BY name`),
    all(env.DB, `SELECT provider,display_name,status,last_sync_at FROM integration_connections ORDER BY display_name`),
  ])
  return json({ mode: 'shared', workspaceId, workspaces, members, messages, users, integrations })
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'D1 database not configured.' }, 503)
  const body = await request.json().catch(() => ({}))
  const timestamp = now()
  try {
    if (body.action === 'create_workspace') {
      if (!String(body.name || '').trim()) return json({ error: 'Workspace name is required.' }, 400)
      const id = makeId('ai_workspace')
      await env.DB.prepare(`INSERT INTO ai_workspaces (id,organization_id,name,purpose,status,created_by,created_at,updated_at) VALUES (?,'startkleen',?,?,'Active',?,?,?)`)
        .bind(id, body.name.trim(), body.purpose || '', body.createdBy || 'Travis Blevins', timestamp, timestamp).run()
      return json({ ok: true, id }, 201)
    }
    if (body.action === 'add_member') {
      if (!body.workspaceId || !body.userId) return json({ error: 'Workspace and user are required.' }, 400)
      const id = makeId('ai_member')
      await env.DB.prepare(`INSERT INTO ai_workspace_members (id,workspace_id,user_id,role,joined_at) VALUES (?,?,?,?,?) ON CONFLICT(workspace_id,user_id) DO UPDATE SET role=excluded.role`)
        .bind(id, body.workspaceId, body.userId, body.role || 'Member', timestamp).run()
      return json({ ok: true, id }, 201)
    }
    if (body.action === 'post_message') {
      if (!body.workspaceId || !String(body.body || '').trim()) return json({ error: 'Workspace and message are required.' }, 400)
      const id = makeId('ai_message')
      await env.DB.prepare(`INSERT INTO ai_workspace_messages (id,workspace_id,author_user_id,author_name,message_type,body,source_context,created_at) VALUES (?,?,?,?,?,?,?,?)`)
        .bind(id, body.workspaceId, body.authorUserId || null, body.authorName || 'Travis Blevins', body.messageType || 'user', body.body.trim(), body.sourceContext || '', timestamp).run()
      await env.DB.prepare(`UPDATE ai_workspaces SET updated_at=? WHERE id=?`).bind(timestamp, body.workspaceId).run()
      return json({ ok: true, id, createdAt: timestamp }, 201)
    }
    return json({ error: 'Unsupported AI workspace action.' }, 400)
  } catch (error) {
    return json({ error: error.message || 'AI workspace request failed.' }, 500)
  }
}
