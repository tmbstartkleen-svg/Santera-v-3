-- Build 32: Permission-aware Santera AI grounding and governance
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS ai_workspace_governance (
  workspace_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  visibility TEXT NOT NULL DEFAULT 'Members',
  facility_scope TEXT NOT NULL DEFAULT 'Member access',
  allowed_modules TEXT NOT NULL DEFAULT 'facilities,fsqa,documents,planner,recalls,crm,sanitation',
  external_model_allowed INTEGER NOT NULL DEFAULT 0,
  action_approval_required INTEGER NOT NULL DEFAULT 1,
  retention_days INTEGER NOT NULL DEFAULT 365,
  updated_by_user_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES ai_workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (updated_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS ai_conversations (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  workspace_id TEXT NOT NULL,
  title TEXT NOT NULL,
  created_by_user_id TEXT,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (workspace_id) REFERENCES ai_workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS ai_grounded_queries (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  workspace_id TEXT NOT NULL,
  conversation_id TEXT,
  user_id TEXT,
  question TEXT NOT NULL,
  response_text TEXT NOT NULL,
  response_mode TEXT NOT NULL DEFAULT 'Santera retrieval',
  confidence TEXT NOT NULL DEFAULT 'Evidence limited',
  modules_searched TEXT DEFAULT '',
  citations_json TEXT NOT NULL DEFAULT '[]',
  facility_scope_json TEXT NOT NULL DEFAULT '[]',
  safety_label TEXT NOT NULL DEFAULT 'Internal company data',
  created_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (workspace_id) REFERENCES ai_workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (conversation_id) REFERENCES ai_conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS ai_saved_prompts (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  workspace_id TEXT NOT NULL,
  title TEXT NOT NULL,
  prompt_text TEXT NOT NULL,
  category TEXT DEFAULT 'Company intelligence',
  created_by_user_id TEXT,
  shared INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (workspace_id) REFERENCES ai_workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS ai_action_drafts (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  workspace_id TEXT NOT NULL,
  query_id TEXT,
  action_type TEXT NOT NULL,
  title TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'Draft',
  created_by_user_id TEXT,
  approved_by_user_id TEXT,
  approved_at TEXT,
  executed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (workspace_id) REFERENCES ai_workspaces(id) ON DELETE CASCADE,
  FOREIGN KEY (query_id) REFERENCES ai_grounded_queries(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (approved_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS ai_response_feedback (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  query_id TEXT NOT NULL,
  user_id TEXT,
  rating TEXT NOT NULL,
  comment TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (query_id) REFERENCES ai_grounded_queries(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  UNIQUE (query_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_workspace ON ai_conversations(workspace_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_queries_workspace ON ai_grounded_queries(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_prompts_workspace ON ai_saved_prompts(workspace_id, category, title);
CREATE INDEX IF NOT EXISTS idx_ai_actions_workspace ON ai_action_drafts(workspace_id, status, created_at DESC);

INSERT OR IGNORE INTO ai_workspace_governance (workspace_id,organization_id,visibility,facility_scope,allowed_modules,external_model_allowed,action_approval_required,retention_days,created_at,updated_at)
VALUES ('ai_workspace_startkleen','startkleen','Members','Member access','facilities,fsqa,documents,planner,recalls,crm,sanitation',0,1,365,datetime('now'),datetime('now'));

INSERT OR IGNORE INTO ai_workspace_members (id,workspace_id,user_id,role,joined_at)
VALUES ('ai_member_startkleen_owner','ai_workspace_startkleen','user_travis_blevins','Owner',datetime('now'));

INSERT OR IGNORE INTO ai_saved_prompts (id,organization_id,workspace_id,title,prompt_text,category,shared,created_at,updated_at) VALUES
  ('ai_prompt_daily_risk','startkleen','ai_workspace_startkleen','Daily risk briefing','Summarize the highest-priority FSQA, sanitation, recall, and overdue work risks requiring action today.','Operations',1,datetime('now'),datetime('now')),
  ('ai_prompt_facility_brief','startkleen','ai_workspace_startkleen','Facility briefing','Prepare a grounded briefing for this facility using regulatory, FSQA, sanitation, CRM, and open-work records.','Facilities',1,datetime('now'),datetime('now')),
  ('ai_prompt_audit_readiness','startkleen','ai_workspace_startkleen','Audit readiness gaps','Identify current audit-readiness gaps and cite the supporting controls, documents, and assignments.','FSQA',1,datetime('now'),datetime('now'));
