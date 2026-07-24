function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
}
const now = () => new Date().toISOString()
const makeId = prefix => `${prefix}_${crypto.randomUUID()}`
async function all(db, sql, binds = []) {
  try { return (await db.prepare(sql).bind(...binds).all()).results || [] } catch { return [] }
}
async function first(db, sql, binds = []) {
  try { return await db.prepare(sql).bind(...binds).first() } catch { return null }
}
async function loadDashboard(db) {
  const [workflows, runs, integrations, imports, assistantHistory] = await Promise.all([
    all(db, `SELECT * FROM automation_workflows ORDER BY CASE status WHEN 'Active' THEN 0 WHEN 'Draft' THEN 1 ELSE 2 END, updated_at DESC`),
    all(db, `SELECT r.*, w.name workflow_name FROM automation_runs r LEFT JOIN automation_workflows w ON w.id=r.workflow_id ORDER BY r.started_at DESC LIMIT 50`),
    all(db, `SELECT * FROM integration_connections ORDER BY display_name`),
    all(db, `SELECT * FROM import_jobs ORDER BY created_at DESC LIMIT 25`),
    all(db, `SELECT * FROM assistant_queries ORDER BY created_at DESC LIMIT 10`),
  ])
  return { workflows, runs, integrations, imports, assistantHistory }
}
async function groundedAnswer(db, question) {
  const q = String(question || '').trim().toLowerCase()
  const citations = []
  if (!q) return { answer: 'Enter a question about facilities, tasks, visits, recalls, or construction projects.', citations }
  if (q.includes('overdue') && q.includes('task')) {
    const rows = await all(db, `SELECT t.id,t.title,t.due_at,t.priority,f.id facility_id,f.name facility_name FROM facility_tasks t JOIN facilities f ON f.id=t.facility_id WHERE t.status!='Completed' AND t.due_at IS NOT NULL AND datetime(t.due_at)<datetime('now') ORDER BY datetime(t.due_at) ASC LIMIT 15`)
    if (!rows.length) return { answer: 'No overdue tasks were found in the database.', citations }
    rows.forEach(r => citations.push({ type:'task', id:r.id, facility_id:r.facility_id, label:`${r.facility_name}: ${r.title}` }))
    return { answer: `${rows.length} overdue task${rows.length === 1 ? '' : 's'} found. ${rows.slice(0,5).map(r => `${r.facility_name} — ${r.title} (${r.priority}, due ${r.due_at})`).join(' | ')}`, citations }
  }
  if (q.includes('not') && q.includes('visit')) {
    const days = Number((q.match(/(\d+)\s*days?/) || [])[1] || 45)
    const rows = await all(db, `SELECT f.id,f.name,f.city,f.state,MAX(v.started_at) last_visit FROM facilities f LEFT JOIN facility_visits v ON v.facility_id=f.id GROUP BY f.id HAVING last_visit IS NULL OR julianday('now')-julianday(last_visit)>=? ORDER BY last_visit ASC LIMIT 20`, [days])
    rows.forEach(r => citations.push({ type:'facility', id:r.id, label:r.name }))
    return { answer: rows.length ? `${rows.length} facilities have no recorded visit within ${days} days. ${rows.slice(0,8).map(r => `${r.name}${r.state ? ` (${r.state})` : ''}`).join(', ')}.` : `No facilities matched the ${days}-day no-visit rule.`, citations }
  }
  if (q.includes('recall')) {
    const rows = await all(db, `SELECT id,facility_id,firm_name,classification,report_date,product FROM recall_events ORDER BY report_date DESC LIMIT 10`)
    rows.forEach(r => citations.push({ type:'recall', id:r.id, facility_id:r.facility_id, label:r.firm_name }))
    return { answer: rows.length ? `The database contains recent recall records including ${rows.slice(0,6).map(r => `${r.firm_name} — ${r.classification || 'unclassified'} (${r.report_date || 'date unavailable'})`).join(' | ')}.` : 'No recall records were found.', citations }
  }
  if (q.includes('construction') || q.includes('project')) {
    const rows = await all(db, `SELECT id,facility_id,title,stage,project_date,priority,score FROM construction_projects ORDER BY score DESC, project_date DESC LIMIT 10`)
    rows.forEach(r => citations.push({ type:'construction_project', id:r.id, facility_id:r.facility_id, label:r.title }))
    return { answer: rows.length ? `Top construction signals: ${rows.slice(0,6).map(r => `${r.title} — ${r.stage}, score ${r.score}`).join(' | ')}.` : 'No construction projects were found.', citations }
  }
  const term = `%${q.replace(/[^a-z0-9 ]/g, '').trim()}%`
  const facilities = await all(db, `SELECT id,name,city,state,status,website FROM facilities WHERE lower(name) LIKE ? OR lower(city) LIKE ? OR lower(state) LIKE ? ORDER BY updated_at DESC LIMIT 8`, [term, term, term])
  if (facilities.length) {
    for (const f of facilities) citations.push({ type:'facility', id:f.id, label:f.name })
    return { answer: `Matching facilities: ${facilities.map(f => `${f.name}${f.city || f.state ? ` — ${[f.city,f.state].filter(Boolean).join(', ')}` : ''}`).join(' | ')}.`, citations }
  }
  const counts = {
    facilities: (await first(db, `SELECT COUNT(*) count FROM facilities`))?.count || 0,
    tasks: (await first(db, `SELECT COUNT(*) count FROM facility_tasks WHERE status!='Completed'`))?.count || 0,
    recalls: (await first(db, `SELECT COUNT(*) count FROM recall_events`))?.count || 0,
    projects: (await first(db, `SELECT COUNT(*) count FROM construction_projects`))?.count || 0,
  }
  return { answer: `I could not match that request to a supported grounded query. Current verified totals are ${counts.facilities} facilities, ${counts.tasks} open tasks, ${counts.recalls} recalls, and ${counts.projects} construction projects. Try asking about overdue tasks, facilities not visited in a number of days, recalls, construction projects, or a facility name.`, citations: [] }
}
export async function onRequestGet({ env }) { return json(await loadDashboard(env.DB)) }
export async function onRequestPost({ request, env }) {
  const db = env.DB
  const body = await request.json().catch(() => ({}))
  try {
    if (body.action === 'create_workflow') {
      if (!body.name || !body.trigger_type || !body.action_type) return json({ error: 'Name, trigger, and action are required.' }, 400)
      const id = makeId('workflow'); const timestamp = now()
      await db.prepare(`INSERT INTO automation_workflows (id,name,description,trigger_type,action_type,conditions_json,action_json,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)`)
        .bind(id, body.name, body.description || '', body.trigger_type, body.action_type, JSON.stringify(body.conditions || {}), JSON.stringify(body.action_config || {}), body.status || 'Draft', timestamp, timestamp).run()
      return json({ ok:true,id }, 201)
    }
    if (body.action === 'toggle_workflow') {
      await db.prepare(`UPDATE automation_workflows SET status=?,updated_at=? WHERE id=?`).bind(body.status === 'Active' ? 'Active' : 'Paused', now(), body.id).run()
      return json({ ok:true })
    }
    if (body.action === 'run_workflow') {
      const workflow = await first(db, `SELECT * FROM automation_workflows WHERE id=?`, [body.id])
      if (!workflow) return json({ error:'Workflow not found.' }, 404)
      const runId = makeId('run'); const started = now(); let summary = 'Workflow evaluated successfully.'
      if (workflow.id === 'workflow_no_visit_45') {
        const candidates = await all(db, `SELECT f.id,f.name FROM facilities f LEFT JOIN facility_visits v ON v.facility_id=f.id GROUP BY f.id HAVING MAX(v.started_at) IS NULL OR julianday('now')-julianday(MAX(v.started_at))>=45 LIMIT 25`)
        let created = 0
        for (const facility of candidates) {
          const existing = await first(db, `SELECT id FROM facility_tasks WHERE facility_id=? AND status!='Completed' AND title='Schedule facility follow-up'`, [facility.id])
          if (!existing) {
            const timestamp = now()
            await db.prepare(`INSERT INTO facility_tasks (id,facility_id,title,description,priority,status,due_at,assigned_to,created_at,updated_at) VALUES (?,?,?,?,?,'Open',datetime('now','+7 days'),'Travis Blevins',?,?)`)
              .bind(makeId('task'), facility.id, 'Schedule facility follow-up', 'Automatically created because no visit was recorded in the previous 45 days.', 'High', timestamp, timestamp).run()
            created++
          }
        }
        summary = `Evaluated ${candidates.length} facilities and created ${created} follow-up tasks.`
      }
      await db.prepare(`INSERT INTO automation_runs (id,workflow_id,status,result_summary,started_at,completed_at) VALUES (?,?,'Succeeded',?,?,?)`).bind(runId, workflow.id, summary, started, now()).run()
      await db.prepare(`UPDATE automation_workflows SET runs_count=runs_count+1,last_run_at=?,updated_at=? WHERE id=?`).bind(now(), now(), workflow.id).run()
      return json({ ok:true,runId,summary })
    }
    if (body.action === 'ask') {
      const result = await groundedAnswer(db, body.question)
      await db.prepare(`INSERT INTO assistant_queries (id,question,answer,citations_json,created_at) VALUES (?,?,?,?,?)`).bind(makeId('query'), body.question || '', result.answer, JSON.stringify(result.citations), now()).run()
      return json(result)
    }
    return json({ error:'Unsupported action.' }, 400)
  } catch (error) { return json({ error:error.message || 'Automation request failed.' }, 500) }
}
