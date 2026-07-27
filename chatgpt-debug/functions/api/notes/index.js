const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const now = () => new Date().toISOString();
async function addTimeline(db, facilityId, eventType, title, detail = '', sourceId = '', createdBy = 'System') {
  const timestamp = now();
  await db.prepare(`INSERT INTO facility_timeline (id,facility_id,event_type,title,detail,source_id,event_at,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?)`)
    .bind(crypto.randomUUID(), facilityId, eventType, title, detail, sourceId, timestamp, createdBy, timestamp).run();
}

export async function onRequestPost({request,env}){const d=await request.json();if(!env.DB)return json({error:'D1 database not configured'},503);if(!d.facility_id||!d.body)return json({error:'facility_id and body are required'},400);const id=crypto.randomUUID();const timestamp=now();await env.DB.prepare('INSERT INTO facility_notes (id,facility_id,body,created_at) VALUES (?,?,?,?)').bind(id,d.facility_id,d.body,timestamp).run();await addTimeline(env.DB,d.facility_id,'note','Note added',d.body.slice(0,240),id,d.created_by||'Travis Blevins');return json({ok:true,id});}
