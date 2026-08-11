const json = (d,s=200)=>Response.json(d,{status:s,headers:{'Cache-Control':'no-store'}});
export async function onRequestGet({request,env}){
 if(!env.DB) return json({tasks:[]});
 const url=new URL(request.url); const fid=url.searchParams.get('facility_id');
 const q=fid ? "SELECT * FROM facility_tasks WHERE facility_id=? ORDER BY CASE status WHEN 'Open' THEN 0 ELSE 1 END, due_at ASC" : "SELECT * FROM facility_tasks ORDER BY due_at ASC LIMIT 250";
 const stmt=env.DB.prepare(q); const {results}=fid? await stmt.bind(fid).all() : await stmt.all();
 return json({tasks:results});
}
