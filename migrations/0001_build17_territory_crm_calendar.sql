-- Build 17: Territory CRM, calendar, integrations, and data governance
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS territories (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  name TEXT NOT NULL,
  states_json TEXT NOT NULL DEFAULT '[]',
  owner_user_id TEXT,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS crm_opportunities (
  id TEXT PRIMARY KEY,
  facility_id TEXT,
  territory_id TEXT,
  owner_user_id TEXT,
  name TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'Lead',
  probability INTEGER NOT NULL DEFAULT 10,
  annual_value INTEGER NOT NULL DEFAULT 0,
  expected_start TEXT,
  current_provider TEXT DEFAULT '',
  competition TEXT DEFAULT '',
  multi_shift TEXT DEFAULT 'Unknown',
  source_signal_type TEXT DEFAULT '',
  source_record_id TEXT DEFAULT '',
  next_step TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL,
  FOREIGN KEY (territory_id) REFERENCES territories(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS business_development_signals (
  id TEXT PRIMARY KEY,
  facility_id TEXT,
  territory_id TEXT,
  signal_type TEXT NOT NULL,
  source TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT DEFAULT '',
  city TEXT DEFAULT '',
  state TEXT DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'Medium',
  score INTEGER NOT NULL DEFAULT 50,
  source_url TEXT DEFAULT '',
  source_record_id TEXT DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'Needs verification',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL,
  FOREIGN KEY (territory_id) REFERENCES territories(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS calendar_events (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  facility_id TEXT,
  opportunity_id TEXT,
  title TEXT NOT NULL,
  event_type TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  timezone TEXT NOT NULL DEFAULT 'America/New_York',
  location TEXT DEFAULT '',
  description TEXT DEFAULT '',
  owner_user_id TEXT,
  status TEXT NOT NULL DEFAULT 'Confirmed',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE SET NULL,
  FOREIGN KEY (opportunity_id) REFERENCES crm_opportunities(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS calendar_sync_states (
  id TEXT PRIMARY KEY,
  calendar_event_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  provider_calendar_id TEXT DEFAULT '',
  provider_event_id TEXT DEFAULT '',
  sync_direction TEXT NOT NULL DEFAULT 'santera_to_provider',
  sync_status TEXT NOT NULL DEFAULT 'Not connected',
  last_synced_at TEXT,
  error_message TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (calendar_event_id) REFERENCES calendar_events(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS external_object_links (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_object_type TEXT NOT NULL,
  provider_object_id TEXT NOT NULL,
  santera_entity_type TEXT NOT NULL,
  santera_entity_id TEXT NOT NULL,
  source_url TEXT DEFAULT '',
  sync_status TEXT NOT NULL DEFAULT 'Linked',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(provider, provider_object_type, provider_object_id)
);

CREATE TABLE IF NOT EXISTS data_usage_policies (
  id TEXT PRIMARY KEY,
  policy_key TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  policy_text TEXT NOT NULL,
  applies_to TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_territories_org ON territories(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_crm_facility ON crm_opportunities(facility_id, stage);
CREATE INDEX IF NOT EXISTS idx_crm_territory ON crm_opportunities(territory_id, stage);
CREATE INDEX IF NOT EXISTS idx_bd_signals_state ON business_development_signals(state, priority, score);
CREATE INDEX IF NOT EXISTS idx_calendar_start ON calendar_events(starts_at, event_type);
CREATE INDEX IF NOT EXISTS idx_calendar_facility ON calendar_events(facility_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_calendar_sync_provider ON calendar_sync_states(provider, sync_status);
CREATE INDEX IF NOT EXISTS idx_external_links_entity ON external_object_links(santera_entity_type, santera_entity_id);

INSERT OR IGNORE INTO territories (id, organization_id, name, states_json, owner_user_id, status)
VALUES
  ('territory_all', 'startkleen', 'All Territories', '[]', 'user_travis_blevins', 'Active');

INSERT OR IGNORE INTO data_usage_policies (id, policy_key, title, policy_text, applies_to)
VALUES
  ('policy_public_intelligence', 'public_intelligence_verification', 'Public intelligence verification', 'Public construction and expansion leads must be verified at the linked source before outreach or customer-facing use.', 'construction_projects,business_development_signals'),
  ('policy_recall_context', 'recall_context_only', 'Recall context only', 'FDA and USDA recall records may be used as official-source context, but Santera must not imply responsibility beyond what the source establishes.', 'recall_events'),
  ('policy_proprietary_strategy', 'proprietary_business_strategy', 'Proprietary business strategy', 'CRM pipeline, territory scoring, outreach templates, opportunity rankings, and prospect strategy are confidential and may not be copied, resold, redistributed, or reused without written permission.', 'crm_opportunities,territories,business_development_signals');
