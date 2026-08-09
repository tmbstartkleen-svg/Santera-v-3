function json(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } }) }
const ORG = 'startkleen'
const now = () => new Date().toISOString()
const id = prefix => `${prefix}_${crypto.randomUUID()}`
const clean = value => String(value ?? '').trim()

export function documentNextState(action, current = 'Draft') {
  const transitions = {
    submit: ['Draft', 'In Review'], approve: ['In Review', 'Effective'],
    reject: ['In Review', 'Draft'], supersede: ['Effective', 'Superseded'], archive: ['Draft', 'Archived'],
  }
  const transition = transitions[action]
  return transition?.[0] === current ? transition[1] : null
}

export function storageRuntimeState(env = {}) {
  if (env.DOCUMENTS_BUCKET) return 'Cloudflare R2 connected'
  if (env.SHAREPOINT_SITE_ID && env.MICROSOFT_CLIENT_ID) return 'SharePoint ready'
  return 'Metadata only'
}

async function all(db, sql, binds = []) { try { return (await db.prepare(sql).bind(...binds).all()).results || [] } catch { return [] } }
async function first(db, sql, binds = []) { try { return await db.prepare(sql).bind(...binds).first() } catch { return null } }

async function actorFor(db, request) {
  const url = new URL(request.url)
  const email = clean(request.headers.get('cf-access-authenticated-user-email') || (['localhost', '127.0.0.1'].includes(url.hostname) ? request.headers.get('x-santera-user-email') || 'travis@startkleen.local' : '')).toLowerCase()
  if (!email) return null
  const actor = await first(db, `SELECT u.id,u.name,u.email,u.status,COALESCE(s.role_key,'read_only') role_key,r.permissions_json FROM organization_users u LEFT JOIN user_security_profiles s ON s.user_id=u.id LEFT JOIN access_roles r ON r.role_key=s.role_key WHERE lower(u.email)=?`, [email])
  if (!actor || actor.status === 'Inactive') return null
  try { actor.permissions = JSON.parse(actor.permissions_json || '[]') } catch { actor.permissions = [] }
  return actor
}

function can(actor, permission) {
  if (!actor) return false
  if (actor.permissions.includes(permission)) return true
  const [area, action] = permission.split('.')
  return action === 'view' && actor.permissions.includes(`${area}.approve`)
}

async function event(db, actor, documentId, revision, type, detail) {
  const timestamp = now()
  await db.batch([
    db.prepare(`INSERT INTO document_lifecycle_events (id,organization_id,document_id,revision_number,event_type,actor_user_id,actor_name,detail,created_at) VALUES (?,'startkleen',?,?,?,?,?,?,?)`).bind(id('doc_event'), documentId, revision, type, actor.id, actor.name, detail, timestamp),
    db.prepare(`INSERT INTO audit_log (id,actor_id,actor_name,action,entity_type,entity_id,summary,created_at) VALUES (?,?,?,?,?,?,?,?)`).bind(id('audit'), actor.id, actor.name, type, 'controlled_document', documentId, detail, timestamp),
  ])
}

async function requireActor(db, request, permission = 'documents.view') {
  const actor = await actorFor(db, request)
  if (!actor) return { error: json({ error: 'Authenticated company identity required.' }, 401) }
  if (!can(actor, permission)) return { error: json({ error: `${permission} permission required.` }, 403) }
  return { actor }
}

export async function onRequestGet({ request, env }) {
  const context = await requireActor(env.DB, request)
  if (context.error) return context.error
  const [documents, approvals, distributions, revisions, events, users, facilities] = await Promise.all([
    all(env.DB, `SELECT d.*,m.owner_user_id,m.department,m.category,m.facility_scope,m.approval_status,m.storage_provider,m.storage_url,m.source_file_name,m.source_mime_type,m.source_file_size,m.change_reason,m.training_required,m.acknowledged_count,m.required_acknowledgment_count,u.name owner_name,f.name facility_name FROM controlled_documents d JOIN document_control_metadata m ON m.document_id=d.id LEFT JOIN organization_users u ON u.id=m.owner_user_id LEFT JOIN facilities f ON f.id=d.facility_id WHERE m.organization_id=? ORDER BY CASE d.status WHEN 'In Review' THEN 0 WHEN 'Draft' THEN 1 WHEN 'Effective' THEN 2 ELSE 3 END, datetime(d.updated_at) DESC`, [ORG]),
    all(env.DB, `SELECT a.*,u.name approver_name,r.name requester_name FROM document_approval_requests a LEFT JOIN organization_users u ON u.id=a.approver_user_id LEFT JOIN organization_users r ON r.id=a.requested_by_user_id WHERE a.organization_id=? ORDER BY a.requested_at DESC`, [ORG]),
    all(env.DB, `SELECT x.*,u.name user_name,f.name facility_name,d.title document_title FROM document_distributions x LEFT JOIN organization_users u ON u.id=x.user_id LEFT JOIN facilities f ON f.id=x.facility_id JOIN controlled_documents d ON d.id=x.document_id WHERE x.organization_id=? ORDER BY CASE x.status WHEN 'Assigned' THEN 0 ELSE 1 END,x.due_at`, [ORG]),
    all(env.DB, `SELECT r.* FROM document_revisions r JOIN document_control_metadata m ON m.document_id=r.document_id WHERE m.organization_id=? ORDER BY r.document_id,r.revision_number DESC`, [ORG]),
    all(env.DB, `SELECT e.* FROM document_lifecycle_events e WHERE e.organization_id=? ORDER BY e.created_at DESC LIMIT 150`, [ORG]),
    all(env.DB, `SELECT id,name,email,title,department,status FROM organization_users WHERE organization_id=? AND status='Active' ORDER BY name`, [ORG]),
    all(env.DB, `SELECT id,name,city,state,status FROM facilities ORDER BY name`),
  ])
  return json({ actor: context.actor, documents, approvals, distributions, revisions, events, users, facilities, storage: { runtime: storageRuntimeState(env), durable_uploads: storageRuntimeState(env) !== 'Metadata only' } })
}

export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => ({}))
  const approvalAction = ['approve_document', 'reject_document'].includes(body.action)
  const context = await requireActor(env.DB, request, body.action === 'acknowledge' ? 'documents.view' : 'documents.approve')
  if (context.error) return context.error
  const actor = context.actor; const db = env.DB; const timestamp = now()
  try {
    if (body.action === 'create_document') {
      const number = clean(body.document_number); const title = clean(body.title); const type = clean(body.document_type)
      if (!number || !title || !type) return json({ error: 'Document number, title, and type are required.' }, 400)
      if (await first(db, `SELECT d.id FROM controlled_documents d JOIN document_control_metadata m ON m.document_id=d.id WHERE m.organization_id=? AND lower(d.document_number)=lower(?)`, [ORG, number])) return json({ error: 'Document number already exists.' }, 409)
      const documentId = id('document'); const revisionId = id('revision')
      await db.batch([
        db.prepare(`INSERT INTO controlled_documents (id,organization_id,facility_id,document_number,title,document_type,current_revision,status,effective_date,review_date,owner_user_id,confidentiality,retention_rule,created_at,updated_at) VALUES (?,'startkleen',?,?,?,?,1,'Draft',NULL,?,NULL,?,?,?,?)`).bind(documentId, clean(body.facility_id)||null, number, title, type, clean(body.review_date)||null, clean(body.confidentiality)||'Internal', clean(body.retention_rule), timestamp, timestamp),
        db.prepare(`INSERT INTO document_control_metadata (document_id,organization_id,owner_user_id,department,category,facility_scope,approval_status,storage_provider,source_file_name,source_mime_type,source_file_size,change_reason,training_required,created_by_user_id,updated_by_user_id,created_at,updated_at) VALUES (?,'startkleen',?,?,?,?,?,'Draft',?,?,?,?,?,?,?, ?,?,?)`).bind(documentId, clean(body.owner_user_id)||null, clean(body.department), clean(body.category), clean(body.facility_scope)||'Company-wide', storageRuntimeState(env), clean(body.file_name), clean(body.mime_type), Number(body.file_size||0), clean(body.change_reason)||'Initial issue', body.training_required?1:0, actor.id, actor.id, timestamp, timestamp),
        db.prepare(`INSERT INTO document_revisions (id,document_id,revision_number,change_summary,content_json,storage_key,file_name,mime_type,file_size,sha256,created_by_user_id,approved_by_user_id,approved_at,created_at) VALUES (?,?,1,?,'{}','',?,?,?,'',NULL,NULL,NULL,?)`).bind(revisionId, documentId, clean(body.change_reason)||'Initial issue', clean(body.file_name), clean(body.mime_type), Number(body.file_size||0), timestamp),
      ])
      await event(db, actor, documentId, 1, 'created', `Created ${number} · ${title}`)
      return json({ ok: true, id: documentId }, 201)
    }
    const documentId = clean(body.document_id)
    const document = documentId ? await first(db, `SELECT d.*,m.approval_status FROM controlled_documents d JOIN document_control_metadata m ON m.document_id=d.id WHERE d.id=?`, [documentId]) : null
    if (!document) return json({ error: 'Document was not found.' }, 404)

    if (body.action === 'create_revision') {
      if (document.status === 'In Review') return json({ error: 'Resolve the current review before creating a revision.' }, 409)
      const revision = Number(document.current_revision || 0) + 1
      await db.batch([
        db.prepare(`INSERT INTO document_revisions (id,document_id,revision_number,change_summary,content_json,storage_key,file_name,mime_type,file_size,sha256,created_at) VALUES (?,?,?,?,?,'',?,?,?,'',?)`).bind(id('revision'), documentId, revision, clean(body.change_summary)||'Controlled revision', JSON.stringify({ summary: clean(body.content_summary) }), clean(body.file_name), clean(body.mime_type), Number(body.file_size||0), timestamp),
        db.prepare(`UPDATE controlled_documents SET current_revision=?,status='Draft',effective_date=NULL,updated_at=? WHERE id=?`).bind(revision, timestamp, documentId),
        db.prepare(`UPDATE document_control_metadata SET approval_status='Draft',source_file_name=?,source_mime_type=?,source_file_size=?,change_reason=?,updated_by_user_id=?,updated_at=? WHERE document_id=?`).bind(clean(body.file_name),clean(body.mime_type),Number(body.file_size||0),clean(body.change_summary),actor.id,timestamp,documentId),
      ])
      await event(db, actor, documentId, revision, 'revision_created', clean(body.change_summary)||'Created controlled revision')
      return json({ ok:true, revision })
    }
    if (body.action === 'submit_review') {
      const next = documentNextState('submit', document.status)
      if (!next) return json({ error: 'Only draft documents can be submitted.' }, 409)
      if (!clean(body.approver_user_id)) return json({ error: 'Approver is required.' }, 400)
      const approver = await first(db, `SELECT r.permissions_json FROM organization_users u JOIN user_security_profiles s ON s.user_id=u.id JOIN access_roles r ON r.role_key=s.role_key WHERE u.id=? AND u.status='Active'`, [clean(body.approver_user_id)])
      let approverPermissions = []
      try { approverPermissions = JSON.parse(approver?.permissions_json || '[]') } catch { approverPermissions = [] }
      if (!approverPermissions.includes('documents.approve')) return json({ error: 'Selected approver does not have document approval authority.' }, 400)
      const approvalId=id('approval')
      await db.batch([
        db.prepare(`UPDATE controlled_documents SET status='In Review',updated_at=? WHERE id=?`).bind(timestamp,documentId),
        db.prepare(`UPDATE document_control_metadata SET approval_status='Pending approval',updated_by_user_id=?,updated_at=? WHERE document_id=?`).bind(actor.id,timestamp,documentId),
        db.prepare(`INSERT INTO document_approval_requests (id,organization_id,document_id,revision_number,approver_user_id,requested_by_user_id,status,requested_at) VALUES (?,'startkleen',?,?,?,?,'Pending',?)`).bind(approvalId,documentId,document.current_revision,clean(body.approver_user_id),actor.id,timestamp),
      ])
      await event(db,actor,documentId,document.current_revision,'submitted',`Submitted revision ${document.current_revision} for approval`)
      return json({ok:true,id:approvalId})
    }
    if (approvalAction) {
      const action=body.action==='approve_document'?'approve':'reject'; const next=documentNextState(action,document.status)
      if (!next) return json({error:'Document is not awaiting approval.'},409)
      const approval=await first(db,`SELECT id,approver_user_id FROM document_approval_requests WHERE document_id=? AND revision_number=? AND status='Pending' ORDER BY requested_at DESC`,[documentId,document.current_revision])
      if (!approval) return json({error:'Pending approval request was not found.'},404)
      if (approval.approver_user_id !== actor.id && !actor.permissions.includes('security.manage')) return json({error:'This approval is assigned to another approver.'},403)
      await db.batch([
        db.prepare(`UPDATE document_approval_requests SET status=?,decision_comment=?,decided_at=? WHERE id=?`).bind(action==='approve'?'Approved':'Rejected',clean(body.comment),timestamp,approval.id),
        db.prepare(`UPDATE controlled_documents SET status=?,effective_date=?,updated_at=? WHERE id=?`).bind(next,action==='approve'?timestamp:null,timestamp,documentId),
        db.prepare(`UPDATE document_control_metadata SET approval_status=?,updated_by_user_id=?,updated_at=? WHERE document_id=?`).bind(action==='approve'?'Approved':'Changes required',actor.id,timestamp,documentId),
        db.prepare(`UPDATE document_revisions SET approved_at=? WHERE document_id=? AND revision_number=?`).bind(action==='approve'?timestamp:null,documentId,document.current_revision),
      ])
      await event(db,actor,documentId,document.current_revision,action==='approve'?'approved':'rejected',clean(body.comment)||`${next} by ${actor.name}`)
      return json({ok:true,status:next})
    }
    if (body.action === 'assign_acknowledgment') {
      if (document.status !== 'Effective') return json({error:'Only effective documents can be distributed.'},409)
      if (!clean(body.user_id)) return json({error:'Team member is required.'},400)
      const distributionId=id('distribution')
      await db.prepare(`INSERT INTO document_distributions (id,organization_id,document_id,revision_number,facility_id,user_id,acknowledgment_required,due_at,status,assigned_by_user_id,assigned_at) VALUES (?,'startkleen',?,?,?,?,1,?,'Assigned',?,?) ON CONFLICT(document_id,revision_number,facility_id,user_id) DO UPDATE SET due_at=excluded.due_at,status='Assigned',assigned_by_user_id=excluded.assigned_by_user_id,assigned_at=excluded.assigned_at,acknowledged_at=NULL`).bind(distributionId,documentId,document.current_revision,clean(body.facility_id)||null,clean(body.user_id),clean(body.due_at)||null,actor.id,timestamp).run()
      await db.prepare(`UPDATE document_control_metadata SET required_acknowledgment_count=(SELECT COUNT(*) FROM document_distributions WHERE document_id=? AND revision_number=?),acknowledged_count=(SELECT COUNT(*) FROM document_distributions WHERE document_id=? AND revision_number=? AND status='Acknowledged'),updated_at=? WHERE document_id=?`).bind(documentId,document.current_revision,documentId,document.current_revision,timestamp,documentId).run()
      await event(db,actor,documentId,document.current_revision,'distributed','Assigned document acknowledgment')
      return json({ok:true,id:distributionId})
    }
    if (body.action === 'acknowledge') {
      const distributionId=clean(body.distribution_id)
      const record=await first(db,`SELECT * FROM document_distributions WHERE id=?`,[distributionId])
      if (!record) return json({error:'Distribution was not found.'},404)
      if (record.user_id !== actor.id && !can(actor, 'documents.approve')) return json({error:'You can only acknowledge documents assigned to you.'},403)
      await db.prepare(`UPDATE document_distributions SET status='Acknowledged',acknowledged_at=?,acknowledgment_statement=? WHERE id=?`).bind(timestamp,clean(body.statement)||'I acknowledge receipt and responsibility to follow this controlled document.',distributionId).run()
      await db.prepare(`UPDATE document_control_metadata SET acknowledged_count=(SELECT COUNT(*) FROM document_distributions WHERE document_id=? AND revision_number=? AND status='Acknowledged'),updated_at=? WHERE document_id=?`).bind(documentId,document.current_revision,timestamp,documentId).run()
      await event(db,actor,documentId,document.current_revision,'acknowledged',`${record.user_id} acknowledged revision ${document.current_revision}`)
      return json({ok:true})
    }
    return json({error:'Unsupported action.'},400)
  } catch(error) { return json({error:error.message||'Document control request failed.'},500) }
}
