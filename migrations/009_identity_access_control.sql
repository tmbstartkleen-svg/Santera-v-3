-- Build 28: Identity, roles, invitations, and facility-level access control
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS access_roles (
  role_key TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  permissions_json TEXT NOT NULL DEFAULT '[]',
  rank INTEGER NOT NULL DEFAULT 0,
  system_role INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id)
);

CREATE TABLE IF NOT EXISTS user_security_profiles (
  user_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  role_key TEXT NOT NULL DEFAULT 'read_only',
  auth_provider TEXT DEFAULT '',
  provider_subject TEXT DEFAULT '',
  mfa_status TEXT NOT NULL DEFAULT 'Not enrolled',
  access_scope TEXT NOT NULL DEFAULT 'Assigned facilities',
  invite_status TEXT NOT NULL DEFAULT 'Active',
  invited_at TEXT,
  joined_at TEXT,
  last_login_at TEXT,
  email_task_assignments INTEGER NOT NULL DEFAULT 1,
  email_compliance_alerts INTEGER NOT NULL DEFAULT 1,
  daily_digest INTEGER NOT NULL DEFAULT 1,
  timezone TEXT NOT NULL DEFAULT 'America/Chicago',
  updated_by TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES organization_users(id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (role_key) REFERENCES access_roles(role_key)
);

CREATE TABLE IF NOT EXISTS access_invitations (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  email TEXT NOT NULL,
  name TEXT DEFAULT '',
  role_key TEXT NOT NULL DEFAULT 'read_only',
  department TEXT DEFAULT '',
  territory TEXT DEFAULT '',
  facility_scope TEXT NOT NULL DEFAULT 'Assigned facilities',
  invited_by_user_id TEXT,
  invited_by_name TEXT DEFAULT '',
  provider_key TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Prepared',
  expires_at TEXT,
  accepted_at TEXT,
  cancelled_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (role_key) REFERENCES access_roles(role_key),
  FOREIGN KEY (invited_by_user_id) REFERENCES organization_users(id)
);

CREATE TABLE IF NOT EXISTS facility_user_access (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  facility_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  access_level TEXT NOT NULL DEFAULT 'View',
  granted_by_user_id TEXT,
  granted_by_name TEXT DEFAULT '',
  reason TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  revoked_at TEXT,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES organization_users(id) ON DELETE CASCADE,
  FOREIGN KEY (granted_by_user_id) REFERENCES organization_users(id),
  UNIQUE (facility_id, user_id)
);

CREATE TABLE IF NOT EXISTS identity_provider_configs (
  provider_key TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  display_name TEXT NOT NULL,
  provider_type TEXT NOT NULL,
  tenant_id TEXT DEFAULT '',
  client_id TEXT DEFAULT '',
  allowed_domain TEXT DEFAULT '',
  requested_scopes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Credentials required',
  last_verified_at TEXT,
  configured_by TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id)
);

CREATE INDEX IF NOT EXISTS idx_access_roles_org ON access_roles(organization_id, rank DESC);
CREATE INDEX IF NOT EXISTS idx_security_profiles_org ON user_security_profiles(organization_id, role_key);
CREATE INDEX IF NOT EXISTS idx_access_invitations_org ON access_invitations(organization_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_facility_user_access_user ON facility_user_access(user_id, revoked_at);
CREATE INDEX IF NOT EXISTS idx_facility_user_access_facility ON facility_user_access(facility_id, revoked_at);

INSERT OR IGNORE INTO access_roles (role_key, organization_id, name, description, permissions_json, rank, created_at, updated_at) VALUES
  ('owner', 'startkleen', 'Owner', 'Full company control, security administration, and all facilities.', '["company.manage","security.manage","people.manage","facility.all","fsqa.manage","sanitation.manage","sales.manage","tasks.delegate","documents.approve","audit.view"]', 100, datetime('now'), datetime('now')),
  ('administrator', 'startkleen', 'Administrator', 'Manage people, configuration, integrations, and company operations.', '["company.manage","security.manage","people.manage","facility.all","fsqa.manage","sanitation.manage","sales.manage","tasks.delegate","documents.approve","audit.view"]', 90, datetime('now'), datetime('now')),
  ('executive', 'startkleen', 'Executive', 'Company-wide visibility, approvals, reporting, and delegation.', '["company.view","facility.all","fsqa.view","sanitation.view","sales.manage","tasks.delegate","documents.approve","audit.view"]', 80, datetime('now'), datetime('now')),
  ('fsqa', 'startkleen', 'FSQA', 'Food-safety records, audits, corrective actions, documents, and assigned facilities.', '["company.view","facility.assigned","fsqa.manage","sanitation.view","tasks.delegate","documents.approve"]', 70, datetime('now'), datetime('now')),
  ('sanitation', 'startkleen', 'Sanitation', 'Sanitation execution, SSOP records, verification, and assigned facilities.', '["company.view","facility.assigned","fsqa.view","sanitation.manage","tasks.delegate","documents.view"]', 60, datetime('now'), datetime('now')),
  ('sales', 'startkleen', 'Sales', 'CRM, prospecting, territories, routes, and assigned account facilities.', '["company.view","facility.assigned","sales.manage","tasks.delegate","documents.view"]', 50, datetime('now'), datetime('now')),
  ('technician', 'startkleen', 'Technician', 'Execute assigned facility work, inspections, and sanitation tasks.', '["facility.assigned","sanitation.execute","tasks.assigned","documents.view"]', 30, datetime('now'), datetime('now')),
  ('read_only', 'startkleen', 'Read-only', 'View specifically assigned information without editing.', '["facility.assigned","fsqa.view","sanitation.view","sales.view","documents.view"]', 10, datetime('now'), datetime('now'));

INSERT OR IGNORE INTO user_security_profiles (
  user_id, organization_id, role_key, auth_provider, mfa_status, access_scope,
  invite_status, joined_at, updated_by, created_at, updated_at
) VALUES (
  'user_travis_blevins', 'startkleen', 'owner', '', 'Not enrolled', 'All facilities',
  'Active', datetime('now'), 'System migration', datetime('now'), datetime('now')
);

INSERT OR IGNORE INTO identity_provider_configs (
  provider_key, organization_id, display_name, provider_type, requested_scopes, status, created_at, updated_at
) VALUES
  ('microsoft', 'startkleen', 'Microsoft Entra ID', 'OIDC', 'openid,profile,email,offline_access', 'Credentials required', datetime('now'), datetime('now')),
  ('apple', 'startkleen', 'Sign in with Apple', 'OIDC', 'name,email', 'Credentials required', datetime('now'), datetime('now'));
