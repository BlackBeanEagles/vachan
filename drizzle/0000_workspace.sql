CREATE TABLE workspaces (owner_id TEXT PRIMARY KEY, state_json TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1, updated_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE review_links (token_hash TEXT PRIMARY KEY, owner_id TEXT NOT NULL, case_id TEXT NOT NULL, case_revision INTEGER NOT NULL, expires_at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE usage_limits (owner_id TEXT NOT NULL, period TEXT NOT NULL, requests INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(owner_id, period));
