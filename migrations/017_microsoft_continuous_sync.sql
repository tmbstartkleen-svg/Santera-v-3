-- Build 36: Outlook continuous sync, flagged work, schedules, and delta checkpoints
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS microsoft_delta_checkpoints (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  connection_id TEXT NOT NULL,
  service_key TEXT NOT NULL,
  scope_key TEXT NOT NULL,
  encrypted_delta_link TEXT DEFAULT '',
  initialization_vector TEXT DEFAULT '',
  key_version TEXT NOT NULL DEFAULT 'v1',
  sync_mode TEXT NOT NULL DEFAULT 'Initial',
  status TEXT NOT NULL DEFAULT 'Ready',
  items_seen INTEGER NOT NULL DEFAULT 0,
  changes_applied INTEGER NOT NULL DEFAULT 0,
  last_started_at TEXT,
  last_completed_at TEXT,
  next_scheduled_at TEXT,
  error_message TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (connection_id) REFERENCES microsoft_tenant_connections(id) ON DELETE CASCADE,
  UNIQUE (organization_id, service_key, scope_key)
);

CREATE TABLE IF NOT EXISTS microsoft_outlook_work_items (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  provider_object_id TEXT NOT NULL,
  source_service TEXT NOT NULL,
  item_kind TEXT NOT NULL,
  list_id TEXT DEFAULT '',
  title TEXT NOT NULL,
  sender_name TEXT DEFAULT '',
  sender_email TEXT DEFAULT '',
  importance TEXT DEFAULT 'normal',
  flag_status TEXT DEFAULT '',
  work_status TEXT NOT NULL DEFAULT 'Open',
  due_at TEXT,
  completed_at TEXT,
  received_at TEXT,
  provider_updated_at TEXT,
  web_url TEXT DEFAULT '',
  is_removed INTEGER NOT NULL DEFAULT 0,
  linked_work_item_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (linked_work_item_id) REFERENCES work_items(id) ON DELETE SET NULL,
  UNIQUE (organization_id, source_service, provider_object_id)
);

CREATE TABLE IF NOT EXISTS microsoft_continuous_sync_runs (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  connection_id TEXT NOT NULL,
  trigger_type TEXT NOT NULL,
  requested_services TEXT NOT NULL,
  result TEXT NOT NULL DEFAULT 'Running',
  pages_read INTEGER NOT NULL DEFAULT 0,
  items_seen INTEGER NOT NULL DEFAULT 0,
  changes_applied INTEGER NOT NULL DEFAULT 0,
  subscriptions_renewed INTEGER NOT NULL DEFAULT 0,
  error_message TEXT DEFAULT '',
  started_by_user_id TEXT,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (connection_id) REFERENCES microsoft_tenant_connections(id) ON DELETE CASCADE,
  FOREIGN KEY (started_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS microsoft_sync_schedules (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  enabled INTEGER NOT NULL DEFAULT 1,
  interval_minutes INTEGER NOT NULL DEFAULT 15,
  sync_mail INTEGER NOT NULL DEFAULT 1,
  sync_calendar INTEGER NOT NULL DEFAULT 1,
  sync_tasks INTEGER NOT NULL DEFAULT 1,
  auto_renew_subscriptions INTEGER NOT NULL DEFAULT 1,
  last_run_at TEXT,
  next_run_at TEXT,
  last_result TEXT DEFAULT 'Not run',
  updated_by_user_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (updated_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  UNIQUE (organization_id)
);

CREATE INDEX IF NOT EXISTS idx_ms_delta_due ON microsoft_delta_checkpoints(organization_id,status,next_scheduled_at);
CREATE INDEX IF NOT EXISTS idx_ms_outlook_work_open ON microsoft_outlook_work_items(organization_id,is_removed,work_status,item_kind,due_at);
CREATE INDEX IF NOT EXISTS idx_ms_continuous_runs_started ON microsoft_continuous_sync_runs(organization_id,started_at DESC);
CREATE INDEX IF NOT EXISTS idx_ms_schedule_due ON microsoft_sync_schedules(enabled,next_run_at);

INSERT OR IGNORE INTO microsoft_sync_schedules (
  id,organization_id,enabled,interval_minutes,sync_mail,sync_calendar,sync_tasks,
  auto_renew_subscriptions,next_run_at,created_at,updated_at
) VALUES (
  'ms_schedule_startkleen','startkleen',1,15,1,1,1,1,
  datetime('now','+15 minutes'),datetime('now'),datetime('now')
);
