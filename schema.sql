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
  employee_count INTEGER DEFAULT 0,
  sanitation_model TEXT DEFAULT 'Unknown',
  sanitation_provider TEXT DEFAULT '',
  sanitation_source TEXT DEFAULT '',
  sanitation_verified_at TEXT);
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

-- Build 17: Territory CRM, calendar, integrations, and data governance
CREATE TABLE IF NOT EXISTS territories (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  name TEXT NOT NULL,
  states_json TEXT NOT NULL DEFAULT '[]',
  owner_user_id TEXT,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS crm_opportunities (
  id TEXT PRIMARY KEY,
  facility_id TEXT,
  territory_id TEXT,
  owner_user_id TEXT,
  name TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'Lead',
  probability INTEGER NOT NULL DEFAULT 10,
  annual_value INTEGER NOT NULL DEFAULT 0,
  expected_start TEXT,
  current_provider TEXT DEFAULT '',
  competition TEXT DEFAULT '',
  multi_shift TEXT DEFAULT 'Unknown',
  source_signal_type TEXT DEFAULT '',
  source_record_id TEXT DEFAULT '',
  next_step TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (facility_id) REFERENCES facilities(id),
  FOREIGN KEY (territory_id) REFERENCES territories(id)
);

CREATE TABLE IF NOT EXISTS business_development_signals (
  id TEXT PRIMARY KEY,
  facility_id TEXT,
  territory_id TEXT,
  signal_type TEXT NOT NULL,
  source TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT DEFAULT '',
  city TEXT DEFAULT '',
  state TEXT DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'Medium',
  score INTEGER NOT NULL DEFAULT 50,
  source_url TEXT DEFAULT '',
  source_record_id TEXT DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'Needs verification',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (facility_id) REFERENCES facilities(id),
  FOREIGN KEY (territory_id) REFERENCES territories(id)
);

CREATE TABLE IF NOT EXISTS calendar_events (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  facility_id TEXT,
  opportunity_id TEXT,
  title TEXT NOT NULL,
  event_type TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  timezone TEXT NOT NULL DEFAULT 'America/New_York',
  location TEXT DEFAULT '',
  description TEXT DEFAULT '',
  owner_user_id TEXT,
  status TEXT NOT NULL DEFAULT 'Confirmed',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (facility_id) REFERENCES facilities(id),
  FOREIGN KEY (opportunity_id) REFERENCES crm_opportunities(id)
);

CREATE TABLE IF NOT EXISTS calendar_sync_states (
  id TEXT PRIMARY KEY,
  calendar_event_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  provider_calendar_id TEXT DEFAULT '',
  provider_event_id TEXT DEFAULT '',
  sync_direction TEXT NOT NULL DEFAULT 'santera_to_provider',
  sync_status TEXT NOT NULL DEFAULT 'Not connected',
  last_synced_at TEXT,
  error_message TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (calendar_event_id) REFERENCES calendar_events(id)
);

CREATE TABLE IF NOT EXISTS external_object_links (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_object_type TEXT NOT NULL,
  provider_object_id TEXT NOT NULL,
  santera_entity_type TEXT NOT NULL,
  santera_entity_id TEXT NOT NULL,
  source_url TEXT DEFAULT '',
  sync_status TEXT NOT NULL DEFAULT 'Linked',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(provider, provider_object_type, provider_object_id)
);

CREATE TABLE IF NOT EXISTS data_usage_policies (
  id TEXT PRIMARY KEY,
  policy_key TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  policy_text TEXT NOT NULL,
  applies_to TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_territories_org ON territories(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_crm_facility ON crm_opportunities(facility_id, stage);
CREATE INDEX IF NOT EXISTS idx_crm_territory ON crm_opportunities(territory_id, stage);
CREATE INDEX IF NOT EXISTS idx_bd_signals_state ON business_development_signals(state, priority, score);
CREATE INDEX IF NOT EXISTS idx_calendar_start ON calendar_events(starts_at, event_type);
CREATE INDEX IF NOT EXISTS idx_calendar_facility ON calendar_events(facility_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_calendar_sync_provider ON calendar_sync_states(provider, sync_status);
CREATE INDEX IF NOT EXISTS idx_external_links_entity ON external_object_links(santera_entity_type, santera_entity_id);

INSERT OR IGNORE INTO territories (id, organization_id, name, states_json, owner_user_id, status)
VALUES ('territory_all', 'startkleen', 'All Territories', '[]', 'user_travis_blevins', 'Active');

INSERT OR IGNORE INTO integration_connections (id, provider, display_name, status, configuration_json, created_at, updated_at)
VALUES
  ('integration_outlook_mail', 'outlook_mail', 'Outlook Mail', 'Not connected', '{"send_mode":"approval_required"}', datetime('now'), datetime('now')),
  ('integration_outlook_calendar', 'outlook_calendar', 'Outlook Calendar', 'Not connected', '{"sync_direction":"santera_to_provider"}', datetime('now'), datetime('now')),
  ('integration_teams', 'microsoft_teams', 'Microsoft Teams', 'Not connected', '{"meeting_creation":"planned","notifications":"planned"}', datetime('now'), datetime('now')),
  ('integration_sharepoint', 'sharepoint', 'SharePoint', 'Not connected', '{"document_links":"planned"}', datetime('now'), datetime('now')),
  ('integration_onedrive', 'onedrive', 'OneDrive', 'Not connected', '{"document_links":"planned"}', datetime('now'), datetime('now')),
  ('integration_excel', 'excel', 'Microsoft Excel', 'Import model ready', '{"validated_imports":true}', datetime('now'), datetime('now')),
  ('integration_apple_calendar', 'apple_calendar', 'Apple Calendar', 'Available now', '{"ics_export":true}', datetime('now'), datetime('now')),
  ('integration_pdf_engine', 'pdf_engine', 'PDF Engine', 'Foundation ready', '{"controlled_exports":true}', datetime('now'), datetime('now'));

INSERT OR IGNORE INTO data_usage_policies (id, policy_key, title, policy_text, applies_to)
VALUES
  ('policy_public_intelligence', 'public_intelligence_verification', 'Public intelligence verification', 'Public construction and expansion leads must be verified at the linked source before outreach or customer-facing use.', 'construction_projects,business_development_signals'),
  ('policy_recall_context', 'recall_context_only', 'Recall context only', 'FDA and USDA recall records may be used as official-source context, but Santera must not imply responsibility beyond what the source establishes.', 'recall_events'),
  ('policy_proprietary_strategy', 'proprietary_business_strategy', 'Proprietary business strategy', 'CRM pipeline, territory scoring, outreach templates, opportunity rankings, and prospect strategy are confidential and may not be copied, resold, redistributed, or reused without written permission.', 'crm_opportunities,territories,business_development_signals');

-- Build 18: Server-backed CRM and sanitation operating records
CREATE TABLE IF NOT EXISTS crm_contacts (
  id TEXT PRIMARY KEY,
  facility_id TEXT,
  name TEXT NOT NULL,
  title TEXT DEFAULT '',
  facility_name TEXT DEFAULT '',
  email TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending verification',
  confidence INTEGER NOT NULL DEFAULT 0,
  source TEXT DEFAULT 'Team entry',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS crm_outreach_templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  created_by TEXT DEFAULT 'Travis Blevins',
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS crm_email_drafts (
  id TEXT PRIMARY KEY,
  facility_id TEXT,
  opportunity_id TEXT,
  template_id TEXT,
  facility_name TEXT NOT NULL,
  contact_name TEXT DEFAULT '',
  email TEXT DEFAULT '',
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Draft',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL,
  FOREIGN KEY (opportunity_id) REFERENCES crm_opportunities(id) ON DELETE SET NULL,
  FOREIGN KEY (template_id) REFERENCES crm_outreach_templates(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS crm_activities (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT,
  facility_id TEXT,
  activity_type TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT DEFAULT '',
  actor_name TEXT DEFAULT 'Travis Blevins',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (opportunity_id) REFERENCES crm_opportunities(id) ON DELETE SET NULL,
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS sanitation_records (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  facility_id TEXT,
  module TEXT NOT NULL,
  record_type TEXT DEFAULT '',
  title TEXT NOT NULL,
  status TEXT DEFAULT 'Pending',
  severity TEXT DEFAULT '',
  owner TEXT DEFAULT '',
  due_at TEXT,
  record_date TEXT,
  record_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_crm_contacts_facility ON crm_contacts(facility_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_drafts_status ON crm_email_drafts(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_activities_opportunity ON crm_activities(opportunity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sanitation_module_status ON sanitation_records(module, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_sanitation_facility ON sanitation_records(facility_id, module, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_sanitation_due ON sanitation_records(due_at, status);

INSERT OR IGNORE INTO crm_outreach_templates (id, name, subject, body, created_by, status)
VALUES
  ('plant-visit', 'Plant visit introduction', 'Introduction and facility visit request', 'Hi {{first_name}},

My name is {{sender_name}}, and I am the Regional Manager for StartKleen. I would appreciate the opportunity to introduce our third-generation food safety and sanitation company and learn more about {{facility_name}}.

We support food manufacturing facilities with multi-shift sanitation coverage, transition planning, chemical solutions, and transparent operational reviews. Even if you are satisfied with your current provider, I would value the opportunity to connect and tour the facility.

Thank you,
{{sender_name}}', 'Travis Blevins', 'Active'),
  ('fsqa', 'FSQA introduction', 'Food safety and sanitation introduction', 'Hi {{first_name}},

I wanted to introduce myself and StartKleen. We provide third-party sanitation services for food manufacturing facilities, with a strong focus on food safety, documentation, accountability, and dependable multi-shift coverage.

I would welcome a brief conversation about {{facility_name}} and any sanitation or operational priorities your team is working through.

Best,
{{sender_name}}', 'Travis Blevins', 'Active');

-- Build 19: Signal-to-Action Command Center
CREATE TABLE IF NOT EXISTS action_signals (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  source_type TEXT NOT NULL,
  signal_type TEXT NOT NULL,
  source_record_id TEXT NOT NULL,
  facility_id TEXT,
  title TEXT NOT NULL,
  summary TEXT DEFAULT '',
  source_name TEXT DEFAULT '',
  source_url TEXT DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'Medium',
  score INTEGER NOT NULL DEFAULT 50,
  status TEXT NOT NULL DEFAULT 'Open',
  detected_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL,
  UNIQUE(source_type, source_record_id)
);

CREATE TABLE IF NOT EXISTS action_recommendations (
  id TEXT PRIMARY KEY,
  signal_id TEXT NOT NULL,
  action_type TEXT NOT NULL,
  recommendation TEXT NOT NULL,
  rationale TEXT DEFAULT '',
  confidence INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Proposed',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (signal_id) REFERENCES action_signals(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS action_assignments (
  id TEXT PRIMARY KEY,
  signal_id TEXT NOT NULL,
  recommendation_id TEXT,
  assigned_to TEXT NOT NULL,
  action_type TEXT NOT NULL,
  linked_entity_type TEXT DEFAULT '',
  linked_entity_id TEXT DEFAULT '',
  due_at TEXT,
  status TEXT NOT NULL DEFAULT 'Assigned',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (signal_id) REFERENCES action_signals(id) ON DELETE CASCADE,
  FOREIGN KEY (recommendation_id) REFERENCES action_recommendations(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS action_outcomes (
  id TEXT PRIMARY KEY,
  signal_id TEXT NOT NULL,
  assignment_id TEXT,
  outcome_type TEXT NOT NULL,
  detail TEXT DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'Not required',
  verified_by TEXT DEFAULT '',
  verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (signal_id) REFERENCES action_signals(id) ON DELETE CASCADE,
  FOREIGN KEY (assignment_id) REFERENCES action_assignments(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_action_signals_rank ON action_signals(status, score DESC, detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_action_signals_source ON action_signals(source_type, source_record_id);
CREATE INDEX IF NOT EXISTS idx_action_signals_facility ON action_signals(facility_id, status, score DESC);
CREATE INDEX IF NOT EXISTS idx_action_recommendations_signal ON action_recommendations(signal_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_action_assignments_owner ON action_assignments(assigned_to, status, due_at);
CREATE INDEX IF NOT EXISTS idx_action_assignments_signal ON action_assignments(signal_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_action_outcomes_signal ON action_outcomes(signal_id, created_at DESC);

-- Build 20: Gold workplace, Santera AI, delegated Planner, and organization structure
CREATE TABLE IF NOT EXISTS ai_workspaces (id TEXT PRIMARY KEY,organization_id TEXT NOT NULL DEFAULT 'startkleen',name TEXT NOT NULL,purpose TEXT DEFAULT '',status TEXT NOT NULL DEFAULT 'Active',created_by TEXT DEFAULT 'Travis Blevins',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS ai_workspace_members (id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL,user_id TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'Member',joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(workspace_id,user_id),FOREIGN KEY(workspace_id) REFERENCES ai_workspaces(id) ON DELETE CASCADE,FOREIGN KEY(user_id) REFERENCES organization_users(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS ai_workspace_messages (id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL,author_user_id TEXT,author_name TEXT NOT NULL,message_type TEXT NOT NULL DEFAULT 'user',body TEXT NOT NULL,source_context TEXT DEFAULT '',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(workspace_id) REFERENCES ai_workspaces(id) ON DELETE CASCADE,FOREIGN KEY(author_user_id) REFERENCES organization_users(id) ON DELETE SET NULL);
CREATE TABLE IF NOT EXISTS work_plans (id TEXT PRIMARY KEY,organization_id TEXT NOT NULL DEFAULT 'startkleen',name TEXT NOT NULL,description TEXT DEFAULT '',owner_user_id TEXT,status TEXT NOT NULL DEFAULT 'Active',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(owner_user_id) REFERENCES organization_users(id) ON DELETE SET NULL);
CREATE TABLE IF NOT EXISTS work_items (id TEXT PRIMARY KEY,organization_id TEXT NOT NULL DEFAULT 'startkleen',plan_id TEXT,facility_id TEXT,title TEXT NOT NULL,description TEXT DEFAULT '',priority TEXT NOT NULL DEFAULT 'Medium',status TEXT NOT NULL DEFAULT 'To Do',assigned_to_user_id TEXT,delegated_by_user_id TEXT,delegated_by_name TEXT DEFAULT 'Travis Blevins',starts_at TEXT,due_at TEXT,reminder_at TEXT,calendar_event_id TEXT,provider_sync_status TEXT NOT NULL DEFAULT 'Santera only',completed_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(plan_id) REFERENCES work_plans(id) ON DELETE SET NULL,FOREIGN KEY(facility_id) REFERENCES facilities(id) ON DELETE SET NULL,FOREIGN KEY(assigned_to_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,FOREIGN KEY(delegated_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,FOREIGN KEY(calendar_event_id) REFERENCES calendar_events(id) ON DELETE SET NULL);
CREATE TABLE IF NOT EXISTS organization_chart_documents (id TEXT PRIMARY KEY,organization_id TEXT NOT NULL DEFAULT 'startkleen',file_name TEXT NOT NULL,mime_type TEXT DEFAULT '',file_size INTEGER NOT NULL DEFAULT 0,storage_provider TEXT NOT NULL DEFAULT 'Browser preview',external_url TEXT DEFAULT '',status TEXT NOT NULL DEFAULT 'Staged',uploaded_by TEXT DEFAULT 'Travis Blevins',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS organization_chart_nodes (id TEXT PRIMARY KEY,organization_id TEXT NOT NULL DEFAULT 'startkleen',user_id TEXT,display_name TEXT NOT NULL,title TEXT DEFAULT '',department TEXT DEFAULT '',manager_node_id TEXT,sort_order INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(user_id) REFERENCES organization_users(id) ON DELETE SET NULL,FOREIGN KEY(manager_node_id) REFERENCES organization_chart_nodes(id) ON DELETE SET NULL);
CREATE INDEX IF NOT EXISTS idx_ai_members_workspace ON ai_workspace_members(workspace_id, joined_at);
CREATE INDEX IF NOT EXISTS idx_ai_messages_workspace ON ai_workspace_messages(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_work_items_assignee ON work_items(assigned_to_user_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_work_items_plan ON work_items(plan_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_work_items_reminder ON work_items(status, reminder_at);
CREATE INDEX IF NOT EXISTS idx_org_chart_nodes_manager ON organization_chart_nodes(manager_node_id, sort_order);
INSERT OR IGNORE INTO ai_workspaces (id,organization_id,name,purpose,created_by) VALUES ('ai_workspace_startkleen','startkleen','StartKleen Work Intelligence','Shared AI workspace for company research, sanitation operations, planning, and verified decision support.','Travis Blevins');
INSERT OR IGNORE INTO work_plans (id,organization_id,name,description,status) VALUES ('plan_company_priorities','startkleen','Company Priorities','Shared delegated work across sales, sanitation, operations, and leadership.','Active');
