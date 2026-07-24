const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const now = () => new Date().toISOString();
async function addTimeline(db, facilityId, eventType, title, detail = '', sourceId = '', createdBy = 'System') {
  const timestamp = now();
  await db.prepare(`INSERT INTO facility_timeline (id,facility_id,event_type,title,detail,source_id,event_at,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?)`)
    .bind(crypto.randomUUID(), facilityId, eventType, title, detail, sourceId, timestamp, createdBy, timestamp).run();
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ tasks: [] });
  const url = new URL(request.url); const facilityId = url.searchParams.get('facility_id');
  const query = facilityId ? `SELECT *
FROM facility_tasks
WHERE facility_id=?
ORDER BY
  CASE status
    WHEN 'Open' THEN 0
    ELSE 1
  END,
  due_at ASC,
  created_at DESC` : 'SELECT * FROM facility_tasks ORDER BY due_at ASC, created_at DESC LIMIT 250';
  const statement = env.DB.prepare(query); const { results } = facilityId ? await statement.bind(facilityId).all() : await statement.all();
  return json({ tasks: results });
}
export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error:'D1 database not configured' },503);
  const d=await request.json(); if(!d.facility_id||!d.title) return json({error:'facility_id and title required'},400);
  const id=d.id||crypto.randomUUID(); const timestamp=now(); const status=d.status||'Open'; const completed=status==='Completed'?(d.completed_at||timestamp):null;
  await env.DB.prepare(`INSERT INTO facility_tasks (id,facility_id,title,description,priority,status,due_at,completed_at,assigned_to,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,description=excluded.description,priority=excluded.priority,status=excluded.status,due_at=excluded.due_at,completed_at=excluded.completed_at,assigned_to=excluded.assigned_to,updated_at=excluded.updated_at`)
    .bind(id,d.facility_id,d.title,d.description||'',d.priority||'Medium',status,d.due_at||null,completed,d.assigned_to||'Travis Blevins',d.created_at||timestamp,timestamp).run();
  await addTimeline(env.DB,d.facility_id,'task',status==='Completed'?'Task completed':'Task saved',d.title,id,d.assigned_to||'Travis Blevins');
  return json({ok:true,id});
}
export async function onRequestDelete({ request, env }) {
  if (!env.DB) return json({error:'D1 database not configured'},503); const id=new URL(request.url).searchParams.get('id'); if(!id)return json({error:'id required'},400);
  await env.DB.prepare('DELETE FROM facility_tasks WHERE id=?').bind(id).run(); return json({ok:true});
}
