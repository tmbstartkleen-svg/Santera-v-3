-- Build 29: Controlled document lifecycle, approvals, distribution, and acknowledgment
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS document_control_metadata (
  document_id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  owner_user_id TEXT,
  department TEXT DEFAULT '',
  category TEXT DEFAULT '',
  facility_scope TEXT NOT NULL DEFAULT 'Company-wide',
  approval_status TEXT NOT NULL DEFAULT 'Draft',
  storage_provider TEXT NOT NULL DEFAULT 'Metadata only',
  storage_url TEXT DEFAULT '',
  source_file_name TEXT DEFAULT '',
  source_mime_type TEXT DEFAULT '',
  source_file_size INTEGER NOT NULL DEFAULT 0,
  change_reason TEXT DEFAULT '',
  training_required INTEGER NOT NULL DEFAULT 0,
  acknowledged_count INTEGER NOT NULL DEFAULT 0,
  required_acknowledgment_count INTEGER NOT NULL DEFAULT 0,
  created_by_user_id TEXT,
  updated_by_user_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (document_id) REFERENCES controlled_documents(id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (owner_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (updated_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS document_approval_requests (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  document_id TEXT NOT NULL,
  revision_number INTEGER NOT NULL,
  approver_user_id TEXT,
  requested_by_user_id TEXT,
  status TEXT NOT NULL DEFAULT 'Pending',
  decision_comment TEXT DEFAULT '',
  requested_at TEXT NOT NULL,
  decided_at TEXT,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (document_id) REFERENCES controlled_documents(id) ON DELETE CASCADE,
  FOREIGN KEY (approver_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  FOREIGN KEY (requested_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS document_distributions (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  document_id TEXT NOT NULL,
  revision_number INTEGER NOT NULL,
  facility_id TEXT,
  user_id TEXT,
  acknowledgment_required INTEGER NOT NULL DEFAULT 1,
  due_at TEXT,
  status TEXT NOT NULL DEFAULT 'Assigned',
  assigned_by_user_id TEXT,
  assigned_at TEXT NOT NULL,
  acknowledged_at TEXT,
  acknowledgment_statement TEXT DEFAULT '',
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (document_id) REFERENCES controlled_documents(id) ON DELETE CASCADE,
  FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES organization_users(id) ON DELETE CASCADE,
  FOREIGN KEY (assigned_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  UNIQUE (document_id, revision_number, facility_id, user_id)
);

CREATE TABLE IF NOT EXISTS document_lifecycle_events (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  document_id TEXT NOT NULL,
  revision_number INTEGER,
  event_type TEXT NOT NULL,
  actor_user_id TEXT,
  actor_name TEXT DEFAULT '',
  detail TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (document_id) REFERENCES controlled_documents(id) ON DELETE CASCADE,
  FOREIGN KEY (actor_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_document_control_org ON document_control_metadata(organization_id, approval_status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_document_approvals_document ON document_approval_requests(document_id, status, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_document_distributions_user ON document_distributions(user_id, status, due_at);
CREATE INDEX IF NOT EXISTS idx_document_distributions_document ON document_distributions(document_id, revision_number, status);
CREATE INDEX IF NOT EXISTS idx_document_lifecycle_document ON document_lifecycle_events(document_id, created_at DESC);
