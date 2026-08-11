
import React, {useEffect, useState, useMemo} from 'react'

type Facility = {id:string, firm_name:string, city:string, state:string, status:string, priority:number, lat:number|null,lng:number|null}
type Recall = {id:string, source:string, firm_name:string, product_description:string, reason:string, recall_date:string}
type Project = {id:string, title:string, company:string, city:string, state:string, project_type:string, source_url:string}

export default function App(){
 const [tab,setTab]=useState<'command'|'facilities'|'intelligence'|'map'|'tasks'|'admin'>('command')
 const [facilities,setFacilities]=useState<Facility[]>([])
 const [recalls,setRecalls]=useState<Recall[]>([])
 const [projects,setProjects]=useState<Project[]>([])
 const [q,setQ]=useState('')
 const [kOpen,setKOpen]=useState(false)

 useEffect(()=>{
   const onKey=(e:KeyboardEvent)=>{ if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault(); setKOpen(v=>!v)}}
   window.addEventListener('keydown',onKey); return()=>window.removeEventListener('keydown',onKey)
 },[])
 useEffect(()=>{
   fetch('/api/facilities').then(r=>r.json()).then(d=>setFacilities(d.facilities||d||[])).catch(()=>{})
   fetch('/api/recalls').then(r=>r.json()).then(d=>setRecalls(d.recalls||d||[])).catch(()=>{})
   fetch('/api/projects').then(r=>r.json()).then(d=>setProjects(d.projects||d||[])).catch(()=>{})
 },[])

 const filtered = useMemo(()=> facilities.filter(f=> (f.firm_name+q+f.city).toLowerCase().includes(q.toLowerCase())).slice(0,100),[facilities,q])

 return (
  <div className="min-h-screen">
    {/* Top bar */}
    <div className="sticky top-0 z-40 bg-[#0A0A0A]/90 backdrop-blur border-b border-[#1A1A1A] flex items-center justify-between px-6 h-[64px]">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl gold-gradient grid place-items-center font-bold text-black">S</div>
        <div className="leading-tight"><div className="font-bold tracking-widest text-sm">SANTERA</div><div className="text-[10px] text-neutral-500 tracking-[0.2em]">ELITE • BUILD 17</div></div>
      </div>
      <div className="flex items-center gap-2">
        <button onClick={()=>setKOpen(true)} className="card px-3 py-2 text-xs text-neutral-400">⌘K Command</button>
        <div className="w-8 h-8 rounded-full bg-neutral-800"/>
      </div>
    </div>

    <div className="flex">
      {/* Sidebar */}
      <aside className="w-[220px] hidden lg:block p-4 space-y-6 border-r border-[#121212] min-h-[calc(100vh-64px)]">
        {[
          {k:'command',l:'Command Center',h:'⌘K'},
          {k:'facilities',l:'Facilities',h:'G+F'},
          {k:'intelligence',l:'Intelligence',h:'G+I'},
          {k:'map',l:'Territory Map',h:'G+M'},
          {k:'tasks',l:'Tasks',h:'G+T'},
          {k:'admin',l:'Admin & Audit',h:'G+A'},
        ].map(it=>(
          <button key={it.k} onClick={()=>setTab(it.k as any)} className={`w-full text-left px-3 py-2.5 rounded-xl flex justify-between items-center text-sm ${tab===it.k?'bg-[#1A1A1A] text-gold border border-[#2A2A2A]':'text-neutral-400 hover:text-white'}`}><span>{it.l}</span><span className="text-[10px] opacity-50">{it.h}</span></button>
        ))}
        <div className="card p-3">
          <div className="text-[11px] text-neutral-500">CUTOFF</div><div className="text-sm font-mono">2026-03-01+</div>
          <div className="mt-2 text-[11px] text-neutral-500">{facilities.length} facilities • {recalls.length} recalls</div>
        </div>
      </aside>

      <main className="flex-1 p-6">
        {tab==='command' && (
          <div className="space-y-6">
            <div className="grid grid-cols-12 gap-4">
              <div className="col-span-12 lg:col-span-8 card p-6">
                <h2 className="text-xl font-semibold">Facility Intelligence — Executive View</h2>
                <p className="text-sm text-neutral-400 mt-2">Schema matches your current D1: facilities, contacts, timeline_notes, recall_events, construction_projects, sync_runs, workflows, tasks, integration_catalog.</p>
                <div className="grid grid-cols-3 gap-3 mt-6">
                  <div className="bg-black rounded-xl p-4 border border-[#1E1E1E]"><div className="text-2xl font-bold">{facilities.length}</div><div className="text-[11px] text-neutral-500">FACILITIES</div></div>
                  <div className="bg-black rounded-xl p-4 border border-[#1E1E1E]"><div className="text-2xl font-bold text-gold">{recalls.length}</div><div className="text-[11px] text-neutral-500">RECALLS (2026-03-01+)</div></div>
                  <div className="bg-black rounded-xl p-4 border border-[#1E1E1E]"><div className="text-2xl font-bold">{projects.length}</div><div className="text-[11px] text-neutral-500">CONSTRUCTION SIGNALS</div></div>
                </div>
                <div className="flex gap-2 mt-6">
                  <button onClick={()=>fetch('/api/sync?force=1').then(()=>location.reload())} className="gold-gradient text-black px-4 py-2 rounded-xl text-sm font-semibold">Refresh Intelligence</button>
                  <button onClick={()=>setTab('facilities')} className="card px-4 py-2 text-sm">View Facilities</button>
                </div>
              </div>
              <div className="col-span-12 lg:col-span-4 card p-4">
                <div className="text-xs tracking-widest text-neutral-500">RECENT RECALLS</div>
                <div className="mt-3 space-y-2 max-h-[320px] overflow-auto">
                  {recalls.slice(0,8).map(r=>(
                    <div key={r.id} className="p-3 bg-black rounded-xl border border-[#1A1A1A]"><div className="text-sm font-semibold truncate">{r.firm_name}</div><div className="text-xs text-neutral-400 truncate">{r.product_description||r.reason}</div><div className="text-[10px] text-neutral-500 mt-1">{r.source} • {r.recall_date}</div></div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab==='facilities' && (
          <div>
            <div className="flex gap-3 mb-4"><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search firm, city, state..." className="bg-[#121212] border border-[#222] rounded-xl px-4 py-2.5 w-full max-w-md text-sm outline-none focus:border-gold"/><div className="text-xs text-neutral-500 self-center">{filtered.length} results</div></div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filtered.map(f=>(
                <div key={f.id} className="card p-4 hover:border-[#333] transition"><div className="flex justify-between"><div className="font-semibold truncate">{f.firm_name}</div><div className={`text-[10px] px-2 py-1 rounded-full ${f.status==='prospect'?'bg-yellow-500/20 text-yellow-300':'bg-neutral-800 text-neutral-400'}`}>{f.status}</div></div><div className="text-xs text-neutral-400 mt-1">{f.city}, {f.state} • P{f.priority}</div><div className="mt-3 flex gap-2"><button className="text-[11px] card px-2 py-1">Timeline</button><button className="text-[11px] card px-2 py-1">Contact</button></div></div>
              ))}
            </div>
          </div>
        )}

        {tab==='intelligence' && (
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="card p-4"><div className="font-semibold">FDA / USDA Recall Feed (2026-03-01+)</div><div className="mt-3 space-y-2 max-h-[600px] overflow-auto">{recalls.map(r=>(<div key={r.id} className="p-3 bg-black rounded-xl border border-[#1A1A1A]"><div className="text-sm font-semibold">{r.firm_name}</div><div className="text-xs text-neutral-300">{r.product_description}</div><div className="text-xs text-neutral-500">{r.reason}</div></div>))}</div></div>
            <div className="card p-4"><div className="font-semibold">Construction Intel</div><div className="mt-3 space-y-2 max-h-[600px] overflow-auto">{projects.map(p=>(<div key={p.id} className="p-3 bg-black rounded-xl border border-[#1A1A1A]"><div className="text-sm font-semibold truncate">{p.title}</div><div className="text-xs text-neutral-400">{p.company} • {p.city}, {p.state} • {p.project_type}</div><a href={p.source_url} target="_blank" className="text-[11px] text-gold underline">Verify Source</a></div>))}</div></div>
          </div>
        )}

        {tab==='map' && <div className="card p-6"><div className="font-semibold">Territory Map</div><div className="mt-2 text-sm text-neutral-400">Lat/lng from facilities. Route optimizer uses nearest-neighbor on selected facilities. Add ?lat=&lng= to facilities to see pins here.</div><div className="mt-4 bg-black rounded-xl h-[480px] grid place-items-center border border-[#1A1A1A]"><div className="text-neutral-500 text-sm">Mapbox token required — add MAPBOX_TOKEN in wrangler.toml vars. Facilities with lat/lng: {facilities.filter(f=>f.lat&&f.lng).length}</div></div></div>}

        {tab==='tasks' && <div className="card p-6"><div className="font-semibold">Tasks & Workflows (45-day no-visit)</div><div className="text-sm text-neutral-400 mt-2">Workflow engine stored in D1: workflows, workflow_runs, tasks. Run via /api/workflows/run</div></div>}

        {tab==='admin' && <div className="card p-6"><div className="font-semibold">Admin & Audit Log</div><div className="text-sm text-neutral-400">Tables: users, organizations, facility_assignments, audit_log, activity_feed, notifications, integration_catalog. Access gated by Cloudflare Access (_middleware.ts). Set CLOUDFLARE_ACCESS_AUD + CF_ACCESS_TEAM_DOMAIN secrets.</div></div>}
      </main>
    </div>

    {kOpen && <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur flex items-start justify-center pt-[20vh]" onClick={()=>setKOpen(false)}><div className="w-[640px] bg-[#121212] border border-[#222] rounded-2xl p-2" onClick={e=>e.stopPropagation()}><input autoFocus placeholder="Search facilities, recalls, projects, actions..." className="w-full bg-black rounded-xl px-4 py-3 text-sm outline-none border border-[#1A1A1A]"/><div className="p-2 text-xs text-neutral-500">Press G+F Facilities • G+I Intelligence • G+M Map • G+T Tasks</div></div></div>}
  </div>
)
}
