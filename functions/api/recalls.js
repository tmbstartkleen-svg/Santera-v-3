export async function onRequestGet({env}){
  try{
    const {results} = await env.DB.prepare("SELECT * FROM recall_events ORDER BY created_at DESC LIMIT 100").all().catch(async()=>{
      return await env.DB.prepare("SELECT * FROM recalls ORDER BY created_at DESC LIMIT 100").all().catch(()=>({results:[]}))
    });
    return Response.json({recalls: results, count: results.length});
  }catch(e){
    return Response.json({recalls: [], count: 0, error: String(e)});
  }
}
