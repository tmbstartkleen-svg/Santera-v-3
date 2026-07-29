PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS workflow_definitions (
  id TEXT PRIMARY KEY,
  organization_id TEXT,
  workflow_key TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  entity_type TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active',
  trigger_type TEXT NOT NULL DEFAULT 'manual',
  trigger_config_json TEXT,
  created_by_user_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(organization_id, workflow_key, version),
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS workflow_steps (
  id TEXT PRIMARY KEY,
  workflow_definition_id TEXT NOT NULL,
  step_key TEXT NOT NULL,
  name TEXT NOT NULL,
  step_type TEXT NOT NULL DEFAULT 'task',
  sequence_number INTEGER NOT NULL,
  required_role_key TEXT,
  due_offset_minutes INTEGER,
  completion_rule_json TEXT,
  escalation_rule_json TEXT,
  next_step_key TEXT,
  failure_step_key TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(workflow_definition_id, step_key),
  FOREIGN KEY (workflow_definition_id) REFERENCES workflow_definitions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS workflow_instances (
  id TEXT PRIMARY KEY,
  workflow_definition_id TEXT NOT NULL,
  organization_id TEXT,
  facility_id TEXT,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  priority TEXT NOT NULL DEFAULT 'Medium',
  current_step_key TEXT,
  started_by_user_id TEXT,
  owner_user_id TEXT,
  started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  due_at TEXT,
  completed_at TEXT,
  cancelled_at TEXT,
  context_json TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (workflow_definition_id) REFERENCES workflow_definitions(id) ON DELETE RESTRICT,
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL,
  FOREIGN KEY (started_by_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL,
  FOREIGN KEY (owner_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_workflow_instances_facility_status ON workflow_instances(facility_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_workflow_instances_entity ON workflow_instances(entity_type, entity_id);

CREATE TABLE IF NOT EXISTS workflow_step_instances (
  id TEXT PRIMARY KEY,
  workflow_instance_id TEXT NOT NULL,
  workflow_step_id TEXT NOT NULL,
  step_key TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  assigned_user_id TEXT,
  assigned_role_key TEXT,
  due_at TEXT,
  started_at TEXT,
  completed_at TEXT,
  completed_by_user_id TEXT,
  outcome TEXT,
  notes TEXT,
  evidence_json TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(workflow_instance_id, step_key),
  FOREIGN KEY (workflow_instance_id) REFERENCES workflow_instances(id) ON DELETE CASCADE,
  FOREIGN KEY (workflow_step_id) REFERENCES workflow_steps(id) ON DELETE RESTRICT,
  FOREIGN KEY (assigned_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL,
  FOREIGN KEY (completed_by_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_step_instances_assignee ON workflow_step_instances(assigned_user_id, status, due_at);

CREATE TABLE IF NOT EXISTS workflow_transitions (
  id TEXT PRIMARY KEY,
  workflow_instance_id TEXT NOT NULL,
  from_step_key TEXT,
  to_step_key TEXT,
  transition_type TEXT NOT NULL,
  reason TEXT,
  actor_user_id TEXT,
  metadata_json TEXT,
  occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (workflow_instance_id) REFERENCES workflow_instances(id) ON DELETE CASCADE,
  FOREIGN KEY (actor_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_workflow_transitions_instance ON workflow_transitions(workflow_instance_id, occurred_at);

CREATE TABLE IF NOT EXISTS workflow_rules (
  id TEXT PRIMARY KEY,
  organization_id TEXT,
  facility_id TEXT,
  rule_key TEXT NOT NULL,
  name TEXT NOT NULL,
  event_type TEXT NOT NULL,
  condition_json TEXT NOT NULL,
  action_json TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  cooldown_minutes INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  last_triggered_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(organization_id, facility_id, rule_key),
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS workflow_event_queue (
  id TEXT PRIMARY KEY,
  organization_id TEXT,
  facility_id TEXT,
  event_type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  payload_json TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  available_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at TEXT,
  error_message TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_event_queue_pending ON workflow_event_queue(status, available_at);

CREATE TABLE IF NOT EXISTS escalation_events (
  id TEXT PRIMARY KEY,
  organization_id TEXT,
  facility_id TEXT,
  workflow_instance_id TEXT,
  step_instance_id TEXT,
  escalation_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'warning',
  title TEXT NOT NULL,
  body TEXT,
  assigned_user_id TEXT,
  assigned_role_key TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  triggered_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  acknowledged_at TEXT,
  resolved_at TEXT,
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL,
  FOREIGN KEY (workflow_instance_id) REFERENCES workflow_instances(id) ON DELETE CASCADE,
  FOREIGN KEY (step_instance_id) REFERENCES workflow_step_instances(id) ON DELETE CASCADE,
  FOREIGN KEY (assigned_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_escalations_facility_status ON escalation_events(facility_id, status, severity);

CREATE TABLE IF NOT EXISTS notification_deliveries (
  id TEXT PRIMARY KEY,
  notification_id TEXT NOT NULL,
  channel TEXT NOT NULL,
  destination TEXT,
  provider TEXT,
  provider_message_id TEXT,
  status TEXT NOT NULL DEFAULT 'queued',
  attempted_at TEXT,
  delivered_at TEXT,
  failure_reason TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_notification_deliveries_status ON notification_deliveries(status, created_at);

INSERT OR IGNORE INTO workflow_definitions (
  id, organization_id, workflow_key, name, description, entity_type, version, status, trigger_type
) VALUES
  ('wf-preop-v1', NULL, 'preop_release', 'Pre-Operational Release', 'Inspection, re-clean, verification, and production release.', 'preop_inspection', 1, 'active', 'manual'),
  ('wf-capa-v1', NULL, 'nr_capa', 'NR and CAPA', 'Investigation through effectiveness verification and closure.', 'nonconformance', 1, 'active', 'event'),
  ('wf-atp-failure-v1', NULL, 'atp_failure', 'ATP Failure Response', 'Immediate hold, re-clean, retest, and release decision.', 'verification_result', 1, 'active', 'event'),
  ('wf-mss-overdue-v1', NULL, 'mss_overdue', 'Overdue Master Sanitation', 'Escalation and recovery workflow for overdue MSS work.', 'master_sanitation_task', 1, 'active', 'schedule');

INSERT OR IGNORE INTO workflow_steps (id, workflow_definition_id, step_key, name, step_type, sequence_number, required_role_key, due_offset_minutes, next_step_key) VALUES
  ('wfs-preop-inspect', 'wf-preop-v1', 'inspect', 'Complete pre-op inspection', 'inspection', 1, 'fsqa', 30, 'correct'),
  ('wfs-preop-correct', 'wf-preop-v1', 'correct', 'Correct identified findings', 'task', 2, 'sanitation_supervisor', 45, 'verify'),
  ('wfs-preop-verify', 'wf-preop-v1', 'verify', 'Verify corrections', 'verification', 3, 'fsqa', 30, 'release'),
  ('wfs-preop-release', 'wf-preop-v1', 'release', 'Authorize production release', 'approval', 4, 'fsqa_manager', 15, NULL),
  ('wfs-capa-investigate', 'wf-capa-v1', 'investigate', 'Investigate nonconformance', 'investigation', 1, 'site_manager', 1440, 'root_cause'),
  ('wfs-capa-root', 'wf-capa-v1', 'root_cause', 'Document root cause', 'analysis', 2, 'site_manager', 2880, 'corrective_action'),
  ('wfs-capa-action', 'wf-capa-v1', 'corrective_action', 'Implement corrective action', 'task', 3, 'site_manager', 10080, 'effectiveness'),
  ('wfs-capa-effective', 'wf-capa-v1', 'effectiveness', 'Verify effectiveness', 'verification', 4, 'fsqa', 20160, 'close'),
  ('wfs-capa-close', 'wf-capa-v1', 'close', 'Approve closure', 'approval', 5, 'regional_manager', 1440, NULL),
  ('wfs-atp-hold', 'wf-atp-failure-v1', 'hold', 'Place affected area on hold', 'control', 1, 'fsqa', 5, 'reclean'),
  ('wfs-atp-reclean', 'wf-atp-failure-v1', 'reclean', 'Re-clean affected equipment', 'task', 2, 'sanitation_supervisor', 30, 'retest'),
  ('wfs-atp-retest', 'wf-atp-failure-v1', 'retest', 'Perform ATP retest', 'verification', 3, 'fsqa', 20, 'release'),
  ('wfs-atp-release', 'wf-atp-failure-v1', 'release', 'Approve release or repeat corrective action', 'decision', 4, 'fsqa_manager', 10, NULL),
  ('wfs-mss-review', 'wf-mss-overdue-v1', 'review', 'Review overdue MSS task', 'review', 1, 'sanitation_supervisor', 60, 'recover'),
  ('wfs-mss-recover', 'wf-mss-overdue-v1', 'recover', 'Complete recovery clean', 'task', 2, 'sanitation_supervisor', 480, 'verify'),
  ('wfs-mss-verify', 'wf-mss-overdue-v1', 'verify', 'Verify recovered task', 'verification', 3, 'fsqa', 120, NULL);

INSERT OR IGNORE INTO workflow_rules (
  id, organization_id, facility_id, rule_key, name, event_type, condition_json, action_json, severity, cooldown_minutes, status
) VALUES
  ('rule-atp-fail', NULL, NULL, 'atp_failure_auto_start', 'Start ATP failure response', 'verification.recorded', '{"verification_type":"ATP","outcome":"Fail"}', '{"start_workflow":"atp_failure","notify_roles":["fsqa","sanitation_supervisor"]}', 'critical', 0, 'active'),
  ('rule-mss-overdue', NULL, NULL, 'mss_overdue_escalation', 'Escalate overdue MSS', 'schedule.hourly', '{"entity":"master_sanitation_task","status":"active","past_due":true}', '{"start_workflow":"mss_overdue","notify_roles":["site_manager","regional_manager"]}', 'high', 720, 'active'),
  ('rule-doc-review', NULL, NULL, 'document_review_due', 'Controlled document review due', 'schedule.daily', '{"entity":"controlled_document","review_due_days":30}', '{"create_notification":true,"notify_owner":true}', 'warning', 1440, 'active'),
  ('rule-training-expiry', NULL, NULL, 'training_expiration', 'Training expiration approaching', 'schedule.daily', '{"entity":"training_assignment","expires_within_days":14}', '{"create_notification":true,"notify_roles":["site_manager"]}', 'warning', 1440, 'active');
