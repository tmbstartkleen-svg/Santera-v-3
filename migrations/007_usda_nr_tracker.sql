-- Build 26: USDA FSIS noncompliance record tracker
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS usda_noncompliance_records (
  id TEXT PRIMARY KEY,
  facility_id TEXT,
  establishment_number TEXT NOT NULL,
  nr_number TEXT NOT NULL,
  task_code TEXT DEFAULT '',
  task_name TEXT DEFAULT '',
  status TEXT DEFAULT 'Unknown',
  issue_date TEXT,
  regulations TEXT DEFAULT '',
  description TEXT DEFAULT '',
  appeal_status TEXT DEFAULT '',
  linked_nr_numbers TEXT DEFAULT '',
  source_dataset TEXT NOT NULL DEFAULT 'USDA FSIS official record',
  source_url TEXT DEFAULT '',
  source_published_at TEXT,
  raw_json TEXT DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(establishment_number, nr_number),
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_usda_nr_facility ON usda_noncompliance_records(facility_id, issue_date DESC);
CREATE INDEX IF NOT EXISTS idx_usda_nr_establishment ON usda_noncompliance_records(establishment_number, issue_date DESC);
CREATE INDEX IF NOT EXISTS idx_usda_nr_status ON usda_noncompliance_records(status, issue_date DESC);
