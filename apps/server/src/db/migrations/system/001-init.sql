CREATE TABLE IF NOT EXISTS system_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 预置岗位/风格标签字典
CREATE TABLE IF NOT EXISTS system_tags (
  id TEXT PRIMARY KEY,                -- 如 'role:backend', 'style:minimal'
  category TEXT NOT NULL CHECK (category IN ('role', 'style', 'stage')),
  name_zh TEXT NOT NULL,
  name_en TEXT NOT NULL,
  color TEXT NOT NULL,                -- 徽章色值，如 '#2563EB'
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- 预置简历模板（完整协议 JSON）
CREATE TABLE IF NOT EXISTS system_templates (
  id TEXT PRIMARY KEY,                -- 如 'tech-modern-clean'
  protocol_version TEXT NOT NULL,     -- 如 '1.0'
  mode TEXT NOT NULL CHECK (mode IN ('declarative', 'custom-html')),
  name_zh TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_zh TEXT NOT NULL,
  description_en TEXT NOT NULL,
  thumbnail_svg TEXT,                 -- 预置静态缩略图或留空由前端微型预览渲染
  definition_json TEXT NOT NULL,      -- 符合 TemplateProtocol v1.0 的完整 JSON
  sort_order INTEGER NOT NULL DEFAULT 0,
  seed_hash TEXT NOT NULL,            -- SHA-256，用于启动时判断是否需要同步更新
  updated_at TEXT NOT NULL
);

-- 预置模板与标签的多对多关联
CREATE TABLE IF NOT EXISTS system_template_tags (
  template_id TEXT NOT NULL REFERENCES system_templates(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES system_tags(id) ON DELETE CASCADE,
  PRIMARY KEY (template_id, tag_id)
);
CREATE INDEX IF NOT EXISTS idx_sys_tpl_tags_tag ON system_template_tags(tag_id);
