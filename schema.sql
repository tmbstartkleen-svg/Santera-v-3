PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS facilities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  parent TEXT DEFAULT '',
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  website TEXT DEFAULT '',
  lat REAL,
  lng REAL,
  priority TEXT DEFAULT 'Medium',
  status TEXT DEFAULT 'Prospect',
  category TEXT DEFAULT '',
  products TEXT DEFAULT '',
  employees INTEGER,
  establishment_number TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  source_url TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  employee_count INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS contacts (
  id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  linkedin TEXT DEFAULT '',
  source TEXT DEFAULT 'Team entry',
  verified_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (facility_id) REFERENCES facilities(id)
);
CREATE TABLE IF NOT EXISTS facility_notes (
  id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (facility_id) REFERENCES facilities(id)
);
CREATE INDEX IF NOT EXISTS idx_facilities_updated ON facilities(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_contacts_facility ON contacts(facility_id);
CREATE INDEX IF NOT EXISTS idx_notes_facility ON facility_notes(facility_id);

CREATE TABLE IF NOT EXISTS recall_events (
  id TEXT PRIMARY KEY,
  facility_id TEXT,
  source TEXT NOT NULL,
  recall_number TEXT DEFAULT '',
  event_id TEXT DEFAULT '',
  firm_name TEXT NOT NULL,
  city TEXT DEFAULT '',
  state TEXT DEFAULT '',
  report_date TEXT DEFAULT '',
  classification TEXT DEFAULT '',
  product TEXT DEFAULT '',
  reason TEXT DEFAULT '',
  source_url TEXT DEFAULT '',
  priority TEXT DEFAULT 'Medium',
  score INTEGER DEFAULT 50,
  raw_json TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (facility_id) REFERENCES facilities(id)
);

CREATE TABLE IF NOT EXISTS construction_projects (
  id TEXT PRIMARY KEY,
  facility_id TEXT,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  project_date TEXT DEFAULT '',
  stage TEXT DEFAULT 'Project Intelligence',
  source_name TEXT DEFAULT '',
  source_url TEXT DEFAULT '',
  priority TEXT DEFAULT 'Medium',
  score INTEGER DEFAULT 50,
  raw_json TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (facility_id) REFERENCES facilities(id)
);

CREATE TABLE IF NOT EXISTS sync_runs (
  id TEXT PRIMARY KEY,
  started_at TEXT NOT NULL,
  completed_at TEXT,
  status TEXT NOT NULL,
  fda_records INTEGER DEFAULT 0,
  usda_records INTEGER DEFAULT 0,
  construction_records INTEGER DEFAULT 0,
  facilities_upserted INTEGER DEFAULT 0,
  error TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_recalls_facility ON recall_events(facility_id);
CREATE INDEX IF NOT EXISTS idx_recalls_date ON recall_events(report_date DESC);
CREATE INDEX IF NOT EXISTS idx_projects_date ON construction_projects(project_date DESC);
CREATE INDEX IF NOT EXISTS idx_sync_completed ON sync_runs(completed_at DESC);


-- Executive Facility Workspace
CREATE TABLE IF NOT EXISTS facility_visits (
  id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL,
  visit_type TEXT DEFAULT 'Site visit',
  status TEXT DEFAULT 'Completed',
  started_at TEXT NOT NULL,
  ended_at TEXT,
  duration_minutes INTEGER,
  summary TEXT DEFAULT '',
  outcome TEXT DEFAULT '',
  next_step TEXT DEFAULT '',
  created_by TEXT DEFAULT 'Travis Blevins',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (facility_id) REFERENCES facilities(id)
);

CREATE TABLE IF NOT EXISTS facility_tasks (
  id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  priority TEXT DEFAULT 'Medium',
  status TEXT DEFAULT 'Open',
  due_at TEXT,
  completed_at TEXT,
  assigned_to TEXT DEFAULT 'Travis Blevins',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (facility_id) REFERENCES facilities(id)
);

CREATE TABLE IF NOT EXISTS facility_timeline (
  id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT DEFAULT '',
  source_id TEXT DEFAULT '',
  event_at TEXT NOT NULL,
  created_by TEXT DEFAULT 'System',
  created_at TEXT NOT NULL,
  FOREIGN KEY (facility_id) REFERENCES facilities(id)
);

CREATE INDEX IF NOT EXISTS idx_visits_facility ON facility_visits(facility_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_tasks_facility ON facility_tasks(facility_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_tasks_due ON facility_tasks(status, due_at);
CREATE INDEX IF NOT EXISTS idx_timeline_facility ON facility_timeline(facility_id, event_at DESC);

-- Build 14: Enterprise Collaboration & Administration
CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  status TEXT DEFAULT 'Active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS organization_users (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  title TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'Sales Representative',
  territory TEXT DEFAULT '',
  department TEXT DEFAULT '',
  manager_id TEXT DEFAULT '',
  status TEXT DEFAULT 'Active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS facility_assignments (
  id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  assignment_type TEXT NOT NULL DEFAULT 'Facility owner',
  created_by TEXT DEFAULT 'Travis Blevins',
  created_at TEXT NOT NULL,
  ended_at TEXT,
  FOREIGN KEY (facility_id) REFERENCES facilities(id),
  FOREIGN KEY (user_id) REFERENCES organization_users(id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT DEFAULT '',
  category TEXT DEFAULT 'general',
  title TEXT NOT NULL,
  body TEXT DEFAULT '',
  entity_type TEXT DEFAULT '',
  entity_id TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  read_at TEXT
);

CREATE TABLE IF NOT EXISTS organization_activity (
  id TEXT PRIMARY KEY,
  actor_id TEXT DEFAULT '',
  actor_name TEXT DEFAULT 'System',
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT DEFAULT '',
  entity_type TEXT DEFAULT '',
  entity_id TEXT DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor_id TEXT DEFAULT '',
  actor_name TEXT DEFAULT 'System',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT DEFAULT '',
  summary TEXT DEFAULT '',
  before_json TEXT DEFAULT '',
  after_json TEXT DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_org ON organization_users(organization_id, status, name);
CREATE INDEX IF NOT EXISTS idx_assignments_facility ON facility_assignments(facility_id, ended_at);
CREATE INDEX IF NOT EXISTS idx_assignments_user ON facility_assignments(user_id, ended_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read_at, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_created ON organization_activity(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at DESC);

INSERT OR IGNORE INTO organizations (id, name, slug, status, created_at, updated_at)
VALUES ('startkleen', 'Startkleen', 'startkleen', 'Active', datetime('now'), datetime('now'));

INSERT OR IGNORE INTO organization_users (id, organization_id, name, email, title, role, territory, department, manager_id, status, created_at, updated_at)
VALUES ('user_travis_blevins', 'startkleen', 'Travis Blevins', 'travis@startkleen.local', 'Owner', 'Owner', 'All territories', 'Executive', '', 'Active', datetime('now'), datetime('now'));

INSERT OR IGNORE INTO notifications (id, user_id, category, title, body, entity_type, entity_id, created_at, read_at)
VALUES ('notification_build14', 'user_travis_blevins', 'general', 'Enterprise workspace is ready', 'Review users, role records, assignments, and the production authentication guardrail.', 'system', 'build14', datetime('now'), NULL);

INSERT OR IGNORE INTO organization_activity (id, actor_id, actor_name, event_type, title, detail, entity_type, entity_id, created_at)
VALUES ('activity_build14', 'user_travis_blevins', 'Travis Blevins', 'workspace_enabled', 'Enterprise collaboration workspace enabled', 'Build 14 added users, notifications, assignments, activity, and audit records.', 'system', 'build14', datetime('now'));

INSERT OR IGNORE INTO audit_log (id, actor_id, actor_name, action, entity_type, entity_id, summary, created_at)
VALUES ('audit_build14', 'user_travis_blevins', 'Travis Blevins', 'enable', 'system', 'build14', 'Enabled Build 14 enterprise collaboration data model', datetime('now'));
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

INSERT OR IGNORE INTO integration_connections (id,provider,display_name,status,created_at,updated_at) VALUES
('integration_gmail','gmail','Gmail','Not connected',datetime('now'),datetime('now')),
('integration_m365','microsoft365','Microsoft 365','Not connected',datetime('now'),datetime('now')),
('integration_quickbooks','quickbooks','QuickBooks','Planned',datetime('now'),datetime('now')),
('integration_docusign','docusign','DocuSign','Planned',datetime('now'),datetime('now'));
