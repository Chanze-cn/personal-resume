CREATE TABLE IF NOT EXISTS target_jds (
  id TEXT PRIMARY KEY,
  resume_id TEXT NOT NULL UNIQUE,
  company_name TEXT NOT NULL DEFAULT '',
  role_title TEXT NOT NULL DEFAULT '',
  raw_text TEXT NOT NULL,
  parsed_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (resume_id) REFERENCES resume_documents(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ai_proposals (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('profile', 'resume', 'template')),
  target_id TEXT NOT NULL,
  base_hash TEXT NOT NULL,
  patch_json TEXT NOT NULL,
  diff_json TEXT NOT NULL,
  rationale TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'applied', 'rejected')),
  created_at TEXT NOT NULL,
  resolved_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_ai_proposals_target_status
  ON ai_proposals(target_type, target_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS evidence_notes (
  id TEXT PRIMARY KEY,
  related_section TEXT NOT NULL,
  related_item_id TEXT,
  fact_summary TEXT NOT NULL,
  metric_source TEXT NOT NULL DEFAULT '',
  verified_by_user INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
