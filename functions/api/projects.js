export async function onRequestGet({env}){
  try{
    const {results} = await env.DB.prepare("SELECT * FROM construction_projects ORDER BY created_at DESC LIMIT 100").all().catch(async()=>{
      return await env.DB.prepare("SELECT * FROM projects ORDER BY created_at DESC LIMIT 100").all().catch(()=>({results:[]}))
    });
    return Response.json({projects: results, count: results.length});
  }catch(e){
    return Response.json({projects: [], count: 0, error: String(e)});
  }
}
