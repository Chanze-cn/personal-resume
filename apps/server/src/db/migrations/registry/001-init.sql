CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,                -- 合法 slug，对应目录 data/users/<id>/
  display_name TEXT NOT NULL,         -- 用户昵称
  avatar_color TEXT NOT NULL,         -- 头像背景色，用于切换器视觉区分
  preferred_locale TEXT NOT NULL DEFAULT 'zh-CN' CHECK (preferred_locale IN ('zh-CN', 'en-US')),
  created_at TEXT NOT NULL,
  last_active_at TEXT NOT NULL
);
