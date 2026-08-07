function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
}

const ORGANIZATION_ID = 'startkleen'
const ACTOR_NAME = 'Travis Blevins'
const ACTOR_ID = 'user_travis_blevins'
const now = () => new Date().toISOString()
const makeId = prefix => `${prefix}_${crypto.randomUUID()}`
const clean = value => String(value ?? '').trim()

async function safeAll(db, sql, binds = []) {
  try { return (await db.prepare(sql).bind(...binds).all()).results || [] } catch { return [] }
}

async function safeFirst(db, sql, binds = []) {
  try { return await db.prepare(sql).bind(...binds).first() } catch { return null }
}

async function recordEvent(db, action, entityType, entityId, summary) {
  const timestamp = now()
  try {
    await db.batch([
      db.prepare(`INSERT INTO audit_log (id, actor_id, actor_name, action, entity_type, entity_id, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(makeId('audit'), ACTOR_ID, ACTOR_NAME, action, entityType, entityId, summary, timestamp),
      db.prepare(`INSERT INTO organization_activity (id, actor_id, actor_name, event_type, title, detail, entity_type, entity_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(makeId('activity'), ACTOR_ID, ACTOR_NAME, `${entityType}_${action}`, summary, 'Updated through Company Setup', entityType, entityId, timestamp),
    ])
  } catch { /* Setup saves should not fail if legacy audit tables are unavailable. */ }
}

const profileFields = [
  'legal_name', 'operating_name', 'logo_url', 'website', 'main_phone', 'main_email',
  'headquarters_address', 'city', 'state', 'postal_code', 'country', 'timezone',
  'regulatory_contact_name', 'regulatory_contact_email', 'regulatory_contact_phone',
  'emergency_contact_name', 'emergency_contact_phone', 'insurance_provider',
  'insurance_policy_number', 'insurance_expiration', 'certifications',
]

const facilityFields = [
  'fda_registration_number', 'usda_establishment_number', 'regulatory_jurisdiction',
  'facility_type', 'operating_shifts', 'production_areas', 'production_lines', 'allergens',
  'products', 'certification_standard', 'certification_level', 'fsqa_owner_user_id',
  'sanitation_owner_user_id', 'sales_owner_user_id', 'sanitation_model', 'sanitation_provider',
]

function companyPercent(body) {
  const fields = ['operating_name', 'legal_name', 'headquarters_address', 'city', 'state', 'main_phone', 'main_email', 'regulatory_contact_name', 'emergency_contact_name']
  return Math.round(fields.filter(key => clean(body[key])).length / fields.length * 100)
}

function facilityPercent(body) {
  const hasRegulatoryId = clean(body.usda_establishment_number || body.establishment_number || body.fda_registration_number)
  const fields = ['regulatory_jurisdiction', 'facility_type', 'operating_shifts', 'production_areas', 'products', 'sanitation_model', 'fsqa_owner_user_id', 'sanitation_owner_user_id', 'sales_owner_user_id']
  return Math.round((fields.filter(key => clean(body[key])).length + (hasRegulatoryId ? 1 : 0)) / 10 * 100)
}

export async function onRequestGet({ env }) {
  const db = env.DB
  const [organization, profile, departments, territories, users, facilities] = await Promise.all([
    safeFirst(db, `SELECT id, name, slug, status, created_at, updated_at FROM organizations WHERE id = ?`, [ORGANIZATION_ID]),
    safeFirst(db, `SELECT * FROM company_profiles WHERE organization_id = ?`, [ORGANIZATION_ID]),
    safeAll(db, `SELECT d.*, u.name AS leader_name FROM company_departments d LEFT JOIN organization_users u ON u.id = d.leader_user_id WHERE d.organization_id = ? ORDER BY d.status, d.name`, [ORGANIZATION_ID]),
    safeAll(db, `SELECT t.*, u.name AS manager_name FROM company_territories t LEFT JOIN organization_users u ON u.id = t.manager_user_id WHERE t.organization_id = ? ORDER BY t.status, t.name`, [ORGANIZATION_ID]),
    safeAll(db, `SELECT id, name, email, title, role, department, territory, status FROM organization_users WHERE organization_id = ? ORDER BY name`, [ORGANIZATION_ID]),
    safeAll(db, `SELECT f.id, f.name, f.parent, f.address, f.city, f.state, f.phone, f.website,
      f.status, f.category, f.products AS core_products, f.establishment_number, f.sanitation_model AS core_sanitation_model,
      f.sanitation_provider AS core_sanitation_provider, p.*
      FROM facilities f LEFT JOIN facility_onboarding_profiles p ON p.facility_id = f.id
      ORDER BY CASE WHEN p.onboarding_status = 'Complete' THEN 1 ELSE 0 END, f.name`),
  ])
  return json({ organization, profile: profile || { organization_id: ORGANIZATION_ID, operating_name: organization?.name || '' }, departments, territories, users, facilities })
}

export async function onRequestPost({ request, env }) {
  const db = env.DB
  const body = await request.json().catch(() => ({}))
  const action = clean(body.action)
  const timestamp = now()

  try {
    if (action === 'save_company') {
      const values = profileFields.map(key => clean(body[key]))
      const percent = companyPercent(body)
      const status = percent === 100 ? 'Complete' : 'In progress'
      await db.prepare(`INSERT INTO company_profiles (
        organization_id, ${profileFields.join(', ')}, onboarding_status, completed_at, updated_by, created_at, updated_at
      ) VALUES (?, ${profileFields.map(() => '?').join(', ')}, ?, ?, ?, ?, ?)
      ON CONFLICT(organization_id) DO UPDATE SET
        ${profileFields.map(field => `${field}=excluded.${field}`).join(', ')},
        onboarding_status=excluded.onboarding_status, completed_at=excluded.completed_at,
        updated_by=excluded.updated_by, updated_at=excluded.updated_at`)
        .bind(ORGANIZATION_ID, ...values, status, status === 'Complete' ? timestamp : null, ACTOR_NAME, timestamp, timestamp).run()
      await recordEvent(db, 'update', 'company_profile', ORGANIZATION_ID, `Company profile saved · ${percent}% complete`)
      return json({ ok: true, percent, status })
    }

    if (action === 'save_department') {
      if (!clean(body.name)) return json({ error: 'Department name is required.' }, 400)
      const departmentId = clean(body.id) || makeId('department')
      await db.prepare(`INSERT INTO company_departments (id, organization_id, name, code, leader_user_id, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET name=excluded.name, code=excluded.code, leader_user_id=excluded.leader_user_id, status=excluded.status, updated_at=excluded.updated_at`)
        .bind(departmentId, ORGANIZATION_ID, clean(body.name), clean(body.code), clean(body.leader_user_id) || null, clean(body.status) || 'Active', timestamp, timestamp).run()
      await recordEvent(db, 'update', 'department', departmentId, `Department saved · ${clean(body.name)}`)
      return json({ ok: true, id: departmentId })
    }

    if (action === 'save_territory') {
      if (!clean(body.name)) return json({ error: 'Territory name is required.' }, 400)
      const territoryId = clean(body.id) || makeId('territory')
      await db.prepare(`INSERT INTO company_territories (id, organization_id, name, states, manager_user_id, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET name=excluded.name, states=excluded.states, manager_user_id=excluded.manager_user_id, status=excluded.status, updated_at=excluded.updated_at`)
        .bind(territoryId, ORGANIZATION_ID, clean(body.name), clean(body.states), clean(body.manager_user_id) || null, clean(body.status) || 'Active', timestamp, timestamp).run()
      await recordEvent(db, 'update', 'territory', territoryId, `Territory saved · ${clean(body.name)}`)
      return json({ ok: true, id: territoryId })
    }

    if (action === 'save_facility') {
      const facilityId = clean(body.facility_id)
      if (!facilityId) return json({ error: 'Facility is required.' }, 400)
      const facility = await safeFirst(db, `SELECT id, name FROM facilities WHERE id = ?`, [facilityId])
      if (!facility) return json({ error: 'Facility was not found.' }, 404)
      const values = facilityFields.map(key => clean(body[key]) || null)
      const percent = facilityPercent(body)
      const status = percent === 100 ? 'Complete' : 'In progress'
      await db.prepare(`INSERT INTO facility_onboarding_profiles (
        facility_id, organization_id, ${facilityFields.join(', ')}, onboarding_status, completion_percent, completed_at, updated_by, created_at, updated_at
      ) VALUES (?, ?, ${facilityFields.map(() => '?').join(', ')}, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(facility_id) DO UPDATE SET
        ${facilityFields.map(field => `${field}=excluded.${field}`).join(', ')},
        onboarding_status=excluded.onboarding_status, completion_percent=excluded.completion_percent,
        completed_at=excluded.completed_at, updated_by=excluded.updated_by, updated_at=excluded.updated_at`)
        .bind(facilityId, ORGANIZATION_ID, ...values, status, percent, status === 'Complete' ? timestamp : null, ACTOR_NAME, timestamp, timestamp).run()
      await db.prepare(`UPDATE facilities SET establishment_number = ?, products = ?, sanitation_model = ?, sanitation_provider = ?, updated_at = ? WHERE id = ?`)
        .bind(clean(body.usda_establishment_number), clean(body.products), clean(body.sanitation_model) || 'Unknown', clean(body.sanitation_provider), timestamp, facilityId).run()
      await recordEvent(db, 'update', 'facility_onboarding', facilityId, `${facility.name} onboarding saved · ${percent}% complete`)
      return json({ ok: true, percent, status })
    }

    return json({ error: 'Unsupported action.' }, 400)
  } catch (error) {
    return json({ error: error.message || 'Company setup request failed.' }, 500)
  }
}
