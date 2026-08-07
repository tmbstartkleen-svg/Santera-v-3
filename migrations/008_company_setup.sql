-- Build 27: Company setup and facility onboarding
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS company_profiles (
  organization_id TEXT PRIMARY KEY,
  legal_name TEXT DEFAULT '',
  operating_name TEXT DEFAULT '',
  logo_url TEXT DEFAULT '',
  website TEXT DEFAULT '',
  main_phone TEXT DEFAULT '',
  main_email TEXT DEFAULT '',
  headquarters_address TEXT DEFAULT '',
  city TEXT DEFAULT '',
  state TEXT DEFAULT '',
  postal_code TEXT DEFAULT '',
  country TEXT DEFAULT 'United States',
  timezone TEXT DEFAULT 'America/Chicago',
  regulatory_contact_name TEXT DEFAULT '',
  regulatory_contact_email TEXT DEFAULT '',
  regulatory_contact_phone TEXT DEFAULT '',
  emergency_contact_name TEXT DEFAULT '',
  emergency_contact_phone TEXT DEFAULT '',
  insurance_provider TEXT DEFAULT '',
  insurance_policy_number TEXT DEFAULT '',
  insurance_expiration TEXT DEFAULT '',
  certifications TEXT DEFAULT '',
  onboarding_status TEXT DEFAULT 'In progress',
  completed_at TEXT,
  updated_by TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id)
);

CREATE TABLE IF NOT EXISTS company_departments (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  name TEXT NOT NULL,
  code TEXT DEFAULT '',
  leader_user_id TEXT,
  status TEXT DEFAULT 'Active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (leader_user_id) REFERENCES organization_users(id),
  UNIQUE (organization_id, name)
);

CREATE TABLE IF NOT EXISTS company_territories (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  name TEXT NOT NULL,
  states TEXT DEFAULT '',
  manager_user_id TEXT,
  status TEXT DEFAULT 'Active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (manager_user_id) REFERENCES organization_users(id),
  UNIQUE (organization_id, name)
);

CREATE TABLE IF NOT EXISTS facility_onboarding_profiles (
  facility_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  fda_registration_number TEXT DEFAULT '',
  usda_establishment_number TEXT DEFAULT '',
  regulatory_jurisdiction TEXT DEFAULT '',
  facility_type TEXT DEFAULT '',
  operating_shifts TEXT DEFAULT '',
  production_areas TEXT DEFAULT '',
  production_lines TEXT DEFAULT '',
  allergens TEXT DEFAULT '',
  products TEXT DEFAULT '',
  certification_standard TEXT DEFAULT '',
  certification_level TEXT DEFAULT '',
  fsqa_owner_user_id TEXT,
  sanitation_owner_user_id TEXT,
  sales_owner_user_id TEXT,
  sanitation_model TEXT DEFAULT '',
  sanitation_provider TEXT DEFAULT '',
  onboarding_status TEXT DEFAULT 'In progress',
  completion_percent INTEGER DEFAULT 0,
  completed_at TEXT,
  updated_by TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (facility_id) REFERENCES facilities(id),
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (fsqa_owner_user_id) REFERENCES organization_users(id),
  FOREIGN KEY (sanitation_owner_user_id) REFERENCES organization_users(id),
  FOREIGN KEY (sales_owner_user_id) REFERENCES organization_users(id)
);

CREATE INDEX IF NOT EXISTS idx_company_departments_org ON company_departments(organization_id, status, name);
CREATE INDEX IF NOT EXISTS idx_company_territories_org ON company_territories(organization_id, status, name);
CREATE INDEX IF NOT EXISTS idx_facility_onboarding_org ON facility_onboarding_profiles(organization_id, onboarding_status);

INSERT OR IGNORE INTO company_profiles (
  organization_id, operating_name, onboarding_status, created_at, updated_at
) VALUES ('startkleen', 'Startkleen', 'In progress', datetime('now'), datetime('now'));
