export async function onRequestGet({env}){
  const {results} = await env.DB.prepare("SELECT * FROM sync_runs ORDER BY started_at DESC LIMIT 10").all().catch(()=>({results:[]}));
  return Response.json({last_runs: results, next_in: "15 min", schedule: "0,15,30,45 * * * *", rotating_batches: "0-3"});
}
