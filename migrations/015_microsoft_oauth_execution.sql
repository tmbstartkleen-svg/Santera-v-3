-- Build 34: Microsoft OAuth, encrypted token vault, destinations, and execution audit
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS microsoft_oauth_states (
  state_hash TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  connection_id TEXT NOT NULL,
  requested_by_user_id TEXT,
  code_verifier TEXT NOT NULL,
  redirect_uri TEXT NOT NULL,
  requested_scopes TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (connection_id) REFERENCES microsoft_tenant_connections(id) ON DELETE CASCADE,
  FOREIGN KEY (requested_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS microsoft_token_vault (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  connection_id TEXT NOT NULL,
  encrypted_token_bundle TEXT NOT NULL,
  initialization_vector TEXT NOT NULL,
  key_version TEXT NOT NULL DEFAULT 'v1',
  token_type TEXT NOT NULL DEFAULT 'Bearer',
  scopes TEXT NOT NULL DEFAULT '',
  access_token_expires_at TEXT,
  refresh_recorded_at TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (connection_id) REFERENCES microsoft_tenant_connections(id) ON DELETE CASCADE,
  UNIQUE (connection_id)
);

CREATE TABLE IF NOT EXISTS microsoft_service_targets (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  service_key TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT DEFAULT '',
  secondary_target_id TEXT DEFAULT '',
  target_label TEXT DEFAULT '',
  owner_upn TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Configuration required',
  verified_at TEXT,
  updated_by_user_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (updated_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  UNIQUE (organization_id, service_key)
);

CREATE TABLE IF NOT EXISTS microsoft_sync_executions (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  queue_item_id TEXT NOT NULL,
  service_key TEXT NOT NULL,
  operation TEXT NOT NULL,
  request_summary TEXT DEFAULT '',
  response_status INTEGER,
  provider_request_id TEXT DEFAULT '',
  result TEXT NOT NULL,
  error_code TEXT DEFAULT '',
  error_message TEXT DEFAULT '',
  started_at TEXT NOT NULL,
  completed_at TEXT,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (queue_item_id) REFERENCES microsoft_sync_queue(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_microsoft_oauth_expiry ON microsoft_oauth_states(organization_id, expires_at, used_at);
CREATE INDEX IF NOT EXISTS idx_microsoft_executions_queue ON microsoft_sync_executions(queue_item_id, started_at DESC);

INSERT OR IGNORE INTO microsoft_service_targets (id,organization_id,service_key,target_type,status,created_at,updated_at) VALUES
  ('ms_target_calendar','startkleen','outlook_calendar','Mailbox calendar','Ready after authorization',datetime('now'),datetime('now')),
  ('ms_target_planner','startkleen','planner','Plan and bucket','Configuration required',datetime('now'),datetime('now')),
  ('ms_target_todo','startkleen','todo','Task list','Configuration required',datetime('now'),datetime('now')),
  ('ms_target_teams','startkleen','teams','Mailbox calendar-backed meeting','Ready after authorization',datetime('now'),datetime('now')),
  ('ms_target_sharepoint','startkleen','sharepoint','Drive and parent folder','Configuration required',datetime('now'),datetime('now')),
  ('ms_target_mail','startkleen','outlook_mail','Mailbox drafts','Ready after authorization',datetime('now'),datetime('now'));

UPDATE microsoft_capabilities SET purpose='Calendar-backed Teams meetings created as approved Outlook events.',graph_resource='calendar/events',requested_scopes='Calendars.ReadWrite',updated_at=datetime('now') WHERE organization_id='startkleen' AND service_key='teams';
UPDATE microsoft_capabilities SET requested_scopes='Mail.ReadWrite',purpose='Approved CRM and assignment drafts; sending remains a separate human action.',updated_at=datetime('now') WHERE organization_id='startkleen' AND service_key='outlook_mail';
