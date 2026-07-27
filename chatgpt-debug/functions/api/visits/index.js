const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const now = () => new Date().toISOString();
async function addTimeline(db, facilityId, eventType, title, detail = '', sourceId = '', createdBy = 'System') {
  const timestamp = now();
  await db.prepare(`INSERT INTO facility_timeline (id,facility_id,event_type,title,detail,source_id,event_at,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?)`)
    .bind(crypto.randomUUID(), facilityId, eventType, title, detail, sourceId, timestamp, createdBy, timestamp).run();
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ visits: [] });
  const facilityId = new URL(request.url).searchParams.get('facility_id');
  if (!facilityId) return json({ error: 'facility_id required' }, 400);
  const { results } = await env.DB.prepare('SELECT * FROM facility_visits WHERE facility_id=? ORDER BY started_at DESC').bind(facilityId).all();
  return json({ visits: results });
}
export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'D1 database not configured' }, 503);
  const d = await request.json();
  if (!d.facility_id) return json({ error: 'facility_id required' }, 400);
  const id = d.id || crypto.randomUUID(); const timestamp = now();
  const started = d.started_at || timestamp; const ended = d.ended_at || null;
  const duration = d.duration_minutes ?? (ended ? Math.max(0, Math.round((new Date(ended)-new Date(started))/60000)) : null);
  await env.DB.prepare(`INSERT INTO facility_visits (id,facility_id,visit_type,status,started_at,ended_at,duration_minutes,summary,outcome,next_step,created_by,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET visit_type=excluded.visit_type,status=excluded.status,started_at=excluded.started_at,ended_at=excluded.ended_at,duration_minutes=excluded.duration_minutes,summary=excluded.summary,outcome=excluded.outcome,next_step=excluded.next_step,updated_at=excluded.updated_at`)
    .bind(id,d.facility_id,d.visit_type||'Site visit',d.status||'Completed',started,ended,duration,d.summary||'',d.outcome||'',d.next_step||'',d.created_by||'Travis Blevins',timestamp,timestamp).run();
  await addTimeline(env.DB,d.facility_id,'visit',d.status==='In Progress'?'Visit started':'Visit recorded',d.summary||d.outcome||'',id,d.created_by||'Travis Blevins');
  return json({ ok:true,id });
}
export async function onRequestDelete({ request, env }) {
  if (!env.DB) return json({ error: 'D1 database not configured' }, 503);
  const id = new URL(request.url).searchParams.get('id'); if (!id) return json({ error:'id required' },400);
  await env.DB.prepare('DELETE FROM facility_visits WHERE id=?').bind(id).run(); return json({ok:true});
}
