-- Build 18: Server-backed CRM and sanitation operating records
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS crm_contacts (
  id TEXT PRIMARY KEY,
  facility_id TEXT,
  name TEXT NOT NULL,
  title TEXT DEFAULT '',
  facility_name TEXT DEFAULT '',
  email TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending verification',
  confidence INTEGER NOT NULL DEFAULT 0,
  source TEXT DEFAULT 'Team entry',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS crm_outreach_templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  created_by TEXT DEFAULT 'Travis Blevins',
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS crm_email_drafts (
  id TEXT PRIMARY KEY,
  facility_id TEXT,
  opportunity_id TEXT,
  template_id TEXT,
  facility_name TEXT NOT NULL,
  contact_name TEXT DEFAULT '',
  email TEXT DEFAULT '',
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Draft',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL,
  FOREIGN KEY (opportunity_id) REFERENCES crm_opportunities(id) ON DELETE SET NULL,
  FOREIGN KEY (template_id) REFERENCES crm_outreach_templates(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS crm_activities (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT,
  facility_id TEXT,
  activity_type TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT DEFAULT '',
  actor_name TEXT DEFAULT 'Travis Blevins',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (opportunity_id) REFERENCES crm_opportunities(id) ON DELETE SET NULL,
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS sanitation_records (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  facility_id TEXT,
  module TEXT NOT NULL,
  record_type TEXT DEFAULT '',
  title TEXT NOT NULL,
  status TEXT DEFAULT 'Pending',
  severity TEXT DEFAULT '',
  owner TEXT DEFAULT '',
  due_at TEXT,
  record_date TEXT,
  record_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_crm_contacts_facility ON crm_contacts(facility_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_drafts_status ON crm_email_drafts(status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_activities_opportunity ON crm_activities(opportunity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sanitation_module_status ON sanitation_records(module, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_sanitation_facility ON sanitation_records(facility_id, module, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_sanitation_due ON sanitation_records(due_at, status);

INSERT OR IGNORE INTO crm_outreach_templates (id, name, subject, body, created_by, status)
VALUES
  ('plant-visit', 'Plant visit introduction', 'Introduction and facility visit request', 'Hi {{first_name}},

My name is {{sender_name}}, and I am the Regional Manager for StartKleen. I would appreciate the opportunity to introduce our third-generation food safety and sanitation company and learn more about {{facility_name}}.

We support food manufacturing facilities with multi-shift sanitation coverage, transition planning, chemical solutions, and transparent operational reviews. Even if you are satisfied with your current provider, I would value the opportunity to connect and tour the facility.

Thank you,
{{sender_name}}', 'Travis Blevins', 'Active'),
  ('fsqa', 'FSQA introduction', 'Food safety and sanitation introduction', 'Hi {{first_name}},

I wanted to introduce myself and StartKleen. We provide third-party sanitation services for food manufacturing facilities, with a strong focus on food safety, documentation, accountability, and dependable multi-shift coverage.

I would welcome a brief conversation about {{facility_name}} and any sanitation or operational priorities your team is working through.

Best,
{{sender_name}}', 'Travis Blevins', 'Active');
