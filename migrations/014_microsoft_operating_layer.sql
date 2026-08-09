-- Build 33: Governed Microsoft 365 operating layer and synchronization queue
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS microsoft_tenant_connections (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  tenant_id TEXT DEFAULT '',
  client_id TEXT DEFAULT '',
  allowed_domain TEXT DEFAULT '',
  redirect_uri TEXT DEFAULT '',
  connection_mode TEXT NOT NULL DEFAULT 'Delegated',
  status TEXT NOT NULL DEFAULT 'Credentials required',
  consented_scopes TEXT NOT NULL DEFAULT '',
  connected_account TEXT DEFAULT '',
  connected_by_user_id TEXT,
  authorized_at TEXT,
  last_verified_at TEXT,
  disconnected_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (connected_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  UNIQUE (organization_id)
);

CREATE TABLE IF NOT EXISTS microsoft_capabilities (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  service_key TEXT NOT NULL,
  display_name TEXT NOT NULL,
  purpose TEXT DEFAULT '',
  graph_resource TEXT DEFAULT '',
  requested_scopes TEXT NOT NULL,
  sync_direction TEXT NOT NULL DEFAULT 'Santera to Microsoft',
  approval_mode TEXT NOT NULL DEFAULT 'Human approval',
  status TEXT NOT NULL DEFAULT 'Awaiting connection',
  enabled INTEGER NOT NULL DEFAULT 1,
  last_verified_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  UNIQUE (organization_id, service_key)
);

CREATE TABLE IF NOT EXISTS microsoft_user_mappings (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  user_id TEXT NOT NULL,
  microsoft_user_id TEXT DEFAULT '',
  user_principal_name TEXT NOT NULL,
  mapping_status TEXT NOT NULL DEFAULT 'Prepared',
  verified_at TEXT,
  created_by_user_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (user_id) REFERENCES organization_users(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  UNIQUE (organization_id, user_id),
  UNIQUE (organization_id, user_principal_name)
);

CREATE TABLE IF NOT EXISTS microsoft_sync_queue (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  source_entity_type TEXT NOT NULL,
  source_entity_id TEXT NOT NULL,
  source_title TEXT NOT NULL,
  target_service TEXT NOT NULL,
  operation TEXT NOT NULL DEFAULT 'Create or update',
  approval_status TEXT NOT NULL DEFAULT 'Approved for sync',
  sync_status TEXT NOT NULL DEFAULT 'Held for connection',
  payload_json TEXT NOT NULL DEFAULT '{}',
  requested_by_user_id TEXT,
  requested_by_name TEXT DEFAULT '',
  approved_by_user_id TEXT,
  approved_at TEXT,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  last_attempt_at TEXT,
  next_attempt_at TEXT,
  external_object_id TEXT DEFAULT '',
  external_web_url TEXT DEFAULT '',
  error_message TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (requested_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (approved_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  UNIQUE (organization_id, source_entity_type, source_entity_id, target_service)
);

CREATE TABLE IF NOT EXISTS microsoft_sync_activity (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  queue_item_id TEXT,
  event_type TEXT NOT NULL,
  actor_user_id TEXT,
  actor_name TEXT NOT NULL,
  detail TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (queue_item_id) REFERENCES microsoft_sync_queue(id) ON DELETE CASCADE,
  FOREIGN KEY (actor_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_microsoft_capabilities_status ON microsoft_capabilities(organization_id, status, service_key);
CREATE INDEX IF NOT EXISTS idx_microsoft_mappings_user ON microsoft_user_mappings(organization_id, user_id);
CREATE INDEX IF NOT EXISTS idx_microsoft_queue_status ON microsoft_sync_queue(organization_id, sync_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_microsoft_activity_created ON microsoft_sync_activity(organization_id, created_at DESC);

INSERT OR IGNORE INTO microsoft_tenant_connections (id,organization_id,status,created_at,updated_at)
VALUES ('microsoft_connection_startkleen','startkleen','Credentials required',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO microsoft_capabilities (id,organization_id,service_key,display_name,purpose,graph_resource,requested_scopes,sync_direction,approval_mode,status,created_at,updated_at) VALUES
  ('ms_cap_calendar','startkleen','outlook_calendar','Outlook Calendar','Plant visits, audits, reminders, and delegated work dates.','calendar/events','Calendars.ReadWrite','Two-way after approval','Human approval','Awaiting connection',datetime('now'),datetime('now')),
  ('ms_cap_planner','startkleen','planner','Microsoft Planner','Shared company plans and assigned operational work.','planner/tasks','Tasks.ReadWrite','Two-way after approval','Human approval','Awaiting connection',datetime('now'),datetime('now')),
  ('ms_cap_todo','startkleen','todo','Microsoft To Do','Personal assigned tasks, reminders, and completion status.','todo/lists/tasks','Tasks.ReadWrite','Two-way after approval','User approval','Awaiting connection',datetime('now'),datetime('now')),
  ('ms_cap_teams','startkleen','teams','Microsoft Teams','Calendar-backed meetings and approved team notifications.','onlineMeetings','OnlineMeetings.ReadWrite','Santera to Microsoft','Human approval','Awaiting connection',datetime('now'),datetime('now')),
  ('ms_cap_sharepoint','startkleen','sharepoint','SharePoint / OneDrive','Controlled-document links and approved audit packets.','drives/items','Files.ReadWrite','Two-way metadata','Document approval','Awaiting connection',datetime('now'),datetime('now')),
  ('ms_cap_mail','startkleen','outlook_mail','Outlook Mail','Approved CRM follow-ups and assignment notifications.','messages','Mail.ReadWrite,Mail.Send','Santera to Microsoft','Send approval','Awaiting connection',datetime('now'),datetime('now'));
