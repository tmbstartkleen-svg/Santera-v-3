-- Build 20: Gold workplace, Santera AI, Planner, org chart, and sanitation-provider intelligence
PRAGMA foreign_keys = ON;

ALTER TABLE facilities ADD COLUMN sanitation_model TEXT DEFAULT 'Unknown';
ALTER TABLE facilities ADD COLUMN sanitation_provider TEXT DEFAULT '';
ALTER TABLE facilities ADD COLUMN sanitation_source TEXT DEFAULT '';
ALTER TABLE facilities ADD COLUMN sanitation_verified_at TEXT;

CREATE TABLE IF NOT EXISTS ai_workspaces (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  name TEXT NOT NULL,
  purpose TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Active',
  created_by TEXT DEFAULT 'Travis Blevins',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ai_workspace_members (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'Member',
  joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(workspace_id, user_id),
  FOREIGN KEY (workspace_id) REFERENCES ai_workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES organization_users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ai_workspace_messages (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  author_user_id TEXT,
  author_name TEXT NOT NULL,
  message_type TEXT NOT NULL DEFAULT 'user',
  body TEXT NOT NULL,
  source_context TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (workspace_id) REFERENCES ai_workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (author_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS work_plans (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  owner_user_id TEXT,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS work_items (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  plan_id TEXT,
  facility_id TEXT,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'Medium',
  status TEXT NOT NULL DEFAULT 'To Do',
  assigned_to_user_id TEXT,
  delegated_by_user_id TEXT,
  delegated_by_name TEXT DEFAULT 'Travis Blevins',
  starts_at TEXT,
  due_at TEXT,
  reminder_at TEXT,
  calendar_event_id TEXT,
  provider_sync_status TEXT NOT NULL DEFAULT 'Santera only',
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (plan_id) REFERENCES work_plans(id) ON DELETE SET NULL,
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL,
  FOREIGN KEY (assigned_to_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (delegated_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (calendar_event_id) REFERENCES calendar_events(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS organization_chart_documents (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  file_name TEXT NOT NULL,
  mime_type TEXT DEFAULT '',
  file_size INTEGER NOT NULL DEFAULT 0,
  storage_provider TEXT NOT NULL DEFAULT 'Browser preview',
  external_url TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Staged',
  uploaded_by TEXT DEFAULT 'Travis Blevins',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS organization_chart_nodes (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  user_id TEXT,
  display_name TEXT NOT NULL,
  title TEXT DEFAULT '',
  department TEXT DEFAULT '',
  manager_node_id TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (manager_node_id) REFERENCES organization_chart_nodes(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ai_members_workspace ON ai_workspace_members(workspace_id, joined_at);
CREATE INDEX IF NOT EXISTS idx_ai_messages_workspace ON ai_workspace_messages(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_work_items_assignee ON work_items(assigned_to_user_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_work_items_plan ON work_items(plan_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_work_items_reminder ON work_items(status, reminder_at);
CREATE INDEX IF NOT EXISTS idx_org_chart_nodes_manager ON organization_chart_nodes(manager_node_id, sort_order);

INSERT OR IGNORE INTO ai_workspaces (id, organization_id, name, purpose, created_by)
VALUES ('ai_workspace_startkleen', 'startkleen', 'StartKleen Work Intelligence', 'Shared AI workspace for company research, sanitation operations, planning, and verified decision support.', 'Travis Blevins');

INSERT OR IGNORE INTO work_plans (id, organization_id, name, description, status)
VALUES ('plan_company_priorities', 'startkleen', 'Company Priorities', 'Shared delegated work across sales, sanitation, operations, and leadership.', 'Active');
