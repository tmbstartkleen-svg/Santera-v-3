-- Build 19: Signal-to-Action Command Center
-- Apply with: npx wrangler d1 migrations apply santera-db --remote
PRAGMA foreign_keys = ON;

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
