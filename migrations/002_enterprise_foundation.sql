PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  legal_name TEXT,
  organization_type TEXT NOT NULL DEFAULT 'service_provider',
  timezone TEXT NOT NULL DEFAULT 'America/New_York',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS regions (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  name TEXT NOT NULL,
  manager_name TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS enterprise_users (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  email TEXT,
  job_title TEXT,
  role_key TEXT NOT NULL DEFAULT 'viewer',
  region_id TEXT,
  identity_provider TEXT,
  identity_provider_subject TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
  FOREIGN KEY (region_id) REFERENCES regions(id) ON DELETE SET NULL,
  UNIQUE(identity_provider, identity_provider_subject)
);

CREATE TABLE IF NOT EXISTS facility_profiles (
  facility_id TEXT PRIMARY KEY,
  organization_id TEXT,
  region_id TEXT,
  parent_company TEXT,
  facility_type TEXT,
  square_feet INTEGER,
  employee_count INTEGER,
  production_shifts INTEGER,
  production_lines INTEGER,
  regulatory_authority TEXT,
  establishment_number TEXT,
  certification_standard TEXT,
  certification_level TEXT,
  products TEXT,
  operating_status TEXT NOT NULL DEFAULT 'prospect',
  sanitation_health_score REAL,
  food_safety_score REAL,
  audit_readiness_score REAL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL,
  FOREIGN KEY (region_id) REFERENCES regions(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS facility_access (
  id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  access_level TEXT NOT NULL DEFAULT 'read',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(facility_id, user_id),
  FOREIGN KEY (user_id) REFERENCES enterprise_users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS facility_areas (
  id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL,
  parent_area_id TEXT,
  area_type TEXT NOT NULL,
  name TEXT NOT NULL,
  code TEXT,
  sanitation_zone TEXT,
  risk_level TEXT NOT NULL DEFAULT 'Medium',
  sort_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (parent_area_id) REFERENCES facility_areas(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_facility_areas_facility ON facility_areas(facility_id);
CREATE INDEX IF NOT EXISTS idx_facility_areas_parent ON facility_areas(parent_area_id);

CREATE TABLE IF NOT EXISTS equipment_assets (
  id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL,
  area_id TEXT,
  asset_code TEXT,
  name TEXT NOT NULL,
  manufacturer TEXT,
  model TEXT,
  serial_number TEXT,
  food_contact INTEGER NOT NULL DEFAULT 0,
  risk_level TEXT NOT NULL DEFAULT 'Medium',
  hygienic_design_score REAL,
  cleaning_frequency TEXT,
  disassembly_instructions TEXT,
  chemical_compatibility TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (area_id) REFERENCES facility_areas(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_equipment_facility ON equipment_assets(facility_id);
CREATE INDEX IF NOT EXISTS idx_equipment_area ON equipment_assets(area_id);

CREATE TABLE IF NOT EXISTS controlled_documents (
  id TEXT PRIMARY KEY,
  organization_id TEXT,
  facility_id TEXT,
  document_number TEXT NOT NULL,
  title TEXT NOT NULL,
  document_type TEXT NOT NULL,
  current_revision INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'draft',
  effective_date TEXT,
  review_date TEXT,
  owner_user_id TEXT,
  confidentiality TEXT NOT NULL DEFAULT 'internal',
  retention_rule TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(facility_id, document_number),
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL,
  FOREIGN KEY (owner_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS document_revisions (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL,
  revision_number INTEGER NOT NULL,
  change_summary TEXT,
  content_json TEXT,
  storage_key TEXT,
  file_name TEXT,
  mime_type TEXT,
  file_size INTEGER,
  sha256 TEXT,
  created_by_user_id TEXT,
  approved_by_user_id TEXT,
  approved_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(document_id, revision_number),
  FOREIGN KEY (document_id) REFERENCES controlled_documents(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL,
  FOREIGN KEY (approved_by_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS ssop_records (
  id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL,
  document_id TEXT,
  equipment_id TEXT,
  area_id TEXT,
  procedure_code TEXT NOT NULL,
  title TEXT NOT NULL,
  frequency TEXT,
  estimated_minutes INTEGER,
  required_ppe TEXT,
  required_tools TEXT,
  chemicals TEXT,
  verification_steps TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (document_id) REFERENCES controlled_documents(id) ON DELETE SET NULL,
  FOREIGN KEY (equipment_id) REFERENCES equipment_assets(id) ON DELETE SET NULL,
  FOREIGN KEY (area_id) REFERENCES facility_areas(id) ON DELETE SET NULL,
  UNIQUE(facility_id, procedure_code)
);

CREATE TABLE IF NOT EXISTS master_sanitation_tasks (
  id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL,
  ssop_id TEXT,
  equipment_id TEXT,
  area_id TEXT,
  title TEXT NOT NULL,
  frequency_rule TEXT NOT NULL,
  next_due_at TEXT,
  estimated_minutes INTEGER,
  risk_level TEXT NOT NULL DEFAULT 'Medium',
  assigned_user_id TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (ssop_id) REFERENCES ssop_records(id) ON DELETE SET NULL,
  FOREIGN KEY (equipment_id) REFERENCES equipment_assets(id) ON DELETE SET NULL,
  FOREIGN KEY (area_id) REFERENCES facility_areas(id) ON DELETE SET NULL,
  FOREIGN KEY (assigned_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS sanitation_executions (
  id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL,
  task_id TEXT,
  ssop_id TEXT,
  area_id TEXT,
  equipment_id TEXT,
  shift_date TEXT NOT NULL,
  shift_name TEXT,
  started_at TEXT,
  completed_at TEXT,
  completed_by_user_id TEXT,
  verified_by_user_id TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled',
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (task_id) REFERENCES master_sanitation_tasks(id) ON DELETE SET NULL,
  FOREIGN KEY (ssop_id) REFERENCES ssop_records(id) ON DELETE SET NULL,
  FOREIGN KEY (area_id) REFERENCES facility_areas(id) ON DELETE SET NULL,
  FOREIGN KEY (equipment_id) REFERENCES equipment_assets(id) ON DELETE SET NULL,
  FOREIGN KEY (completed_by_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL,
  FOREIGN KEY (verified_by_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS verification_results (
  id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL,
  execution_id TEXT,
  area_id TEXT,
  equipment_id TEXT,
  verification_type TEXT NOT NULL,
  sample_location TEXT NOT NULL,
  result_value TEXT,
  numeric_value REAL,
  threshold_value REAL,
  unit TEXT,
  outcome TEXT NOT NULL,
  collected_at TEXT NOT NULL,
  collected_by_user_id TEXT,
  verified_by_user_id TEXT,
  corrective_action_required INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (execution_id) REFERENCES sanitation_executions(id) ON DELETE SET NULL,
  FOREIGN KEY (area_id) REFERENCES facility_areas(id) ON DELETE SET NULL,
  FOREIGN KEY (equipment_id) REFERENCES equipment_assets(id) ON DELETE SET NULL,
  FOREIGN KEY (collected_by_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL,
  FOREIGN KEY (verified_by_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_verification_facility_date ON verification_results(facility_id, collected_at);

CREATE TABLE IF NOT EXISTS nonconformance_records (
  id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL,
  record_number TEXT NOT NULL,
  source_type TEXT NOT NULL,
  area_id TEXT,
  equipment_id TEXT,
  title TEXT NOT NULL,
  description TEXT,
  severity TEXT NOT NULL DEFAULT 'Medium',
  immediate_correction TEXT,
  root_cause TEXT,
  corrective_action TEXT,
  preventive_action TEXT,
  owner_user_id TEXT,
  due_at TEXT,
  effectiveness_due_at TEXT,
  closed_at TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(facility_id, record_number),
  FOREIGN KEY (area_id) REFERENCES facility_areas(id) ON DELETE SET NULL,
  FOREIGN KEY (equipment_id) REFERENCES equipment_assets(id) ON DELETE SET NULL,
  FOREIGN KEY (owner_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS chemical_products (
  id TEXT PRIMARY KEY,
  organization_id TEXT,
  manufacturer TEXT,
  product_name TEXT NOT NULL,
  product_type TEXT,
  approval_status TEXT NOT NULL DEFAULT 'approved',
  concentration_min REAL,
  concentration_max REAL,
  concentration_unit TEXT,
  contact_time_seconds INTEGER,
  temperature_min REAL,
  temperature_max REAL,
  sds_document_id TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL,
  FOREIGN KEY (sds_document_id) REFERENCES controlled_documents(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS facility_chemicals (
  id TEXT PRIMARY KEY,
  facility_id TEXT NOT NULL,
  chemical_id TEXT NOT NULL,
  station_name TEXT,
  area_id TEXT,
  current_inventory REAL,
  inventory_unit TEXT,
  reorder_point REAL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(facility_id, chemical_id, station_name),
  FOREIGN KEY (chemical_id) REFERENCES chemical_products(id) ON DELETE CASCADE,
  FOREIGN KEY (area_id) REFERENCES facility_areas(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS calendar_events (
  id TEXT PRIMARY KEY,
  organization_id TEXT,
  facility_id TEXT,
  title TEXT NOT NULL,
  event_type TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  timezone TEXT NOT NULL DEFAULT 'America/New_York',
  location TEXT,
  description TEXT,
  organizer_user_id TEXT,
  recurrence_rule TEXT,
  status TEXT NOT NULL DEFAULT 'confirmed',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL,
  FOREIGN KEY (organizer_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_calendar_facility_start ON calendar_events(facility_id, starts_at);

CREATE TABLE IF NOT EXISTS integration_connections (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  user_id TEXT,
  provider TEXT NOT NULL,
  provider_tenant_id TEXT,
  provider_account_id TEXT,
  display_name TEXT,
  encrypted_access_token TEXT,
  encrypted_refresh_token TEXT,
  token_expires_at TEXT,
  scopes TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  last_synced_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES enterprise_users(id) ON DELETE CASCADE,
  UNIQUE(provider, provider_tenant_id, provider_account_id)
);

CREATE TABLE IF NOT EXISTS external_object_links (
  id TEXT PRIMARY KEY,
  connection_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  provider_object_type TEXT NOT NULL,
  provider_object_id TEXT NOT NULL,
  santera_entity_type TEXT NOT NULL,
  santera_entity_id TEXT NOT NULL,
  provider_version TEXT,
  sync_status TEXT NOT NULL DEFAULT 'linked',
  last_synced_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (connection_id) REFERENCES integration_connections(id) ON DELETE CASCADE,
  UNIQUE(provider, provider_object_type, provider_object_id)
);

CREATE TABLE IF NOT EXISTS pdf_artifacts (
  id TEXT PRIMARY KEY,
  organization_id TEXT,
  facility_id TEXT,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  template_key TEXT NOT NULL,
  revision_label TEXT,
  file_name TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  sha256 TEXT,
  generated_by_user_id TEXT,
  generated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status TEXT NOT NULL DEFAULT 'official',
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL,
  FOREIGN KEY (generated_by_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  organization_id TEXT,
  facility_id TEXT,
  user_id TEXT,
  notification_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  title TEXT NOT NULL,
  body TEXT,
  entity_type TEXT,
  entity_id TEXT,
  read_at TEXT,
  dismissed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL,
  FOREIGN KEY (user_id) REFERENCES enterprise_users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, read_at, created_at);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  organization_id TEXT,
  facility_id TEXT,
  actor_user_id TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  before_json TEXT,
  after_json TEXT,
  ip_address TEXT,
  user_agent TEXT,
  occurred_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE SET NULL,
  FOREIGN KEY (actor_user_id) REFERENCES enterprise_users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_events(entity_type, entity_id, occurred_at);
