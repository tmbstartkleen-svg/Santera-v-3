function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

const now = () => new Date().toISOString()
const makeId = prefix => `${prefix}_${crypto.randomUUID()}`

async function all(db, sql, binds = []) {
  try {
    return (await db.prepare(sql).bind(...binds).all()).results || []
  } catch {
    return []
  }
}

function number(value, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function text(value, fallback = '') {
  const clean = String(value || '').trim()
  return clean || fallback
}

function opportunityFromRow(row) {
  return {
    id: row.id,
    facilityId: row.facility_id || '',
    facility: text(row.facility_name, row.name),
    name: row.name,
    location: [row.facility_city, row.facility_state].filter(Boolean).join(', ') || 'Location pending',
    stage: row.stage || 'Lead',
    probability: number(row.probability, 10),
    annualValue: number(row.annual_value),
    expectedStart: row.expected_start || '',
    currentProvider: row.current_provider || '',
    competition: row.competition || '',
    owner: row.owner_name || row.owner_user_id || 'Travis Blevins',
    ownerUserId: row.owner_user_id || '',
    territoryId: row.territory_id || '',
    multiShift: row.multi_shift || 'Unknown',
    sourceSignalType: row.source_signal_type || '',
    sourceRecordId: row.source_record_id || '',
    nextStep: row.next_step || '',
    notes: row.notes || '',
    lastActivity: row.updated_at || row.created_at || '',
    createdAt: row.created_at || '',
    dataSource: 'D1',
  }
}

function contactFromRow(row) {
  return {
    id: row.id,
    facilityId: row.facility_id || '',
    name: row.name,
    title: row.title || '',
    facility: row.facility_name || row.linked_facility_name || 'Facility pending',
    email: row.email || '',
    phone: row.phone || '',
    status: row.status || 'Pending verification',
    confidence: number(row.confidence),
    source: row.source || 'Team entry',
    notes: row.notes || '',
    updatedAt: row.updated_at || row.created_at || '',
  }
}

function templateFromRow(row) {
  return {
    id: row.id,
    name: row.name,
    subject: row.subject,
    body: row.body,
    status: row.status || 'Active',
    updatedAt: row.updated_at || row.created_at || '',
  }
}

function draftFromRow(row) {
  return {
    id: row.id,
    facilityId: row.facility_id || '',
    opportunityId: row.opportunity_id || '',
    templateId: row.template_id || '',
    facility: row.facility_name,
    contact: row.contact_name || 'Decision maker not selected',
    email: row.email || '',
    subject: row.subject,
    body: row.body,
    status: row.status || 'Draft',
    createdAt: row.created_at || '',
    updatedAt: row.updated_at || row.created_at || '',
  }
}

async function recordActivity(db, activity) {
  try {
    await db.prepare(`
      INSERT INTO crm_activities
        (id, opportunity_id, facility_id, activity_type, title, detail, actor_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      makeId('activity'),
      activity.opportunityId || null,
      activity.facilityId || null,
      activity.type || 'crm',
      activity.title,
      activity.detail || '',
      activity.actorName || 'Travis Blevins',
      now()
    ).run()
  } catch {
    // Activity history is useful, but a failed audit write should not block the user action.
  }
}

async function loadCRM(db) {
  const [opportunities, contacts, templates, drafts, activities] = await Promise.all([
    all(db, `
      SELECT
        o.*,
        f.name AS facility_name,
        f.city AS facility_city,
        f.state AS facility_state,
        u.name AS owner_name
      FROM crm_opportunities o
      LEFT JOIN facilities f ON f.id = o.facility_id
      LEFT JOIN organization_users u ON u.id = o.owner_user_id
      ORDER BY datetime(o.updated_at) DESC
      LIMIT 500
    `),
    all(db, `
      SELECT c.*, f.name AS linked_facility_name
      FROM crm_contacts c
      LEFT JOIN facilities f ON f.id = c.facility_id
      ORDER BY datetime(c.updated_at) DESC
      LIMIT 500
    `),
    all(db, `SELECT * FROM crm_outreach_templates WHERE status != 'Archived' ORDER BY name ASC`),
    all(db, `SELECT * FROM crm_email_drafts ORDER BY datetime(updated_at) DESC LIMIT 500`),
    all(db, `SELECT * FROM crm_activities ORDER BY datetime(created_at) DESC LIMIT 100`),
  ])

  return {
    mode: 'shared',
    source_mode: 'Cloudflare D1 CRM workspace',
    opportunities: opportunities.map(opportunityFromRow),
    contacts: contacts.map(contactFromRow),
    templates: templates.map(templateFromRow),
    drafts: drafts.map(draftFromRow),
    activities,
    loadedAt: now(),
  }
}

export async function onRequestGet({ env }) {
  if (!env.DB) {
    return json({
      mode: 'local',
      source_mode: 'Browser local fallback',
      opportunities: [],
      contacts: [],
      templates: [],
      drafts: [],
      activities: [],
    })
  }

  return json(await loadCRM(env.DB))
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'D1 database not configured', mode: 'local' }, 503)

  const body = await request.json().catch(() => ({}))
  const action = body.action
  const timestamp = now()

  try {
    if (action === 'save_opportunity') {
      const opportunity = body.opportunity || body
      const name = text(opportunity.name || opportunity.facility, 'Unnamed opportunity')
      const opportunityId = opportunity.id || makeId('opportunity')

      await env.DB.prepare(`
        INSERT INTO crm_opportunities
          (id, facility_id, territory_id, owner_user_id, name, stage, probability, annual_value, expected_start, current_provider, competition, multi_shift, source_signal_type, source_record_id, next_step, notes, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          facility_id=excluded.facility_id,
          territory_id=excluded.territory_id,
          owner_user_id=excluded.owner_user_id,
          name=excluded.name,
          stage=excluded.stage,
          probability=excluded.probability,
          annual_value=excluded.annual_value,
          expected_start=excluded.expected_start,
          current_provider=excluded.current_provider,
          competition=excluded.competition,
          multi_shift=excluded.multi_shift,
          source_signal_type=excluded.source_signal_type,
          source_record_id=excluded.source_record_id,
          next_step=excluded.next_step,
          notes=excluded.notes,
          updated_at=excluded.updated_at
      `).bind(
        opportunityId,
        opportunity.facilityId || opportunity.facility_id || null,
        opportunity.territoryId || opportunity.territory_id || null,
        opportunity.ownerUserId || opportunity.owner_user_id || 'user_travis_blevins',
        name,
        opportunity.stage || 'Lead',
        number(opportunity.probability, 10),
        number(opportunity.annualValue ?? opportunity.annual_value),
        opportunity.expectedStart || opportunity.expected_start || null,
        opportunity.currentProvider || opportunity.current_provider || '',
        opportunity.competition || '',
        opportunity.multiShift || opportunity.multi_shift || 'Unknown',
        opportunity.sourceSignalType || opportunity.source_signal_type || '',
        opportunity.sourceRecordId || opportunity.source_record_id || '',
        opportunity.nextStep || opportunity.next_step || '',
        opportunity.notes || '',
        opportunity.createdAt || opportunity.created_at || timestamp,
        timestamp
      ).run()

      await recordActivity(env.DB, {
        opportunityId,
        facilityId: opportunity.facilityId || opportunity.facility_id || null,
        type: 'opportunity_saved',
        title: `${name} saved`,
        detail: `${opportunity.stage || 'Lead'} / ${number(opportunity.probability, 10)}%`,
      })

      return json({ ok: true, id: opportunityId })
    }

    if (action === 'save_contact') {
      const contact = body.contact || body
      if (!contact.name) return json({ error: 'Contact name is required.' }, 400)
      const contactId = contact.id || makeId('contact')

      await env.DB.prepare(`
        INSERT INTO crm_contacts
          (id, facility_id, name, title, facility_name, email, phone, status, confidence, source, notes, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          facility_id=excluded.facility_id,
          name=excluded.name,
          title=excluded.title,
          facility_name=excluded.facility_name,
          email=excluded.email,
          phone=excluded.phone,
          status=excluded.status,
          confidence=excluded.confidence,
          source=excluded.source,
          notes=excluded.notes,
          updated_at=excluded.updated_at
      `).bind(
        contactId,
        contact.facilityId || contact.facility_id || null,
        contact.name,
        contact.title || contact.role || '',
        contact.facility || contact.facilityName || contact.facility_name || '',
        contact.email || '',
        contact.phone || '',
        contact.status || 'Pending verification',
        number(contact.confidence),
        contact.source || 'Team entry',
        contact.notes || '',
        contact.createdAt || contact.created_at || timestamp,
        timestamp
      ).run()

      await recordActivity(env.DB, {
        facilityId: contact.facilityId || contact.facility_id || null,
        type: 'contact_saved',
        title: `${contact.name} saved`,
        detail: contact.title || contact.facility || '',
      })

      return json({ ok: true, id: contactId })
    }

    if (action === 'save_template') {
      const template = body.template || body
      if (!template.name || !template.subject || !template.body) {
        return json({ error: 'Template name, subject, and body are required.' }, 400)
      }
      const templateId = template.id || makeId('template')

      await env.DB.prepare(`
        INSERT INTO crm_outreach_templates
          (id, name, subject, body, created_by, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          name=excluded.name,
          subject=excluded.subject,
          body=excluded.body,
          status=excluded.status,
          updated_at=excluded.updated_at
      `).bind(
        templateId,
        template.name,
        template.subject,
        template.body,
        template.createdBy || 'Travis Blevins',
        template.status || 'Active',
        template.createdAt || timestamp,
        timestamp
      ).run()

      return json({ ok: true, id: templateId })
    }

    if (action === 'save_draft') {
      const draft = body.draft || body
      if (!draft.facility || !draft.subject || !draft.body) {
        return json({ error: 'Draft facility, subject, and body are required.' }, 400)
      }
      const draftId = draft.id || makeId('draft')

      await env.DB.prepare(`
        INSERT INTO crm_email_drafts
          (id, facility_id, opportunity_id, template_id, facility_name, contact_name, email, subject, body, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          facility_id=excluded.facility_id,
          opportunity_id=excluded.opportunity_id,
          template_id=excluded.template_id,
          facility_name=excluded.facility_name,
          contact_name=excluded.contact_name,
          email=excluded.email,
          subject=excluded.subject,
          body=excluded.body,
          status=excluded.status,
          updated_at=excluded.updated_at
      `).bind(
        draftId,
        draft.facilityId || draft.facility_id || null,
        draft.opportunityId || draft.opportunity_id || null,
        draft.templateId || draft.template_id || null,
        draft.facility,
        draft.contact || draft.contactName || '',
        draft.email || '',
        draft.subject,
        draft.body,
        draft.status || 'Draft',
        draft.createdAt || timestamp,
        timestamp
      ).run()

      await recordActivity(env.DB, {
        facilityId: draft.facilityId || draft.facility_id || null,
        opportunityId: draft.opportunityId || draft.opportunity_id || null,
        type: 'draft_saved',
        title: `${draft.subject} saved`,
        detail: `${draft.facility} / ${draft.status || 'Draft'}`,
      })

      return json({ ok: true, id: draftId })
    }

    if (action === 'update_draft_status') {
      if (!body.id || !body.status) return json({ error: 'Draft id and status are required.' }, 400)
      await env.DB.prepare(`UPDATE crm_email_drafts SET status = ?, updated_at = ? WHERE id = ?`)
        .bind(body.status, timestamp, body.id).run()
      await recordActivity(env.DB, {
        type: 'draft_status',
        title: `Draft marked ${body.status}`,
        detail: body.id,
      })
      return json({ ok: true, id: body.id })
    }

    return json({ error: 'Unsupported CRM action.' }, 400)
  } catch (error) {
    return json({ error: error.message || 'CRM request failed.' }, 500)
  }
}
