-- Build 15: Automation, Grounded Assistant, and Integration Hub
CREATE TABLE IF NOT EXISTS automation_workflows (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  trigger_type TEXT NOT NULL,
  action_type TEXT NOT NULL,
  conditions_json TEXT DEFAULT '{}',
  action_json TEXT DEFAULT '{}',
  status TEXT DEFAULT 'Active',
  runs_count INTEGER DEFAULT 0,
  last_run_at TEXT,
  created_by TEXT DEFAULT 'Travis Blevins',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS automation_runs (
  id TEXT PRIMARY KEY,
  workflow_id TEXT NOT NULL,
  status TEXT NOT NULL,
  trigger_record_type TEXT DEFAULT '',
  trigger_record_id TEXT DEFAULT '',
  result_summary TEXT DEFAULT '',
  error TEXT DEFAULT '',
  started_at TEXT NOT NULL,
  completed_at TEXT,
  FOREIGN KEY (workflow_id) REFERENCES automation_workflows(id)
);

CREATE TABLE IF NOT EXISTS integration_connections (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  display_name TEXT NOT NULL,
  status TEXT DEFAULT 'Not connected',
  configuration_json TEXT DEFAULT '{}',
  last_sync_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS import_jobs (
  id TEXT PRIMARY KEY,
  file_name TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  status TEXT DEFAULT 'Queued',
  rows_total INTEGER DEFAULT 0,
  rows_imported INTEGER DEFAULT 0,
  rows_failed INTEGER DEFAULT 0,
  error_report TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS assistant_queries (
  id TEXT PRIMARY KEY,
  user_id TEXT DEFAULT 'user_travis_blevins',
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  citations_json TEXT DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_workflows_status ON automation_workflows(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_runs_workflow ON automation_runs(workflow_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_integrations_provider ON integration_connections(provider);
CREATE INDEX IF NOT EXISTS idx_import_jobs_created ON import_jobs(created_at DESC);

INSERT OR IGNORE INTO automation_workflows (id,name,description,trigger_type,action_type,conditions_json,action_json,status,created_at,updated_at)
VALUES
  ('workflow_no_visit_45','No visit in 45 days','Creates a follow-up task when a facility has not been visited in 45 days.','schedule.daily','create_task','{"days_since_visit":45}','{"title":"Schedule facility follow-up","priority":"High"}','Active',datetime('now'),datetime('now')),
  ('workflow_recall_alert','Customer recall alert','Notifies the facility owner when a linked recall is detected.','recall.created','create_notification','{"facility_linked":true}','{"category":"recall","title":"New recall requires review"}','Active',datetime('now'),datetime('now')),
  ('workflow_overdue_task','Overdue task escalation','Creates an executive notification for overdue high-priority tasks.','task.overdue','create_notification','{"priority":"High"}','{"category":"task","title":"High-priority task overdue"}','Draft',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO integration_connections (id,provider,display_name,status,created_at,updated_at)
VALUES
  ('integration_gmail','gmail','Gmail','Not connected',datetime('now'),datetime('now')),
  ('integration_m365','microsoft365','Microsoft 365','Not connected',datetime('now'),datetime('now')),
  ('integration_quickbooks','quickbooks','QuickBooks','Planned',datetime('now'),datetime('now')),
  ('integration_docusign','docusign','DocuSign','Planned',datetime('now'),datetime('now'));
