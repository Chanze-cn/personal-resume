CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL
);

-- 1. 基础信息留档（Master Profile，每用户 1 条核心记录 + 历史留档备份可选）
CREATE TABLE IF NOT EXISTS master_profiles (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  schema_version TEXT NOT NULL DEFAULT '1.0',
  data_json TEXT NOT NULL,            -- 符合 ResumeDataProtocol v1.0 的完整基础信息 JSON
  revision INTEGER NOT NULL DEFAULT 1,-- 乐观锁 & 用于检测简历草稿是否落后于基础信息
  updated_at TEXT NOT NULL
);

-- 基础信息留档快照（每次显式点击“留档备份”或重大修改前自动保留最近 20 份）
CREATE TABLE IF NOT EXISTS profile_archives (
  id TEXT PRIMARY KEY,
  profile_revision INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- 2. 用户自定义扩展标签（与 system_tags 合并展示，不可修改 system_tags）
CREATE TABLE IF NOT EXISTS user_tags (
  id TEXT PRIMARY KEY,                -- 以 'user:' 为前缀，避免与系统标签冲突
  category TEXT NOT NULL CHECK (category IN ('role', 'style', 'stage')),
  name_zh TEXT NOT NULL,
  name_en TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#64748B',
  created_at TEXT NOT NULL
);

-- 3. 用户自定义 & Copy-on-Write 派生模板表
CREATE TABLE IF NOT EXISTS user_templates (
  id TEXT PRIMARY KEY,                -- override 模式可与 origin_template_id 映射，fork/custom 为独立 UUID
  origin_template_id TEXT,            -- 来源预置模板 ID（若纯新建则为 NULL）
  override_mode TEXT NOT NULL CHECK (override_mode IN ('override', 'fork', 'custom')),
  protocol_version TEXT NOT NULL DEFAULT '1.0',
  mode TEXT NOT NULL CHECK (mode IN ('declarative', 'custom-html')),
  name_zh TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_zh TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  definition_json TEXT NOT NULL,      -- 完整的 TemplateProtocol v1.0 JSON（非 diff，确保完整自包含）
  tags_json TEXT NOT NULL DEFAULT '[]',-- JSON 数组，存 tag_id 列表（可混用系统标签与用户标签）
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
-- 保证同一用户对同一预置模板最多只有一条 override 覆写记录
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_tpl_origin_override
  ON user_templates(origin_template_id)
  WHERE override_mode = 'override';

-- 4. 简历工作副本 / 投递项目（从基础信息派生，支持针对目标岗位微调）
CREATE TABLE IF NOT EXISTS resume_documents (
  id TEXT PRIMARY KEY,                -- UUID
  title TEXT NOT NULL,                -- 如 "2026秋招-字节后端开发"
  target_role TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL DEFAULT 'zh-CN' CHECK (locale IN ('zh-CN', 'en-US')),
  template_id TEXT NOT NULL,          -- 当前选用的模板 ID（解析顺序：user_templates -> system_templates）
  data_json TEXT NOT NULL,            -- 派生后的简历内容（ResumeDataProtocol v1.0，可裁剪/改写）
  base_profile_revision INTEGER NOT NULL, -- 派生或上次同步时的 master_profile revision
  latest_version_number INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_resume_docs_updated ON resume_documents(updated_at DESC);

-- 5. 简历不可变历史版本（每次生成/发布版本永久固化快照）
CREATE TABLE IF NOT EXISTS resume_versions (
  id TEXT PRIMARY KEY,                -- UUID
  resume_id TEXT NOT NULL REFERENCES resume_documents(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,    -- 严格递增：1, 2, 3...
  version_label TEXT NOT NULL,        -- 如 "v1.0 - 初版" 或 "v2 - 突出高并发项目"
  note TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL CHECK (locale IN ('zh-CN', 'en-US')),
  template_id TEXT NOT NULL,
  template_name_snapshot TEXT NOT NULL,
  template_snapshot_json TEXT NOT NULL, -- 当时模板的完整协议 JSON 快照
  data_snapshot_json TEXT NOT NULL,     -- 当时简历内容的完整 JSON 快照
  content_hash TEXT NOT NULL,           -- SHA-256(data + template + locale)，可用于识别无变更
  created_at TEXT NOT NULL,
  UNIQUE(resume_id, version_number)
);
CREATE INDEX IF NOT EXISTS idx_resume_versions_resume ON resume_versions(resume_id, version_number DESC);

-- 6. 用户上传资产元数据（头像等）
CREATE TABLE IF NOT EXISTS user_assets (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,             -- 存储在 data/users/<user_id>/assets/<filename>
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
