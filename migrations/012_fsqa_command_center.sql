-- Build 31: Facility-first FSQA command center
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS fsqa_controls (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  facility_id TEXT,
  record_number TEXT NOT NULL,
  module TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  source_type TEXT DEFAULT 'Internal',
  severity TEXT NOT NULL DEFAULT 'Medium',
  status TEXT NOT NULL DEFAULT 'Open',
  owner_user_id TEXT,
  due_at TEXT,
  immediate_correction TEXT DEFAULT '',
  root_cause TEXT DEFAULT '',
  corrective_action TEXT DEFAULT '',
  preventive_action TEXT DEFAULT '',
  effectiveness_result TEXT DEFAULT '',
  verified_by_user_id TEXT,
  verified_at TEXT,
  closed_at TEXT,
  linked_document_id TEXT,
  linked_work_item_id TEXT,
  created_by_user_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE,
  FOREIGN KEY (owner_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (verified_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (linked_document_id) REFERENCES controlled_documents(id) ON DELETE SET NULL,
  FOREIGN KEY (linked_work_item_id) REFERENCES work_items(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  UNIQUE (organization_id, record_number)
);

CREATE TABLE IF NOT EXISTS fsqa_audits (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  facility_id TEXT,
  audit_type TEXT NOT NULL,
  standard_name TEXT DEFAULT '',
  auditor TEXT DEFAULT '',
  scheduled_at TEXT,
  completed_at TEXT,
  score REAL,
  rating TEXT DEFAULT '',
  finding_count INTEGER NOT NULL DEFAULT 0,
  major_count INTEGER NOT NULL DEFAULT 0,
  critical_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Scheduled',
  owner_user_id TEXT,
  report_document_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE,
  FOREIGN KEY (owner_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (report_document_id) REFERENCES controlled_documents(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS fsqa_environmental_samples (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  facility_id TEXT NOT NULL,
  sample_code TEXT NOT NULL,
  program_type TEXT NOT NULL DEFAULT 'Environmental Monitoring',
  zone TEXT DEFAULT '',
  location TEXT NOT NULL,
  organism TEXT DEFAULT '',
  result TEXT NOT NULL DEFAULT 'Pending',
  numeric_result REAL,
  unit TEXT DEFAULT '',
  collected_at TEXT,
  result_at TEXT,
  collected_by_user_id TEXT,
  corrective_control_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE,
  FOREIGN KEY (collected_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (corrective_control_id) REFERENCES fsqa_controls(id) ON DELETE SET NULL,
  UNIQUE (facility_id, sample_code)
);

CREATE TABLE IF NOT EXISTS fsqa_preop_releases (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  facility_id TEXT NOT NULL,
  area TEXT NOT NULL,
  shift_name TEXT DEFAULT '',
  inspection_at TEXT NOT NULL,
  sanitation_result TEXT NOT NULL DEFAULT 'Pending',
  allergen_result TEXT NOT NULL DEFAULT 'Pending',
  foreign_material_result TEXT NOT NULL DEFAULT 'Pending',
  status TEXT NOT NULL DEFAULT 'Hold',
  inspected_by_user_id TEXT,
  released_by_user_id TEXT,
  released_at TEXT,
  hold_reason TEXT DEFAULT '',
  corrective_control_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE,
  FOREIGN KEY (inspected_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (released_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (corrective_control_id) REFERENCES fsqa_controls(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS fsqa_suppliers (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  supplier_name TEXT NOT NULL,
  material_category TEXT DEFAULT '',
  risk_level TEXT NOT NULL DEFAULT 'Medium',
  approval_status TEXT NOT NULL DEFAULT 'Pending',
  certification TEXT DEFAULT '',
  certification_expires_at TEXT,
  last_review_at TEXT,
  next_review_at TEXT,
  owner_user_id TEXT,
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (owner_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  UNIQUE (organization_id, supplier_name)
);

CREATE TABLE IF NOT EXISTS fsqa_evidence (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  control_id TEXT,
  audit_id TEXT,
  evidence_type TEXT NOT NULL DEFAULT 'Note',
  title TEXT NOT NULL,
  storage_provider TEXT NOT NULL DEFAULT 'Metadata only',
  storage_url TEXT DEFAULT '',
  file_name TEXT DEFAULT '',
  mime_type TEXT DEFAULT '',
  file_size INTEGER NOT NULL DEFAULT 0,
  recorded_by_user_id TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (control_id) REFERENCES fsqa_controls(id) ON DELETE CASCADE,
  FOREIGN KEY (audit_id) REFERENCES fsqa_audits(id) ON DELETE CASCADE,
  FOREIGN KEY (recorded_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS fsqa_activity (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  facility_id TEXT,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  actor_user_id TEXT,
  actor_name TEXT NOT NULL,
  detail TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL,
  FOREIGN KEY (actor_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_fsqa_controls_status ON fsqa_controls(organization_id, status, severity, due_at);
CREATE INDEX IF NOT EXISTS idx_fsqa_controls_facility ON fsqa_controls(facility_id, module, status);
CREATE INDEX IF NOT EXISTS idx_fsqa_audits_schedule ON fsqa_audits(organization_id, scheduled_at, status);
CREATE INDEX IF NOT EXISTS idx_fsqa_samples_facility ON fsqa_environmental_samples(facility_id, collected_at DESC);
CREATE INDEX IF NOT EXISTS idx_fsqa_preop_facility ON fsqa_preop_releases(facility_id, inspection_at DESC);
CREATE INDEX IF NOT EXISTS idx_fsqa_suppliers_status ON fsqa_suppliers(organization_id, approval_status, risk_level);
CREATE INDEX IF NOT EXISTS idx_fsqa_activity_created ON fsqa_activity(organization_id, created_at DESC);
