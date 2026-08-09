function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
}

const ORGANIZATION_ID = 'startkleen'
const LOCAL_ACTOR_EMAIL = 'travis@startkleen.local'
const VALID_SCOPES = new Set(['All facilities', 'Assigned facilities'])
const VALID_ACCESS_LEVELS = new Set(['View', 'Contribute', 'Manage'])
const now = () => new Date().toISOString()
const makeId = prefix => `${prefix}_${crypto.randomUUID()}`
const clean = value => String(value ?? '').trim()

export function permissionAllows(permissions = [], required = '') {
  if (permissions.includes(required)) return true
  const [area, action] = required.split('.')
  return action === 'view' && permissions.includes(`${area}.manage`)
}

export function providerRuntimeState(providerKey, env = {}) {
  const configured = providerKey === 'microsoft'
    ? Boolean(env.MICROSOFT_CLIENT_ID && env.MICROSOFT_TENANT_ID && env.MICROSOFT_CLIENT_SECRET)
    : Boolean(env.APPLE_CLIENT_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY)
  return configured ? 'Runtime configured' : 'Credentials required'
}

export function requestIdentityEmail(request) {
  const url = new URL(request.url)
  const accessEmail = request.headers.get('cf-access-authenticated-user-email') || ''
  if (accessEmail) return clean(accessEmail).toLowerCase()
  if (['127.0.0.1', 'localhost'].includes(url.hostname)) {
    return clean(request.headers.get('x-santera-user-email') || LOCAL_ACTOR_EMAIL).toLowerCase()
  }
  return ''
}

async function safeAll(db, sql, binds = []) {
  try { return (await db.prepare(sql).bind(...binds).all()).results || [] } catch { return [] }
}

async function safeFirst(db, sql, binds = []) {
  try { return await db.prepare(sql).bind(...binds).first() } catch { return null }
}

async function resolveActor(db, request) {
  const email = requestIdentityEmail(request)
  if (!email) return null
  const actor = await safeFirst(db, `SELECT u.id, u.name, u.email, u.status, s.role_key, r.permissions_json
    FROM organization_users u
    LEFT JOIN user_security_profiles s ON s.user_id = u.id
    LEFT JOIN access_roles r ON r.role_key = s.role_key
    WHERE lower(u.email) = ? AND u.organization_id = ?`, [email, ORGANIZATION_ID])
  if (!actor || actor.status === 'Inactive') return null
  try { actor.permissions = JSON.parse(actor.permissions_json || '[]') } catch { actor.permissions = [] }
  return actor
}

async function recordAudit(db, actor, action, entityType, entityId, summary) {
  await db.prepare(`INSERT INTO audit_log (id, actor_id, actor_name, action, entity_type, entity_id, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(makeId('audit'), actor.id, actor.name, action, entityType, entityId, summary, now()).run()
}

async function securityContext(db, request) {
  const actor = await resolveActor(db, request)
  if (!actor) return { error: json({ error: 'Authenticated company identity required.' }, 401) }
  if (!permissionAllows(actor.permissions, 'security.manage')) return { error: json({ error: 'Security administrator permission required.' }, 403) }
  return { actor }
}

export async function onRequestGet({ request, env }) {
  const db = env.DB
  const actor = await resolveActor(db, request)
  if (!actor) return json({ error: 'Authenticated company identity required.' }, 401)
  const [roles, users, invitations, facilityAccess, providers, facilities, audit] = await Promise.all([
    safeAll(db, `SELECT * FROM access_roles WHERE organization_id = ? AND status = 'Active' ORDER BY rank DESC`, [ORGANIZATION_ID]),
    safeAll(db, `SELECT u.id, u.name, u.email, u.title, u.department, u.territory, u.status,
      COALESCE(s.role_key, 'read_only') AS role_key, COALESCE(r.name, 'Read-only') AS security_role,
      COALESCE(s.auth_provider, '') AS auth_provider, COALESCE(s.mfa_status, 'Not enrolled') AS mfa_status,
      COALESCE(s.access_scope, 'Assigned facilities') AS access_scope, COALESCE(s.invite_status, 'Not invited') AS invite_status,
      s.last_login_at, COALESCE(s.email_task_assignments, 1) AS email_task_assignments,
      COALESCE(s.email_compliance_alerts, 1) AS email_compliance_alerts, COALESCE(s.daily_digest, 1) AS daily_digest,
      COALESCE(s.timezone, 'America/Chicago') AS timezone
      FROM organization_users u
      LEFT JOIN user_security_profiles s ON s.user_id = u.id
      LEFT JOIN access_roles r ON r.role_key = s.role_key
      WHERE u.organization_id = ? ORDER BY CASE u.status WHEN 'Active' THEN 0 ELSE 1 END, u.name`, [ORGANIZATION_ID]),
    safeAll(db, `SELECT i.*, r.name AS role_name FROM access_invitations i LEFT JOIN access_roles r ON r.role_key = i.role_key WHERE i.organization_id = ? ORDER BY i.created_at DESC LIMIT 100`, [ORGANIZATION_ID]),
    safeAll(db, `SELECT a.*, f.name AS facility_name, f.city AS facility_city, f.state AS facility_state, u.name AS user_name, u.email AS user_email
      FROM facility_user_access a JOIN facilities f ON f.id = a.facility_id JOIN organization_users u ON u.id = a.user_id
      WHERE a.organization_id = ? ORDER BY CASE WHEN a.revoked_at IS NULL THEN 0 ELSE 1 END, f.name, u.name`, [ORGANIZATION_ID]),
    safeAll(db, `SELECT * FROM identity_provider_configs WHERE organization_id = ? ORDER BY display_name`, [ORGANIZATION_ID]),
    safeAll(db, `SELECT id, name, city, state, status FROM facilities ORDER BY name`),
    safeAll(db, `SELECT * FROM audit_log WHERE entity_type IN ('access_invitation','user_security','facility_access','identity_provider') ORDER BY created_at DESC LIMIT 100`),
  ])
  const runtimeProviders = providers.map(provider => ({
    ...provider,
    runtime_status: providerRuntimeState(provider.provider_key, env),
    effective_status: providerRuntimeState(provider.provider_key, env) === 'Runtime configured' ? 'Ready to verify' : provider.status,
  }))
  return json({
    actor: { id: actor.id, name: actor.name, email: actor.email, role_key: actor.role_key, permissions: actor.permissions },
    roles: roles.map(role => ({ ...role, permissions: JSON.parse(role.permissions_json || '[]') })),
    users, invitations, facilityAccess, providers: runtimeProviders, facilities, audit,
    enforcement: {
      admin_api: 'Enforced', identity_source: request.headers.get('cf-access-authenticated-user-email') ? 'Cloudflare Access' : 'Local owner fallback',
      platform_api: 'Gateway activation required', session_management: 'Identity provider required',
    },
  })
}

export async function onRequestPost({ request, env }) {
  const db = env.DB
  const context = await securityContext(db, request)
  if (context.error) return context.error
  const { actor } = context
  const body = await request.json().catch(() => ({}))
  const action = clean(body.action)
  const timestamp = now()

  try {
    if (action === 'create_invitation') {
      const email = clean(body.email).toLowerCase()
      const name = clean(body.name)
      const roleKey = clean(body.role_key) || 'read_only'
      if (!email || !email.includes('@')) return json({ error: 'A valid company email is required.' }, 400)
      if (!await safeFirst(db, `SELECT role_key FROM access_roles WHERE role_key = ? AND status = 'Active'`, [roleKey])) return json({ error: 'Select a valid role.' }, 400)
      if (await safeFirst(db, `SELECT id FROM organization_users WHERE lower(email) = ?`, [email])) return json({ error: 'This person already has a company account.' }, 409)
      if (await safeFirst(db, `SELECT id FROM access_invitations WHERE lower(email) = ? AND status IN ('Prepared','Sent')`, [email])) return json({ error: 'An open invitation already exists for this email.' }, 409)
      const invitationId = makeId('invite')
      const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString()
      await db.prepare(`INSERT INTO access_invitations (id, organization_id, email, name, role_key, department, territory, facility_scope, invited_by_user_id, invited_by_name, provider_key, status, expires_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Prepared', ?, ?, ?)`)
        .bind(invitationId, ORGANIZATION_ID, email, name, roleKey, clean(body.department), clean(body.territory), VALID_SCOPES.has(body.facility_scope) ? body.facility_scope : 'Assigned facilities', actor.id, actor.name, clean(body.provider_key), expiresAt, timestamp, timestamp).run()
      await recordAudit(db, actor, 'prepare', 'access_invitation', invitationId, `Prepared ${roleKey} invitation for ${email}; delivery awaits an identity provider`)
      return json({ ok: true, id: invitationId, status: 'Prepared', note: 'Invitation recorded. Connect and verify an identity provider before sending.' }, 201)
    }

    if (action === 'cancel_invitation') {
      if (!clean(body.id)) return json({ error: 'Invitation id is required.' }, 400)
      await db.prepare(`UPDATE access_invitations SET status = 'Cancelled', cancelled_at = ?, updated_at = ? WHERE id = ? AND status IN ('Prepared','Sent')`).bind(timestamp, timestamp, clean(body.id)).run()
      await recordAudit(db, actor, 'cancel', 'access_invitation', clean(body.id), 'Cancelled access invitation')
      return json({ ok: true })
    }

    if (action === 'update_user_security') {
      const userId = clean(body.user_id)
      const roleKey = clean(body.role_key)
      const scope = VALID_SCOPES.has(body.access_scope) ? body.access_scope : 'Assigned facilities'
      if (!userId || !roleKey) return json({ error: 'User and role are required.' }, 400)
      if (!await safeFirst(db, `SELECT role_key FROM access_roles WHERE role_key = ? AND status = 'Active'`, [roleKey])) return json({ error: 'Role was not found.' }, 404)
      const user = await safeFirst(db, `SELECT id, name FROM organization_users WHERE id = ?`, [userId])
      if (!user) return json({ error: 'User was not found.' }, 404)
      await db.prepare(`INSERT INTO user_security_profiles (user_id, organization_id, role_key, access_scope, invite_status, joined_at, updated_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'Active', ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET role_key=excluded.role_key, access_scope=excluded.access_scope, updated_by=excluded.updated_by, updated_at=excluded.updated_at`)
        .bind(userId, ORGANIZATION_ID, roleKey, scope, timestamp, actor.name, timestamp, timestamp).run()
      await db.prepare(`UPDATE organization_users SET role = ?, updated_at = ? WHERE id = ?`).bind(roleKey, timestamp, userId).run()
      await recordAudit(db, actor, 'update', 'user_security', userId, `Updated ${user.name} to ${roleKey} · ${scope}`)
      return json({ ok: true })
    }

    if (action === 'set_user_status') {
      const userId = clean(body.user_id)
      const status = body.status === 'Inactive' ? 'Inactive' : 'Active'
      if (!userId || userId === actor.id && status === 'Inactive') return json({ error: 'You cannot deactivate the current security administrator.' }, 400)
      await db.prepare(`UPDATE organization_users SET status = ?, updated_at = ? WHERE id = ?`).bind(status, timestamp, userId).run()
      await recordAudit(db, actor, 'update', 'user_security', userId, `Set account status to ${status}`)
      return json({ ok: true })
    }

    if (action === 'save_preferences') {
      const userId = clean(body.user_id)
      if (!userId) return json({ error: 'User is required.' }, 400)
      await db.prepare(`UPDATE user_security_profiles SET email_task_assignments = ?, email_compliance_alerts = ?, daily_digest = ?, timezone = ?, updated_by = ?, updated_at = ? WHERE user_id = ?`)
        .bind(body.email_task_assignments ? 1 : 0, body.email_compliance_alerts ? 1 : 0, body.daily_digest ? 1 : 0, clean(body.timezone) || 'America/Chicago', actor.name, timestamp, userId).run()
      await recordAudit(db, actor, 'update', 'user_security', userId, 'Updated notification and timezone preferences')
      return json({ ok: true })
    }

    if (action === 'grant_facility_access') {
      const userId = clean(body.user_id); const facilityId = clean(body.facility_id)
      const accessLevel = VALID_ACCESS_LEVELS.has(body.access_level) ? body.access_level : 'View'
      if (!userId || !facilityId) return json({ error: 'User and facility are required.' }, 400)
      if (!await safeFirst(db, `SELECT id FROM organization_users WHERE id = ?`, [userId])) return json({ error: 'User was not found.' }, 404)
      const facility = await safeFirst(db, `SELECT id, name FROM facilities WHERE id = ?`, [facilityId])
      if (!facility) return json({ error: 'Facility was not found.' }, 404)
      const accessId = makeId('facility_access')
      await db.prepare(`INSERT INTO facility_user_access (id, organization_id, facility_id, user_id, access_level, granted_by_user_id, granted_by_name, reason, created_at, updated_at, revoked_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
        ON CONFLICT(facility_id, user_id) DO UPDATE SET access_level=excluded.access_level, granted_by_user_id=excluded.granted_by_user_id, granted_by_name=excluded.granted_by_name, reason=excluded.reason, updated_at=excluded.updated_at, revoked_at=NULL`)
        .bind(accessId, ORGANIZATION_ID, facilityId, userId, accessLevel, actor.id, actor.name, clean(body.reason), timestamp, timestamp).run()
      await recordAudit(db, actor, 'grant', 'facility_access', `${facilityId}:${userId}`, `Granted ${accessLevel} access to ${facility.name}`)
      return json({ ok: true, id: accessId })
    }

    if (action === 'revoke_facility_access') {
      const accessId = clean(body.id)
      if (!accessId) return json({ error: 'Access grant id is required.' }, 400)
      await db.prepare(`UPDATE facility_user_access SET revoked_at = ?, updated_at = ? WHERE id = ?`).bind(timestamp, timestamp, accessId).run()
      await recordAudit(db, actor, 'revoke', 'facility_access', accessId, 'Revoked facility access')
      return json({ ok: true })
    }

    if (action === 'save_provider_metadata') {
      const providerKey = clean(body.provider_key)
      if (!['microsoft', 'apple'].includes(providerKey)) return json({ error: 'Supported provider is required.' }, 400)
      const runtimeState = providerRuntimeState(providerKey, env)
      const status = runtimeState === 'Runtime configured' ? 'Ready to verify' : 'Credentials required'
      await db.prepare(`UPDATE identity_provider_configs SET tenant_id = ?, client_id = ?, allowed_domain = ?, status = ?, configured_by = ?, updated_at = ? WHERE provider_key = ?`)
        .bind(clean(body.tenant_id), clean(body.client_id), clean(body.allowed_domain).toLowerCase(), status, actor.name, timestamp, providerKey).run()
      await recordAudit(db, actor, 'update', 'identity_provider', providerKey, `Updated ${providerKey} non-secret metadata · ${status}`)
      return json({ ok: true, status, note: 'Client secrets and private keys must be configured as encrypted runtime environment variables.' })
    }

    return json({ error: 'Unsupported action.' }, 400)
  } catch (error) {
    return json({ error: error.message || 'Access control request failed.' }, 500)
  }
}
