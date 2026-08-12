export async function scheduled(event, env, ctx){
  const cursor = Math.floor(Date.now()/900000) % 4; // rotates 0-3 every 15 min
  const url = `https://santera-v-3.pages.dev/api/sync?force=1&c=${cursor}`;
  ctx.waitUntil(
    fetch(url).then(r=>r.json()).then(d=>console.log(`CRON batch ${cursor}:`, d)).catch(e=>console.error(e))
  );
}
