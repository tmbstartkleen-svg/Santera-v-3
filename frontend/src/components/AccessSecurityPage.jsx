import { useEffect, useMemo, useState } from 'react'
import './AccessSecurityPage.css'

const EMPTY_DATA = { actor: {}, roles: [], users: [], invitations: [], facilityAccess: [], providers: [], facilities: [], audit: [], enforcement: {} }

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?'
}

function dateLabel(value) {
  if (!value) return 'Never'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

async function accessRequest(options) {
  const response = await fetch('/api/access-control', options)
  const payload = await response.json()
  if (!response.ok) throw new Error(payload.error || 'Access control request failed')
  return payload
}

function Status({ children, tone = '' }) { return <span className={`access-status ${tone}`}>{children}</span> }
function Empty({ children }) { return <div className="access-empty">{children}</div> }

export default function AccessSecurityPage() {
  const [active, setActive] = useState('overview')
  const [data, setData] = useState(EMPTY_DATA)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [selectedUserId, setSelectedUserId] = useState('')
  const [userEdit, setUserEdit] = useState({ role_key: 'read_only', access_scope: 'Assigned facilities' })
  const [invite, setInvite] = useState({ name: '', email: '', role_key: 'read_only', department: '', territory: '', facility_scope: 'Assigned facilities', provider_key: 'microsoft' })
  const [grant, setGrant] = useState({ user_id: '', facility_id: '', access_level: 'View', reason: '' })
  const [providerEdit, setProviderEdit] = useState({})

  async function load(preferredUser = '') {
    try {
      const payload = await accessRequest()
      setData(payload)
      const user = payload.users.find(item => item.id === (preferredUser || selectedUserId)) || payload.users[0]
      if (user) {
        setSelectedUserId(user.id)
        setUserEdit({ role_key: user.role_key, access_scope: user.access_scope })
        setGrant(current => ({ ...current, user_id: current.user_id || user.id }))
      }
      setProviderEdit(Object.fromEntries(payload.providers.map(provider => [provider.provider_key, {
        tenant_id: provider.tenant_id || '', client_id: provider.client_id || '', allowed_domain: provider.allowed_domain || '',
      }])))
    } catch (error) { setMessage(error.message) } finally { setLoading(false) }
  }

  useEffect(() => {
    let current = true
    accessRequest().then(payload => {
      if (!current) return
      setData(payload)
      const user = payload.users[0]
      if (user) {
        setSelectedUserId(user.id)
        setUserEdit({ role_key: user.role_key, access_scope: user.access_scope })
        setGrant(value => ({ ...value, user_id: user.id }))
      }
      setProviderEdit(Object.fromEntries(payload.providers.map(provider => [provider.provider_key, { tenant_id: provider.tenant_id || '', client_id: provider.client_id || '', allowed_domain: provider.allowed_domain || '' }])))
    }).catch(error => { if (current) setMessage(error.message) }).finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [])

  async function mutate(action, values, success, preferredUser = '') {
    setBusy(true); setMessage('')
    try {
      const result = await accessRequest({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...values }) })
      setMessage(result.note || success)
      await load(preferredUser)
      return true
    } catch (error) { setMessage(error.message); return false } finally { setBusy(false) }
  }

  function chooseUser(id) {
    const user = data.users.find(item => item.id === id)
    setSelectedUserId(id)
    if (user) setUserEdit({ role_key: user.role_key, access_scope: user.access_scope })
  }

  async function createInvite(event) {
    event.preventDefault()
    if (await mutate('create_invitation', invite, 'Invitation prepared.')) setInvite({ name: '', email: '', role_key: 'read_only', department: '', territory: '', facility_scope: 'Assigned facilities', provider_key: 'microsoft' })
  }

  async function createGrant(event) {
    event.preventDefault()
    if (await mutate('grant_facility_access', grant, 'Facility access granted.', grant.user_id)) setGrant(current => ({ ...current, facility_id: '', access_level: 'View', reason: '' }))
  }

  const selectedUser = data.users.find(user => user.id === selectedUserId)
  const activeUsers = data.users.filter(user => user.status === 'Active')
  const openInvites = data.invitations.filter(item => ['Prepared', 'Sent'].includes(item.status))
  const activeGrants = data.facilityAccess.filter(item => !item.revoked_at)
  const configuredProviders = data.providers.filter(item => item.runtime_status === 'Runtime configured').length
  const securityScore = useMemo(() => {
    let points = 25
    if (data.users.every(user => user.role_key)) points += 20
    if (data.users.every(user => user.access_scope)) points += 15
    if (configuredProviders) points += 25
    if (data.users.length && data.users.every(user => user.mfa_status === 'Enforced')) points += 15
    return points
  }, [data.users, configuredProviders])
  const permissions = ['company.manage', 'security.manage', 'people.manage', 'facility.all', 'fsqa.manage', 'sanitation.manage', 'sales.manage', 'tasks.delegate', 'documents.approve', 'audit.view']
  const tabs = [['overview', 'Security posture'], ['people', 'People & roles'], ['invitations', 'Invitations'], ['facilities', 'Facility access'], ['providers', 'Identity providers'], ['audit', 'Security audit']]

  if (loading) return <div className="access-loading">Loading secure access foundation…</div>

  return <div className="access-page">
    <section className="access-hero">
      <div><p className="eyebrow">BUILD 28 · IDENTITY + ACCESS</p><h2>Control who can enter, what they can see, and where they can act.</h2><p>One governed access layer for FSQA, sanitation, sales, leadership, and every facility in the Santera operating system.</p><div className="access-hero__actions"><button onClick={() => setActive(configuredProviders ? 'people' : 'providers')}>{configuredProviders ? 'Review access' : 'Configure identity'} <span>→</span></button><span>Signed in locally as {data.actor.name}</span></div></div>
      <div className="access-score"><div className="access-score__dial" style={{ '--score': `${securityScore * 3.6}deg` }}><span><strong>{securityScore}</strong><small>/ 100</small></span></div><div><span>Security readiness</span><strong>{securityScore >= 80 ? 'Protected' : securityScore >= 55 ? 'Foundation ready' : 'Setup required'}</strong><small>{configuredProviders ? 'Runtime credentials detected' : 'Identity credentials still required'}</small></div></div>
    </section>

    <section className="access-metrics">
      <article><span>Active identities</span><strong>{activeUsers.length}</strong><small>{data.users.length} total company accounts</small></article>
      <article><span>Open invitations</span><strong>{openInvites.length}</strong><small>Prepared or awaiting acceptance</small></article>
      <article><span>Facility grants</span><strong>{activeGrants.length}</strong><small>Named location-level access</small></article>
      <article><span>Identity providers</span><strong>{configuredProviders}<em>/2</em></strong><small>Runtime credential sets detected</small></article>
    </section>

    {message && <div className={`access-message ${/saved|prepared|granted|updated|recorded/i.test(message) ? 'is-success' : ''}`}>{message}</div>}
    <div className="access-tabs">{tabs.map(([id, label]) => <button key={id} className={active === id ? 'active' : ''} onClick={() => setActive(id)}>{label}{id === 'invitations' && openInvites.length ? <em>{openInvites.length}</em> : null}</button>)}</div>

    {active === 'overview' && <div className="access-overview">
      <section className="access-panel access-panel--priority"><div className="access-heading"><div><p className="eyebrow">SECURITY GATE</p><h3>{configuredProviders ? 'Verify your first company sign-in' : 'Connect a company identity provider'}</h3></div><Status tone={configuredProviders ? 'ready' : 'warning'}>{configuredProviders ? 'Ready to verify' : 'Credentials required'}</Status></div><p>{configuredProviders ? 'Runtime credentials were detected. Complete the provider callback and verify a real account before enforcing the gateway across every platform API.' : 'Microsoft Entra ID is recommended for a company workspace. Apple can remain an optional secondary identity. Client secrets belong in encrypted runtime variables, never in this database.'}</p><button onClick={() => setActive('providers')}>Open identity setup →</button></section>
      <section className="access-panel"><div className="access-heading"><div><p className="eyebrow">ENFORCEMENT STATUS</p><h3>API boundary</h3></div></div><div className="access-enforcement"><div><span>Access administration API</span><Status tone="ready">{data.enforcement.admin_api}</Status></div><div><span>Current identity source</span><Status>{data.enforcement.identity_source}</Status></div><div><span>Platform-wide API gateway</span><Status tone="warning">{data.enforcement.platform_api}</Status></div><div><span>Session lifecycle</span><Status tone="warning">{data.enforcement.session_management}</Status></div></div></section>
      <section className="access-panel access-panel--wide"><div className="access-heading"><div><p className="eyebrow">ROLE ARCHITECTURE</p><h3>Eight operating roles</h3></div><button className="access-link" onClick={() => setActive('people')}>Assign roles</button></div><div className="access-role-cards">{data.roles.map(role => <article key={role.role_key}><span>{role.rank}</span><strong>{role.name}</strong><p>{role.description}</p><small>{role.permissions.length} permissions</small></article>)}</div></section>
    </div>}

    {active === 'people' && <div className="access-people">
      <aside className="access-panel access-user-index"><div className="access-heading"><div><p className="eyebrow">COMPANY IDENTITIES</p><h3>People</h3></div><span>{activeUsers.length} active</span></div><div>{data.users.map(user => <button key={user.id} className={user.id === selectedUserId ? 'active' : ''} onClick={() => chooseUser(user.id)}><span className="access-avatar">{initials(user.name)}</span><span><strong>{user.name}</strong><small>{user.security_role} · {user.department || 'No department'}</small></span><Status tone={user.status === 'Active' ? 'ready' : 'danger'}>{user.status}</Status></button>)}</div></aside>
      {selectedUser && <section className="access-panel access-user-detail"><div className="access-profile"><span className="access-avatar access-avatar--large">{initials(selectedUser.name)}</span><div><p className="eyebrow">IDENTITY RECORD</p><h3>{selectedUser.name}</h3><span>{selectedUser.title || 'Title not recorded'} · {selectedUser.email}</span></div><Status tone={selectedUser.status === 'Active' ? 'ready' : 'danger'}>{selectedUser.status}</Status></div>
        <div className="access-facts"><div><span>Authentication</span><strong>{selectedUser.auth_provider || 'Not linked'}</strong></div><div><span>MFA</span><strong>{selectedUser.mfa_status}</strong></div><div><span>Last login</span><strong>{dateLabel(selectedUser.last_login_at)}</strong></div><div><span>Territory</span><strong>{selectedUser.territory || 'Not assigned'}</strong></div></div>
        <form className="access-edit" onSubmit={event => { event.preventDefault(); mutate('update_user_security', { user_id: selectedUser.id, ...userEdit }, 'Security profile updated.', selectedUser.id) }}><label><span>Operating role</span><select value={userEdit.role_key} onChange={e => setUserEdit({ ...userEdit, role_key: e.target.value })}>{data.roles.map(role => <option key={role.role_key} value={role.role_key}>{role.name}</option>)}</select></label><label><span>Facility scope</span><select value={userEdit.access_scope} onChange={e => setUserEdit({ ...userEdit, access_scope: e.target.value })}><option>Assigned facilities</option><option>All facilities</option></select></label><button disabled={busy}>Save access profile</button></form>
        <div className="access-user-actions"><button className={selectedUser.status === 'Active' ? 'danger' : ''} disabled={busy || selectedUser.id === data.actor.id} onClick={() => mutate('set_user_status', { user_id: selectedUser.id, status: selectedUser.status === 'Active' ? 'Inactive' : 'Active' }, 'Account status updated.', selectedUser.id)}>{selectedUser.status === 'Active' ? 'Deactivate account' : 'Reactivate account'}</button><small>{selectedUser.id === data.actor.id ? 'The current security administrator cannot deactivate their own account.' : 'Deactivation preserves the audit trail and revokes future sign-in.'}</small></div>
      </section>}
      <section className="access-panel access-panel--wide"><div className="access-heading"><div><p className="eyebrow">PERMISSION MATRIX</p><h3>What each role can do</h3></div><span>System governed</span></div><div className="access-matrix"><div className="access-matrix__row head"><strong>Permission</strong>{data.roles.map(role => <span key={role.role_key}>{role.name}</span>)}</div>{permissions.map(permission => <div className="access-matrix__row" key={permission}><strong>{permission.replace('.', ' · ')}</strong>{data.roles.map(role => <span key={role.role_key} className={role.permissions.includes(permission) ? 'yes' : ''}>{role.permissions.includes(permission) ? '●' : '—'}</span>)}</div>)}</div></section>
    </div>}

    {active === 'invitations' && <div className="access-invitations">
      <section className="access-panel"><div className="access-heading"><div><p className="eyebrow">CONTROLLED ONBOARDING</p><h3>Invitation register</h3></div><span>{data.invitations.length} total</span></div>{data.invitations.length ? <div className="invite-list">{data.invitations.map(item => <article key={item.id}><div className="access-avatar">{initials(item.name || item.email)}</div><div><strong>{item.name || item.email}</strong><span>{item.email} · {item.role_name}</span><small>Expires {dateLabel(item.expires_at)} · {item.provider_key || 'Provider not selected'}</small></div><Status tone={item.status === 'Cancelled' ? 'danger' : item.status === 'Accepted' ? 'ready' : 'warning'}>{item.status}</Status>{['Prepared', 'Sent'].includes(item.status) && <button onClick={() => mutate('cancel_invitation', { id: item.id }, 'Invitation cancelled.')}>Cancel</button>}</article>)}</div> : <Empty>No invitation records yet.</Empty>}</section>
      <section className="access-panel access-panel--sticky"><div className="access-heading"><div><p className="eyebrow">INVITE TEAM MEMBER</p><h3>Prepare access</h3></div></div><p className="access-note">This records a governed invitation. Delivery remains disabled until an identity provider and email service are verified.</p><form className="access-form" onSubmit={createInvite}><label><span>Name</span><input value={invite.name} onChange={e => setInvite({ ...invite, name: e.target.value })}/></label><label><span>Company email</span><input required type="email" value={invite.email} onChange={e => setInvite({ ...invite, email: e.target.value })}/></label><label><span>Role</span><select value={invite.role_key} onChange={e => setInvite({ ...invite, role_key: e.target.value })}>{data.roles.map(role => <option key={role.role_key} value={role.role_key}>{role.name}</option>)}</select></label><label><span>Department</span><input value={invite.department} onChange={e => setInvite({ ...invite, department: e.target.value })}/></label><label><span>Territory</span><input value={invite.territory} onChange={e => setInvite({ ...invite, territory: e.target.value })}/></label><label><span>Facility scope</span><select value={invite.facility_scope} onChange={e => setInvite({ ...invite, facility_scope: e.target.value })}><option>Assigned facilities</option><option>All facilities</option></select></label><label><span>Identity provider</span><select value={invite.provider_key} onChange={e => setInvite({ ...invite, provider_key: e.target.value })}><option value="microsoft">Microsoft Entra ID</option><option value="apple">Sign in with Apple</option></select></label><button disabled={busy}>{busy ? 'Preparing…' : 'Prepare invitation'}</button></form></section>
    </div>}

    {active === 'facilities' && <div className="access-facilities">
      <section className="access-panel"><div className="access-heading"><div><p className="eyebrow">FACILITY-LEVEL SECURITY</p><h3>Active access grants</h3></div><span>{activeGrants.length} active</span></div>{activeGrants.length ? <div className="grant-list">{activeGrants.map(item => <article key={item.id}><span className="access-avatar">{initials(item.user_name)}</span><div><strong>{item.user_name}</strong><span>{item.facility_name} · {item.facility_city}, {item.facility_state}</span><small>{item.reason || 'No access reason recorded'} · granted by {item.granted_by_name}</small></div><Status>{item.access_level}</Status><button onClick={() => mutate('revoke_facility_access', { id: item.id }, 'Facility access revoked.', item.user_id)}>Revoke</button></article>)}</div> : <Empty>No named facility access grants. Users with “Assigned facilities” will need grants before enforcement.</Empty>}</section>
      <section className="access-panel access-panel--sticky"><div className="access-heading"><div><p className="eyebrow">GRANT ACCESS</p><h3>Assign a facility</h3></div></div><form className="access-form" onSubmit={createGrant}><label><span>Team member</span><select required value={grant.user_id} onChange={e => setGrant({ ...grant, user_id: e.target.value })}><option value="">Select person</option>{activeUsers.map(user => <option key={user.id} value={user.id}>{user.name} · {user.security_role}</option>)}</select></label><label><span>Facility</span><select required value={grant.facility_id} onChange={e => setGrant({ ...grant, facility_id: e.target.value })}><option value="">Select facility</option>{data.facilities.map(facility => <option key={facility.id} value={facility.id}>{facility.name} · {facility.city}, {facility.state}</option>)}</select></label><label><span>Access level</span><select value={grant.access_level} onChange={e => setGrant({ ...grant, access_level: e.target.value })}><option>View</option><option>Contribute</option><option>Manage</option></select></label><label><span>Business reason</span><textarea value={grant.reason} onChange={e => setGrant({ ...grant, reason: e.target.value })} placeholder="Account owner, sanitation lead, FSQA oversight…"/></label><button disabled={busy}>Grant facility access</button></form></section>
    </div>}

    {active === 'providers' && <div className="provider-grid">{data.providers.map(provider => { const edit = providerEdit[provider.provider_key] || {}; return <section className="access-panel provider-card" key={provider.provider_key}><div className="provider-mark">{provider.provider_key === 'microsoft' ? 'M' : 'A'}</div><div className="access-heading"><div><p className="eyebrow">{provider.provider_type} IDENTITY</p><h3>{provider.display_name}</h3></div><Status tone={provider.runtime_status === 'Runtime configured' ? 'ready' : 'warning'}>{provider.runtime_status}</Status></div><p>{provider.provider_key === 'microsoft' ? 'Recommended company identity for Outlook, Teams, SharePoint, Planner, and Entra-managed employees.' : 'Optional secondary sign-in for approved users with managed Apple identities.'}</p><div className="provider-scope"><span>Requested scopes</span><strong>{provider.requested_scopes}</strong></div><form className="access-form" onSubmit={event => { event.preventDefault(); mutate('save_provider_metadata', { provider_key: provider.provider_key, ...edit }, 'Provider metadata saved.') }}><label><span>{provider.provider_key === 'microsoft' ? 'Tenant ID' : 'Team ID'}</span><input value={edit.tenant_id || ''} onChange={e => setProviderEdit({ ...providerEdit, [provider.provider_key]: { ...edit, tenant_id: e.target.value } })}/></label><label><span>Client ID</span><input value={edit.client_id || ''} onChange={e => setProviderEdit({ ...providerEdit, [provider.provider_key]: { ...edit, client_id: e.target.value } })}/></label><label><span>Allowed company domain</span><input value={edit.allowed_domain || ''} onChange={e => setProviderEdit({ ...providerEdit, [provider.provider_key]: { ...edit, allowed_domain: e.target.value } })} placeholder="company.com"/></label><button disabled={busy}>Save non-secret metadata</button></form><div className="provider-secret"><strong>Encrypted runtime variables required</strong><code>{provider.provider_key === 'microsoft' ? 'MICROSOFT_CLIENT_SECRET' : 'APPLE_PRIVATE_KEY'}</code><small>Secrets are intentionally never accepted by this form or stored in D1.</small></div></section> })}</div>}

    {active === 'audit' && <section className="access-panel"><div className="access-heading"><div><p className="eyebrow">IMMUTABLE HISTORY</p><h3>Security audit trail</h3></div><span>{data.audit.length} recent events</span></div>{data.audit.length ? <div className="security-audit"><div className="security-audit__row head"><span>Time</span><span>Actor</span><span>Action</span><span>Entity</span><span>Summary</span></div>{data.audit.map(item => <div className="security-audit__row" key={item.id}><span>{dateLabel(item.created_at)}</span><span>{item.actor_name}</span><span><Status>{item.action}</Status></span><span>{item.entity_type}</span><span>{item.summary}</span></div>)}</div> : <Empty>Security events will appear here as roles, invitations, providers, and facility access change.</Empty>}</section>}
  </div>
}
