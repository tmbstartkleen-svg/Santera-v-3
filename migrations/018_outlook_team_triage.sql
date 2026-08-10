-- Build 37: Company Outlook triage, ownership, delegation, and audit history
PRAGMA foreign_keys = ON;

ALTER TABLE microsoft_outlook_work_items ADD COLUMN assigned_to_user_id TEXT REFERENCES organization_users(id) ON DELETE SET NULL;
ALTER TABLE microsoft_outlook_work_items ADD COLUMN assigned_by_user_id TEXT REFERENCES organization_users(id) ON DELETE SET NULL;
ALTER TABLE microsoft_outlook_work_items ADD COLUMN assigned_at TEXT;
ALTER TABLE microsoft_outlook_work_items ADD COLUMN triage_status TEXT NOT NULL DEFAULT 'Unassigned';
ALTER TABLE microsoft_outlook_work_items ADD COLUMN triage_note TEXT DEFAULT '';
ALTER TABLE microsoft_outlook_work_items ADD COLUMN snoozed_until TEXT;

CREATE TABLE IF NOT EXISTS microsoft_work_triage_events (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  outlook_work_item_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  from_user_id TEXT,
  to_user_id TEXT,
  actor_user_id TEXT,
  actor_name TEXT NOT NULL,
  note TEXT DEFAULT '',
  due_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (outlook_work_item_id) REFERENCES microsoft_outlook_work_items(id) ON DELETE CASCADE,
  FOREIGN KEY (from_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (to_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (actor_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ms_outlook_work_owner ON microsoft_outlook_work_items(organization_id,assigned_to_user_id,triage_status,due_at);
CREATE INDEX IF NOT EXISTS idx_ms_outlook_work_unassigned ON microsoft_outlook_work_items(organization_id,triage_status,is_removed,work_status);
CREATE INDEX IF NOT EXISTS idx_ms_triage_events_item ON microsoft_work_triage_events(outlook_work_item_id,created_at DESC);
