-- Build 35: Microsoft change notifications, conflict review, dead letters, and health
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS microsoft_webhook_subscriptions (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  service_key TEXT NOT NULL,
  provider_subscription_id TEXT DEFAULT '',
  resource TEXT NOT NULL,
  change_types TEXT NOT NULL DEFAULT 'created,updated,deleted',
  notification_url TEXT NOT NULL,
  lifecycle_url TEXT NOT NULL,
  client_state_hash TEXT NOT NULL,
  client_state_encrypted TEXT NOT NULL,
  client_state_iv TEXT NOT NULL,
  expiration_at TEXT,
  status TEXT NOT NULL DEFAULT 'Prepared',
  last_notification_at TEXT,
  last_renewed_at TEXT,
  error_message TEXT DEFAULT '',
  created_by_user_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (created_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  UNIQUE (organization_id, service_key, resource)
);

CREATE TABLE IF NOT EXISTS microsoft_change_notifications (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  subscription_id TEXT,
  provider_subscription_id TEXT NOT NULL,
  tenant_id TEXT DEFAULT '',
  change_type TEXT DEFAULT '',
  lifecycle_event TEXT DEFAULT '',
  resource TEXT DEFAULT '',
  resource_id TEXT DEFAULT '',
  resource_data_json TEXT NOT NULL DEFAULT '{}',
  review_status TEXT NOT NULL DEFAULT 'Pending review',
  received_at TEXT NOT NULL,
  reviewed_by_user_id TEXT,
  reviewed_at TEXT,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (subscription_id) REFERENCES microsoft_webhook_subscriptions(id) ON DELETE SET NULL,
  FOREIGN KEY (reviewed_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS microsoft_sync_conflicts (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  notification_id TEXT,
  queue_item_id TEXT,
  source_entity_type TEXT DEFAULT '',
  source_entity_id TEXT DEFAULT '',
  source_title TEXT DEFAULT '',
  provider_object_id TEXT DEFAULT '',
  change_type TEXT DEFAULT '',
  local_snapshot_json TEXT NOT NULL DEFAULT '{}',
  provider_change_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'Open',
  resolution TEXT DEFAULT '',
  resolution_note TEXT DEFAULT '',
  resolved_by_user_id TEXT,
  resolved_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (notification_id) REFERENCES microsoft_change_notifications(id) ON DELETE SET NULL,
  FOREIGN KEY (queue_item_id) REFERENCES microsoft_sync_queue(id) ON DELETE SET NULL,
  FOREIGN KEY (resolved_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS microsoft_dead_letters (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  queue_item_id TEXT NOT NULL,
  service_key TEXT NOT NULL,
  source_title TEXT NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open',
  recovery_note TEXT DEFAULT '',
  recovered_by_user_id TEXT,
  recovered_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (queue_item_id) REFERENCES microsoft_sync_queue(id) ON DELETE CASCADE,
  FOREIGN KEY (recovered_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL,
  UNIQUE (queue_item_id)
);

CREATE TABLE IF NOT EXISTS microsoft_connection_health (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL DEFAULT 'startkleen',
  connection_status TEXT NOT NULL,
  runtime_ready INTEGER NOT NULL DEFAULT 0,
  vault_status TEXT NOT NULL,
  token_expires_at TEXT,
  subscription_total INTEGER NOT NULL DEFAULT 0,
  subscription_expiring INTEGER NOT NULL DEFAULT 0,
  queued_total INTEGER NOT NULL DEFAULT 0,
  failed_total INTEGER NOT NULL DEFAULT 0,
  conflict_total INTEGER NOT NULL DEFAULT 0,
  dead_letter_total INTEGER NOT NULL DEFAULT 0,
  overall_status TEXT NOT NULL,
  checked_by_user_id TEXT,
  checked_at TEXT NOT NULL,
  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  FOREIGN KEY (checked_by_user_id) REFERENCES organization_users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_ms_subscriptions_expiry ON microsoft_webhook_subscriptions(organization_id,status,expiration_at);
CREATE INDEX IF NOT EXISTS idx_ms_notifications_review ON microsoft_change_notifications(organization_id,review_status,received_at DESC);
CREATE INDEX IF NOT EXISTS idx_ms_conflicts_status ON microsoft_sync_conflicts(organization_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ms_dead_letters_status ON microsoft_dead_letters(organization_id,status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ms_health_checked ON microsoft_connection_health(organization_id,checked_at DESC);

CREATE TRIGGER IF NOT EXISTS trg_microsoft_failed_to_dead_letter
AFTER UPDATE OF sync_status,attempt_count ON microsoft_sync_queue
WHEN NEW.sync_status='Failed' AND NEW.attempt_count>=3
BEGIN
  INSERT INTO microsoft_dead_letters (id,organization_id,queue_item_id,service_key,source_title,attempt_count,last_error,status,created_at,updated_at)
  VALUES ('ms_dead_'||NEW.id,NEW.organization_id,NEW.id,NEW.target_service,NEW.source_title,NEW.attempt_count,NEW.error_message,'Open',datetime('now'),datetime('now'))
  ON CONFLICT(queue_item_id) DO UPDATE SET attempt_count=excluded.attempt_count,last_error=excluded.last_error,status='Open',updated_at=excluded.updated_at;
  UPDATE microsoft_sync_queue SET sync_status='Dead letter',updated_at=datetime('now') WHERE id=NEW.id;
END;
