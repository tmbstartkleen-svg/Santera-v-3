const START_DATE = '20260301';
const USDA_PAGE_ENDPOINT = 'https://r.jina.ai/https://www.fsis.usda.gov/recalls';
const QUERIES = [
  '"food processing plant" (construction OR expansion) United States',
  '"meat processing plant" (construction OR expansion) United States',
  '"dairy plant" (construction OR expansion) United States',
  '"beverage facility" (construction OR expansion) United States'
];
const json = (d,s=200)=>Response.json(d,{status:s, headers:{'Cache-Control':'no-store'}});
const clean = v=>String(v??'').trim();
const cleanDate = v=>{
  const t=clean(v); const m=t.match(/\b(20\d{2})[-/]?(\d{2})[-/]?(\d{2})\b/);
  if(m) return `${m[1]}${m[2]}${m[3]}`; const p=new Date(t);
  if(!isNaN(p)) return `${p.getUTCFullYear()}${String(p.getUTCMonth()+1).padStart(2,'0')}${String(p.getUTCDate()).padStart(2,'0')}`; return '';
};
const slug = v=>clean(v).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,120);
const stableId=(pre,...parts)=>`${pre}-${slug(parts.filter(Boolean).join('-'))||crypto.randomUUID()}`;

export async function onRequestGet({request, env}){
  const url = new URL(request.url);
  const force = url.searchParams.get('force')==='1';
  const cursor = parseInt(url.searchParams.get('c')||'0');
  if(!force){
    const last = await env.DB.prepare("SELECT * FROM sync_runs ORDER BY started_at DESC LIMIT 1").first().catch(()=>null);
    if(last && Date.now()-new Date(last.started_at).getTime()<15*60*1000) return json({skipped:true, last});
  }
  try{ await env.DB.prepare("INSERT INTO sync_runs (id, started_at, status) VALUES (?1,?2,'running')").bind(crypto.randomUUID(), new Date().toISOString()).run(); }catch(e){}
  let imported=0;
  try{
    // 1) FDA - 1 fetch only
    const fdaRes = await fetch(`https://api.fda.gov/food/enforcement.json?search=report_date:[${START_DATE}+TO+20261231]&limit=20`);
    const fda = await fdaRes.json().catch(()=>({results:[]}));
    for(const r of (fda.results||[]).slice(0,15)){
      const firm=clean(r.recalling_firm)||'Unknown FDA firm'; const city=clean(r.city)||'Unknown'; const state=clean(r.state);
      const id=stableId('fac',firm,city,state);
      await env.DB.prepare("INSERT OR IGNORE INTO facilities (id, facility_name, city, state, status, created_at) VALUES (?1,?2,?3,?4,'active',?5)").bind(id,firm,city,state,new Date().toISOString()).run().catch(()=>{});
      await env.DB.prepare("INSERT OR IGNORE INTO recall_events (id, facility_id, recall_date, product, reason, source, created_at) VALUES (?1,?2,?3,?4,?5,'FDA',?6)").bind(crypto.randomUUID(), id, cleanDate(r.report_date), clean(r.product_description).slice(0,500), clean(r.reason_for_recall).slice(0,500), new Date().toISOString()).run().catch(()=>{});
      imported++;
    }
    // 2) USDA - 1 fetch only via jina proxy
    try{
      const usdaTxt = await fetch(USDA_PAGE_ENDPOINT, {headers:{'Accept':'text/plain'}}).then(r=>r.text()).catch(()=>'');
      const blocks = usdaTxt.split(/\n(?=\d{3}-\d{4}|PHA-)/g).slice(0,8);
      for(const b of blocks){
        if(b.length<50) continue;
        const firm=b.match(/^(.+?)\s+Recalls/i)?.[1]?.slice(0,120)||'USDA Facility';
        const id=stableId('usda',firm);
        await env.DB.prepare("INSERT OR IGNORE INTO facilities (id, facility_name, city, state, status, created_at) VALUES (?1,?2,?3,?4,'active',?5)").bind(id,firm,'','',new Date().toISOString()).run().catch(()=>{});
        imported++;
      }
    }catch(e){}

    // 3) Construction - ONLY 1 query per invocation to stay under 50 limit (rotates)
    const q = QUERIES[cursor % QUERIES.length];
    try{
      const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;
      const rss = await fetch(rssUrl).then(r=>r.text()).catch(()=>'');
      const items = [...rss.matchAll(/<item>(.*?)<\/item>/gs)].slice(0,5);
      for(const m of items){
        const title = m[1].match(/<title>(.*?)<\/title>/)?.[1]||'Construction Project';
        const link = m[1].match(/<link>(.*?)<\/link>/)?.[1]||'';
        const id = stableId('proj',title);
        await env.DB.prepare("INSERT OR IGNORE INTO construction_projects (id, title, url, city, state, created_at) VALUES (?1,?2,?3,?4,?5,?6)").bind(id, clean(title).slice(0,200), link, '', '', new Date().toISOString()).run().catch(()=>{});
        imported++;
      }
    }catch(e){}

    await env.DB.prepare("UPDATE sync_runs SET status='success', finished_at=?1, records_imported=?2 WHERE status='running'").bind(new Date().toISOString(), imported).run().catch(()=>{});
    const nextCursor = (cursor+1)%QUERIES.length;
    return json({success:true, imported, nextCursor, note:`Batch ${cursor+1}/${QUERIES.length} - call?force=1&c=${nextCursor} for next batch. Under 50 subrequest limit.`});
  }catch(e){
    await env.DB.prepare("UPDATE sync_runs SET status='error', finished_at=?1, error=?2 WHERE status='running'").bind(new Date().toISOString(), String(e)).run().catch(()=>{});
    return json({error:'Automatic sync failed', detail:String(e)},500);
  }
}
