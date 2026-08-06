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

INSERT OR IGNORE INTO organizations
VALUES ('startkleen','Startkleen','startkleen','Active',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO organization_users
VALUES ('user_travis_blevins','startkleen','Travis Blevins','travis@startkleen.local','Owner','Owner','All territories','Executive','','Active',datetime('now'),datetime('now'));

INSERT OR IGNORE INTO notifications
VALUES ('notification_build14','user_travis_blevins','general','Enterprise workspace is ready','Review users, role records, assignments, and the production authentication guardrail.','system','build14',datetime('now'),NULL);

INSERT OR IGNORE INTO organization_activity
VALUES ('activity_build14','user_travis_blevins','Travis Blevins','workspace_enabled','Enterprise collaboration workspace enabled','Build 14 added users, notifications, assignments, activity, and audit records.','system','build14',datetime('now'));

INSERT OR IGNORE INTO audit_log
  (id, actor_id, actor_name, action, entity_type, entity_id, summary, created_at)
VALUES
  ('audit_build14','user_travis_blevins','Travis Blevins','enable','system','build14','Enabled Build 14 enterprise collaboration data model',datetime('now'));
