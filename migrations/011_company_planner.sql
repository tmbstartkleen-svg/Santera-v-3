-- Build 30: Company planner, recurring work, comments, dependencies, and workload
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS work_plan_metadata (
  plan_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  department TEXT DEFAULT '',
  plan_type TEXT NOT NULL DEFAULT 'Shared plan',
  visibility TEXT NOT NULL DEFAULT 'Company',
  color TEXT DEFAULT 'Gold',
  starts_at TEXT,
  target_at TEXT,
  completion_percent INTEGER NOT NULL DEFAULT 0,
  created_by_user_id TEXT,
  updated_by_user_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (plan_id) REFERENCES work_plans(id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (created_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (updated_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS work_item_details (
  work_item_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  recurrence_rule TEXT DEFAULT '',
  recurrence_parent_id TEXT,
  estimated_minutes INTEGER NOT NULL DEFAULT 0,
  actual_minutes INTEGER NOT NULL DEFAULT 0,
  progress_percent INTEGER NOT NULL DEFAULT 0,
  tags TEXT DEFAULT '',
  checklist_json TEXT NOT NULL DEFAULT '[]',
  dependency_item_id TEXT,
  blocked_reason TEXT DEFAULT '',
  source_type TEXT DEFAULT 'Manual',
  source_id TEXT DEFAULT '',
  completed_by_user_id TEXT,
  updated_by_user_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (work_item_id) REFERENCES work_items(id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (recurrence_parent_id) REFERENCES work_items(id) ON DELETE SET NULL,
  FOREIGN KEY (dependency_item_id) REFERENCES work_items(id) ON DELETE SET NULL,
  FOREIGN KEY (completed_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (updated_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS work_item_comments (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  work_item_id TEXT NOT NULL,
  author_user_id TEXT,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (work_item_id) REFERENCES work_items(id) ON DELETE CASCADE,
  FOREIGN KEY (author_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS planner_activity (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  work_item_id TEXT,
  plan_id TEXT,
  actor_user_id TEXT,
  actor_name TEXT NOT NULL,
  event_type TEXT NOT NULL,
  detail TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (work_item_id) REFERENCES work_items(id) ON DELETE CASCADE,
  FOREIGN KEY (plan_id) REFERENCES work_plans(id) ON DELETE CASCADE,
  FOREIGN KEY (actor_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_work_plan_metadata_org ON work_plan_metadata(organization_id, department, target_at);
CREATE INDEX IF NOT EXISTS idx_work_item_details_recurrence ON work_item_details(recurrence_rule, recurrence_parent_id);
CREATE INDEX IF NOT EXISTS idx_work_item_comments_item ON work_item_comments(work_item_id, created_at);
CREATE INDEX IF NOT EXISTS idx_planner_activity_created ON planner_activity(organization_id, created_at DESC);

INSERT OR IGNORE INTO work_plan_metadata (plan_id,organization_id,department,plan_type,visibility,color,created_at,updated_at)
VALUES ('plan_company_priorities','startkleen','Company','Company priorities','Company','Gold',datetime('now'),datetime('now'));
