const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function onRequestGet({request,env}){
 if(!env.DB)return json({events:[]}); const facilityId=new URL(request.url).searchParams.get('facility_id'); if(!facilityId)return json({error:'facility_id required'},400);
 const {results}=await env.DB.prepare('SELECT * FROM facility_timeline WHERE facility_id=? ORDER BY event_at DESC LIMIT 250').bind(facilityId).all(); return json({events:results});
}
