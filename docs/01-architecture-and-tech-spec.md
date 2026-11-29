# 01. Personal Resume 系统架构与前后端开发技术文档

> **文档定位**：本文件是 `personal-resume` 项目的唯一权威工程设计规范，涵盖工程架构、数据库设计与用户隔离、模板写时复制机制、后端 API 契约、前端交互与状态设计、同构渲染与高保真 PDF 导出管线以及分阶段验收标准。开发 Agent 必须严格按本文档及配套协议文档实施。

---

## 1. 架构总览与核心设计原则

### 1.1 系统设计目标与原则

1. **单一协议事实源（Single Source of Truth）**：所有简历数据结构、模板协议结构均定义在共享包 `packages/protocol` 中（Zod Schema + TypeScript 类型 + JSON Schema），前后端与渲染器共享完全一致的类型与校验器。
2. **同构渲染零偏差（Pixel-Perfect Isomorphic Rendering）**：前端实时 A4 预览与后端 Playwright PDF 导出**共同调用 `packages/renderer`**，输入完全相同的 `(ResumeData, TemplateProtocol, RenderOptions)`，产出完全一致的自包含 HTML/CSS，彻底消除“预览好看、导出错位”问题。
3. **系统数据与用户数据物理隔离**：
   - **系统只读层**（提交 Git）：`seeds/` 目录下的预置模板 JSON、预置岗位标签字典、示例简历数据、数据库迁移 SQL。服务启动时幂等初始化到运行时只读层 `data/system/system.db`，业务 API 禁止写入。
   - **用户隔离层**（禁止提交 Git）：全局 `.gitignore` 屏蔽 `data/`。每位用户拥有完全独立的目录 `data/users/<user_id>/`，内含专属 SQLite 文件 `user.db` 与静态附件目录 `assets/`。
4. **模板写时复制（Copy-on-Write）**：用户直接编辑预置模板时，系统绝不修改预置数据，而是在该用户的 `user.db` 中生成一份包含完整协议数据的覆写副本，并保留回溯/重置至预置原版的能力。
5. **不可变版本快照（Immutable Snapshot）**：每次生成的简历版本同时固化当时的「简历内容完整 JSON」+「模板协议完整 JSON」+「渲染语言与页面选项」，确保历史版本永久可追溯、可重现、可重新导出。

### 1.2 系统高层架构图

```mermaid
flowchart TB
    subgraph Client["前端 SPA (apps/web: React + Vite + Tailwind)"]
        UI_User["本地用户切换器 (X-User-Id)"]
        UI_Profile["基础信息表单工作台 (Master Profile)"]
        UI_Template["模板广场 & 双模式定制器"]
        UI_Studio["简历生成 / 派生微调 / A4 实时预览工作台"]
        UI_Version["版本历史追溯 / Diff / 导出中心"]
    end

    subgraph Shared["Monorepo 共享核心包"]
        PKG_Proto["packages/protocol\n(Zod Schema + TS Types + Validator)"]
        PKG_Render["packages/renderer\n(Declarative DSL 渲染器 + Handlebars 安全引擎 + CSS Scoper)"]
    end

    subgraph Server["后端服务 (apps/server: Fastify + TypeScript)"]
        MW_User["UserContext 中间件\n(校验 X-User-Id & 懒加载用户连接池)"]
        API_Services["REST API 服务层\n(Users / Profile / Templates / Resumes / Versions / Export)"]
        Seed_Sync["启动幂等同步器\n(seeds/ -> data/system/system.db)"]
        PDF_Engine["Playwright Chromium 渲染池\n(高保真 ATS PDF 导出)"]
    end

    subgraph Storage["存储层 (Git 边界严格隔离)"]
        Git_Seeds["seeds/ (✅ 提交 Git)\n预置模板 / 标签字典 / 示例数据"]
        Sys_DB["data/system/system.db (🚫 gitignore, 运行期只读)"]
        Reg_DB["data/users/registry.db (🚫 gitignore, 本地用户索引)"]
        User_DB["data/users/<user_id>/user.db + assets/ (🚫 gitignore, 用户物理隔离)"]
    end

    Client <-->|"HTTP JSON + X-User-Id"| Server
    UI_Studio --> PKG_Render
    UI_Template --> PKG_Render
    Client --> PKG_Proto
    Server --> PKG_Proto
    PDF_Engine --> PKG_Render
    Git_Seeds -->|"启动一次性幂等初始化"| Seed_Sync --> Sys_DB
    API_Services -->|"只读查询"| Sys_DB
    API_Services --> Reg_DB
    MW_User --> User_DB
    API_Services --> User_DB
```

---

## 2. 技术栈精确选型与 Monorepo 结构

### 2.1 技术栈清单

| 层级                | 技术选型                                                                        | 版本要求                             | 选型理由                                                                         |
| :------------------ | :------------------------------------------------------------------------------ | :----------------------------------- | :------------------------------------------------------------------------------- |
| **包管理 & 构建**   | `pnpm` (Workspace) + `TypeScript`                                               | pnpm 9.x, Node.js >= 20 LTS, TS 5.6+ | 原生 Monorepo 依赖共享，严格类型检查                                             |
| **共享协议包**      | `zod` + `zod-to-json-schema`                                                    | Zod 3.23+                            | 运行时校验与编译期类型推导合一，可校验用户导入模板/简历                          |
| **同构渲染引擎**    | `handlebars` + `marked` + `isomorphic-dompurify`                                | 最新稳定版                           | 支持声明式 DSL 转 HTML 与受限 Handlebars 模板编译，前后端共用且防 XSS            |
| **前端框架**        | `React` + `Vite` + `React Router`                                               | React 18.3+, Vite 6.x, Router v6/v7  | 极速 HMR，生态稳定，最适合可视化表单与实时预览                                   |
| **前端样式与组件**  | `Tailwind CSS` + `lucide-react` + `@dnd-kit/core` + `@dnd-kit/sortable`         | Tailwind 3.4+/4.x                    | 现代高颜值工作台 UI，支持经历条目与模块拖拽排序                                  |
| **前端表单与状态**  | `react-hook-form` + `@hookform/resolvers` + `zustand` + `@tanstack/react-query` | 最新稳定版                           | 复杂动态表单高性能编辑，清晰区分服务端缓存与本地编辑器状态                       |
| **前端代码编辑器**  | `@monaco-editor/react` 或 `@uiw/react-codemirror`（推荐 CodeMirror 6）          | CodeMirror 6                         | 模板定制器内编辑 JSON / Handlebars / CSS，包体积更轻、支持 JSON 语法提示         |
| **国际化 (i18n)**   | `i18next` + `react-i18next`                                                     | 最新稳定版                           | 界面与简历默认文案一键中/英切换                                                  |
| **后端框架**        | `Fastify` + `@fastify/cors` + `@fastify/multipart` + `@fastify/static`          | Fastify 5.x                          | 高性能 TypeScript 后端框架，插件体系干净                                         |
| **数据库引擎**      | `better-sqlite3`                                                                | 11.x                                 | 同步零开销嵌入式 SQLite，完美契合每用户独立 `.db` 文件动态打开与 LRU 连接缓存    |
| **高保真 PDF 导出** | `playwright` (Chromium)                                                         | 最新稳定版                           | 所见即所得支持 CSS Grid/Flex/CJK 字体/分页控制，生成文字可选中（ATS 友好）的 PDF |
| **测试工具**        | `vitest` + `supertest` (或 Fastify `inject`)                                    | Vitest 2.x                           | 单元测试协议校验、CoW 合并、渲染输出与 API 隔离性                                |

### 2.2 Monorepo 实际目录结构与 Workspace 包映射

仓库使用 `pnpm-workspace.yaml` 管理 `packages/*` 与 `apps/*` 四个正式包：

- `@personal-resume/protocol`（[packages/protocol](../packages/protocol/README.md)）
- `@personal-resume/renderer`（[packages/renderer](../packages/renderer/README.md)）
- `@personal-resume/server`（[apps/server](../apps/server/README.md)）
- `@personal-resume/web`（[apps/web](../apps/web/README.md)）

```text
personal-resume/
├── .editorconfig                       # 统一编码与缩进规范
├── .env.example                        # 环境变量默认值模板（✅ 提交 Git）
├── .gitignore                          # 严格屏蔽 data/、.env 与 *.db*
├── .npmrc                              # pnpm peer 依赖配置
├── .prettierrc.json                    # 代码格式化统一规则
├── .prettierignore
├── AGENTS.md                           # 开发 Agent 交接入口与架构红线
├── package.json                        # Root workspace scripts (dev, build, test, format, typecheck)
├── pnpm-workspace.yaml                 # packages/*, apps/*
├── tsconfig.base.json                  # 严格 TypeScript 公共基线配置
├── README.md                           # 仓库总览与相对路径导航
├── docs/                               # 本架构、协议、测试与工程规范文档（✅ 提交 Git）
│   ├── 01-architecture-and-tech-spec.md
│   ├── 02-resume-data-protocol.md
│   ├── 03-template-protocol-standard.md
│   ├── 04-preset-templates-and-tags-spec.md
│   ├── 05-testing-standard-and-case-spec.md
│   └── 06-engineering-standards.md
├── schemas/                            # 标准 JSON Schema（✅ 提交 Git）
│   ├── resume-data.v1.schema.json
│   └── template-protocol.v1.schema.json
├── tests/                              # 跨包测试用例文档、共享夹具与 Playwright E2E（✅ 提交 Git）
│   ├── README.md
│   ├── cases/
│   │   └── core-acceptance-cases.md    # P0/P1 核心验收用例矩阵
│   ├── fixtures/                       # 共享合法/非法/XSS 测试夹具
│   └── e2e/                            # 全栈端到端 Playwright 测试
├── seeds/                              # 系统只读初始化种子数据（✅ 提交 Git，禁止用户编辑）
│   ├── README.md
│   ├── manifest.json                   # 种子清单与版本号（seedVersion: "1.0.0"）
│   ├── tags.json                       # 预置三维岗位标签字典（Phase 3 填充）
│   ├── demo-profile.zh.json            # 中文示例基础信息（Phase 3 填充）
│   ├── demo-profile.en.json            # 英文示例基础信息（Phase 3 填充）
│   └── templates/                      # 6 套预置精美模板 JSON（Phase 3 填充）
│       ├── tech-modern-clean.json
│       ├── tech-sidebar-pro.json
│       ├── product-executive.json
│       ├── creative-editorial.json
│       ├── finance-classic-ats.json
│       └── academic-campus-fresh.json
├── packages/
│   ├── protocol/                       # @personal-resume/protocol（共享数据协议与校验包）
│   │   ├── README.md
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── resume-schema.ts        # 简历数据 Zod Schema + TS 类型
│   │       ├── template-schema.ts      # 双模式模板协议 Zod Schema + TS 类型
│   │       ├── tag-schema.ts           # 标签体系类型
│   │       ├── i18n-labels.ts          # 中英默认区块标题与字段标签字典
│   │       └── validators.ts           # 结构化错误输出校验工具 + 安全 CSS/HTML 检查
│   └── renderer/                       # @personal-resume/renderer（同构简历渲染引擎）
│       ├── README.md
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts                # 统一入口 renderResumeHtml(resume, template, options)
│           ├── document-shell.ts       # 完整自包含 HTML5 文档壳（含 @page 与打印样式）
│           ├── declarative/            # 声明式 JSON DSL 渲染管线
│           │   ├── css-generator.ts    # Design Tokens -> Scoped CSS Variables & Print Rules
│           │   ├── layout-engine.ts    # 单栏/双栏/顶部横幅等布局骨架拼装
│           │   ├── header-renderer.ts  # 5 种页眉变体渲染
│           │   ├── section-renderers.ts# 内置模块与 4 种通用自定义模块渲染
│           │   └── markdown.ts         # 安全的行内/列表 Markdown 渲染
│           └── custom-html/            # 高阶 Handlebars + Scoped CSS 渲染管线
│               ├── helpers.ts          # 标准内置 Handlebars Helpers
│               ├── compiler.ts         # 受限沙箱编译（禁原型访问）
│               └── sanitizer.ts        # DOMPurify HTML 清洗 + Scoped CSS 封装
├── apps/
│   ├── server/                         # @personal-resume/server（Fastify 后端服务）
│   │   ├── README.md
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── public/fonts/               # 可选离线 CJK 字体存放目录
│   │   └── src/
│   │       ├── index.ts                # 启动入口（先执行种子同步，再监听 HTTP）
│   │       ├── config.ts               # 端口、DATA_DIR、PLAYWRIGHT 配置
│   │       ├── db/
│   │       │   ├── paths.ts            # 严格用户路径解析与防路径穿越守卫
│   │       │   ├── migrations/
│   │       │   │   ├── system/         # system.db 迁移 SQL
│   │       │   │   ├── registry/       # registry.db 迁移 SQL
│   │       │   │   └── user/           # user.db 迁移 SQL
│   │       │   ├── system-db.ts        # 系统只读库管理与启动幂等初始化
│   │       │   ├── registry-db.ts      # 本地用户索引库管理
│   │       │   └── user-db-pool.ts     # 每用户独立 SQLite 连接池（LRU 缓存）
│   │       ├── plugins/
│   │       │   └── user-context.ts     # 校验 X-User-Id 并挂载 req.userDb
│   │       ├── services/
│   │       │   ├── user.service.ts
│   │       │   ├── profile.service.ts
│   │       │   ├── template.service.ts # 含系统+用户模板合并 & Copy-on-Write 核心逻辑
│   │       │   ├── tag.service.ts
│   │       │   ├── resume.service.ts   # 派生草稿管理 & 基础信息差异同步
│   │       │   ├── version.service.ts  # 不可变版本快照创建、追溯、Diff、回滚
│   │       │   ├── asset.service.ts    # 用户头像等本地附件读写
│   │       │   └── pdf.service.ts      # Playwright 无头浏览器单例池与 PDF 生成
│   │       └── routes/
│   │           ├── users.routes.ts
│   │           ├── profile.routes.ts
│   │           ├── tags.routes.ts
│   │           ├── templates.routes.ts
│   │           ├── resumes.routes.ts
│   │           ├── versions.routes.ts
│   │           └── assets.routes.ts
│   └── web/                            # @personal-resume/web（React + Vite 前端应用）
│       ├── README.md
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── main.tsx
│           ├── App.tsx
│           ├── i18n/                   # zh-CN / en-US 界面文案
│           ├── api/                    # API 客户端（自动注入 X-User-Id）
│           ├── stores/                 # Zustand (userStore, studioStore)
│           ├── components/             # 通用 UI、A4 预览画布、用户切换弹窗等
│           └── pages/
│               ├── OnboardingPage.tsx  # 首次进入选择或创建本地用户
│               ├── ProfilePage.tsx     # 基础信息留档编辑器（含自定义区块）
│               ├── TemplatesPage.tsx   # 模板广场（多标签筛选）
│               ├── TemplateEditorPage.tsx # 模板可视化微调 + JSON/HTML 代码编辑器
│               ├── ResumesPage.tsx     # 我的简历列表（不同岗位投递草稿）
│               ├── StudioPage.tsx      # 简历生成、派生微调与实时 A4 预览工作台
│               └── VersionsPage.tsx    # 版本历史时间轴、快照预览、Diff 与导出
└── data/                               # 🚫 运行时自动生成，严格 .gitignore，永不提交 Git
    ├── system/
    │   └── system.db                   # 启动时由 seeds/ 初始化的只读系统库
    └── users/
        ├── registry.db                 # 本地用户注册索引
        └── <user_id>/                  # 每位用户的物理隔离根目录
            ├── user.db                 # 该用户专属 SQLite 数据库
            └── assets/                 # 该用户上传的证件照头像等静态资源
```

---

## 3. 用户隔离、SQLite 分库与 Copy-on-Write 核心设计

### 3.1 Git 安全边界规则（强制要求）

| 目录 / 文件                        | 是否提交 Git | 可写权限                                               | 生命周期                                          |
| :--------------------------------- | :----------: | :----------------------------------------------------- | :------------------------------------------------ |
| `seeds/**`                         | **✅ 提交**  | 开发者维护，运行期严格只读                             | 仓库自带，所有人拉取代码即具备全套预置模板与标签  |
| `apps/server/src/db/migrations/**` | **✅ 提交**  | 开发者维护，运行期只读                                 | 数据库元信息与表结构版本演进                      |
| `data/system/system.db`            | **🚫 禁止**  | 仅启动初始化脚本可写，API 阶段以 `readonly: true` 打开 | 服务启动时按 `seeds/manifest.json` 校验并幂等同步 |
| `data/users/registry.db`           | **🚫 禁止**  | 后端用户管理服务读写                                   | 首次启动自动创建，记录本机有哪些隔离用户          |
| `data/users/<user_id>/user.db`     | **🚫 禁止**  | 仅当请求 `X-User-Id == <user_id>` 时可读写             | 创建用户时初始化建表，完全物理隔离                |
| `data/users/<user_id>/assets/*`    | **🚫 禁止**  | 仅属主用户可读写/访问                                  | 存储用户上传的头像图片等                          |

### 3.2 本地多用户切换与安全守卫

- **用户标识规范**：用户创建时输入显示名（`displayName`，如 `张三`）和可选英文 ID（或系统自动生成安全 slug，如 `u_a8f3k9m2` 或 `zhangsan`）。
- **严格校验正则**：所有接收 `user_id` 的位置（URL 参数、`X-User-Id` Header、用户创建接口）必须通过正则：
  ```ts
  const USER_ID_REGEX = /^[a-z0-9][a-z0-9_-]{1,38}[a-z0-9]$/;
  ```
  且严禁保留字：`_system`、`system`、`registry`、`default`、`shared`、`..`。
- **路径穿越物理防护**：解析用户目录时必须断言：
  ```ts
  const resolved = path.resolve(USERS_ROOT_DIR, userId);
  if (!resolved.startsWith(path.resolve(USERS_ROOT_DIR) + path.sep)) {
    throw new ForbiddenError('INVALID_USER_PATH');
  }
  ```
- **前端切换体验**：页面顶部导航栏常驻「当前用户切换器」，展示当前用户名称与独立数据库标识。切换用户时，前端更新 `localStorage.activeUserId`，清空 React Query 缓存与本地编辑器草稿状态，并立即拉取新用户数据；首次进入本机且无任何用户时，引导至 `OnboardingPage` 创建第一个本地用户（可一键勾选「导入一份示例基础信息用于体验」）。

### 3.3 完整 SQLite 表结构 DDL

所有 SQLite 连接打开时必须执行：

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
```

#### A. 系统库：`data/system/system.db`（启动同步，运行期只读）

```sql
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
```

#### B. 本地用户索引库：`data/users/registry.db`

```sql
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,                -- 合法 slug，对应目录 data/users/<id>/
  display_name TEXT NOT NULL,         -- 用户昵称
  avatar_color TEXT NOT NULL,         -- 头像背景色，用于切换器视觉区分
  preferred_locale TEXT NOT NULL DEFAULT 'zh-CN' CHECK (preferred_locale IN ('zh-CN', 'en-US')),
  created_at TEXT NOT NULL,
  last_active_at TEXT NOT NULL
);
```

#### C. 用户隔离库：`data/users/<user_id>/user.db`

```sql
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
```

### 3.4 启动初始化与 Copy-on-Write 模板合并算法（核心规范）

#### 1. 启动一次性幂等初始化（`system-db.ts`）

服务启动、开始监听端口之前必须同步执行：

1. 确保 `data/system/` 与 `data/users/` 目录存在。
2. 以读写模式临时打开 `data/system/system.db`，建表。
3. 读取 `seeds/tags.json` 与 `seeds/templates/*.json`，对每份模板用 `packages/protocol` 执行严格校验（若种子文件非法则**立即中止启动并报错**，防止脏数据上线）。
4. 在单个事务中以 `UPSERT` 同步 `system_tags`、`system_templates`、`system_template_tags`，并清理已从 `seeds/` 移除的过时系统记录。
5. 关闭读写句柄，随后以 `readonly: true` 重新打开全局只读连接供运行期所有 API 查询。

#### 2. 模板读取合并规则（Effective Template Resolution）

当用户请求模板列表 `GET /api/templates` 或单条模板 `GET /api/templates/:id` 时：

1. 读取 `system_templates`（附带 `system_template_tags`）和当前用户的 `user_templates`。
2. 构建以 `origin_template_id` 为键的 `overrideMap`（仅限 `override_mode = 'override'`）。
3. 遍历每条系统预置模板 `sysTpl`：
   - 若 `overrideMap.has(sysTpl.id)`：返回用户库中的完整覆写记录 `userTpl`，并附加元字段：
     - `effectiveId`: `sysTpl.id`（保持 ID 稳定，不破坏已引用该模板的草稿）
     - `source`: `'user-override'`
     - `originTemplateId`: `sysTpl.id`
     - `canEdit`: `true`
     - `canDelete`: `false`（不可删除预置条目，但 `canResetToPreset: true`）
   - 否则：返回系统预置记录 `sysTpl`，附加元字段：
     - `effectiveId`: `sysTpl.id`
     - `source`: `'system'`
     - `originTemplateId`: `null`
     - `canEdit`: `true`（编辑时自动触发 CoW 生成用户副本）
     - `canResetToPreset`: `false`
     - `canDelete`: `false`
4. 追加用户库中 `override_mode IN ('fork', 'custom')` 的所有模板，附加元字段：
   - `effectiveId`: `userTpl.id`
   - `source`: `'user-custom'`
   - `canEdit`: `true`
   - `canResetToPreset`: `false`
   - `canDelete`: `true`

#### 3. 模板写入触发 Copy-on-Write 规则（`PUT /api/templates/:id`）

1. 首先使用 `TemplateProtocolSchema.safeParse(body.definition)` 校验完整协议（不通过直接返回 `400 VALIDATION_ERROR`）。
2. 检查 `:id` 是否存在于 `system_templates`：
   - **情况 A（目标为预置模板）**：绝不写入 `system.db`！在 `user.db.user_templates` 中对 `origin_template_id = :id AND override_mode = 'override'` 执行 `UPSERT`，写入用户修改后的**完整** `definition_json` 与 `tags_json`（基于预置模板完整数据合并后的全量协议，而非补丁），返回 `source: 'user-override'`。
   - **情况 B（目标为用户自建/Fork 模板）**：直接更新 `user.db.user_templates` 中对应 `id = :id` 的记录。
   - **情况 C（都不存在）**：返回 `404 TEMPLATE_NOT_FOUND`。
3. **重置预置模板（`POST /api/templates/:id/reset`）**：仅删除 `user.db.user_templates` 中 `origin_template_id = :id AND override_mode = 'override'` 的行，并立即返回 `system.db` 中的原始预置模板。

---

## 4. 后端 RESTful API 完整契约

### 4.1 通用协议规范

- **Base URL**：`/api/v1`
- **用户隔离 Header**：除 `/api/v1/users/**` 与 `/api/v1/health` 外，**所有接口必须携带 `X-User-Id: <user_id>`**。缺失或用户不存在返回 `401 USER_CONTEXT_REQUIRED` 或 `404 USER_NOT_FOUND`。
- **统一响应信封**：
  - 成功：`{ "ok": true, "data": <T> }`
  - 失败：`{ "ok": false, "error": { "code": "ERROR_CODE", "message": "可读中文/英文说明", "details": <可选校验详情数组> } }`

### 4.2 全部 API 端点清单

#### A. 系统与本地多用户管理（无需 `X-User-Id`）

| Method   | Path                    | 说明                                                                                  | 请求体 / 查询参数                                                                                     | 响应 `data`                                      |
| :------- | :---------------------- | :------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------- | :----------------------------------------------- |
| `GET`    | `/api/v1/health`        | 健康检查与种子状态                                                                    | 无                                                                                                    | `{ status: "ok", seedVersion, playwrightReady }` |
| `GET`    | `/api/v1/users`         | 获取本机所有隔离用户列表                                                              | 无                                                                                                    | `UserSummary[]`（按 `last_active_at` 倒序）      |
| `POST`   | `/api/v1/users`         | 创建新本地隔离用户并初始化其 `user.db`                                                | `{ id?: string, displayName: string, preferredLocale?: 'zh-CN'\|'en-US', seedDemoProfile?: boolean }` | `UserSummary`                                    |
| `PATCH`  | `/api/v1/users/:userId` | 修改用户昵称/偏好语言                                                                 | `{ displayName?, preferredLocale?, avatarColor? }`                                                    | `UserSummary`                                    |
| `DELETE` | `/api/v1/users/:userId` | 删除本地用户（需显式确认参数 `?confirm=true`，关闭连接并删除 `data/users/<userId>/`） | `?confirm=true`                                                                                       | `{ deletedUserId }`                              |

#### B. 基础信息留档（Master Profile，需 `X-User-Id`）

| Method | Path                                          | 说明                                                       | 请求体 / 查询参数                                                     | 响应 `data`                                 |
| :----- | :-------------------------------------------- | :--------------------------------------------------------- | :-------------------------------------------------------------------- | :------------------------------------------ |
| `GET`  | `/api/v1/profile`                             | 获取当前用户基础信息留档                                   | 无                                                                    | `{ revision, updatedAt, data: ResumeData }` |
| `PUT`  | `/api/v1/profile`                             | 全量保存基础信息留档（通过 Zod 校验，自动 `revision + 1`） | `{ data: ResumeData, createArchive?: boolean, archiveNote?: string }` | `{ revision, updatedAt, data: ResumeData }` |
| `POST` | `/api/v1/profile/import-demo`                 | 一键填充中文或英文示例基础信息（覆盖前自动留档备份）       | `{ locale: 'zh-CN' \| 'en-US' }`                                      | `{ revision, data: ResumeData }`            |
| `POST` | `/api/v1/profile/import-json`                 | 从外部导出的 JSON 导入基础信息（严格 Schema 校验）         | `{ data: ResumeData }`                                                | `{ revision, data: ResumeData }`            |
| `GET`  | `/api/v1/profile/archives`                    | 查看基础信息历史留档列表                                   | 无                                                                    | `ProfileArchiveSummary[]`                   |
| `POST` | `/api/v1/profile/archives/:archiveId/restore` | 从指定留档恢复基础信息                                     | 无                                                                    | `{ revision, data: ResumeData }`            |

#### C. 岗位标签管理（需 `X-User-Id`）

| Method   | Path                  | 说明                                                              | 请求体 / 查询参数                      | 响应 `data`                                    |
| :------- | :-------------------- | :---------------------------------------------------------------- | :------------------------------------- | :--------------------------------------------- |
| `GET`    | `/api/v1/tags`        | 获取合并后的标签列表（系统预置标签 + 当前用户自定义标签）         | `?category=role\|style\|stage`         | `TagItem[]`（含 `source: 'system' \| 'user'`） |
| `POST`   | `/api/v1/tags`        | 创建用户自定义岗位/风格标签                                       | `{ category, nameZh, nameEn, color? }` | `TagItem`                                      |
| `DELETE` | `/api/v1/tags/:tagId` | 删除用户自定义标签（系统标签返回 `403 SYSTEM_RESOURCE_READONLY`） | 无                                     | `{ deletedTagId }`                             |

#### D. 简历模板管理（含 CoW 与协议校验，需 `X-User-Id`）

| Method   | Path                          | 说明                                                                            | 请求体 / 查询参数                                                                                           | 响应 `data`                                                           |
| :------- | :---------------------------- | :------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------- |
| `GET`    | `/api/v1/templates`           | 获取合并后的模板列表（支持按岗位标签多选交集/并集筛选、按模式/来源/关键字筛选） | `?tags=role:backend,style:minimal&match=any\|all&mode=declarative\|custom-html&source=all\|system\|user&q=` | `TemplateListItem[]`                                                  |
| `GET`    | `/api/v1/templates/:id`       | 获取单个模板完整协议详情（自动走 CoW 合并逻辑）                                 | `?includeOriginal=true`（可选同时返回预置原版用于对比）                                                     | `TemplateDetail`                                                      |
| `POST`   | `/api/v1/templates`           | 创建或导入全新自定义模板                                                        | `{ definition: TemplateProtocol, tagIds?: string[] }`                                                       | `TemplateDetail`                                                      |
| `PUT`    | `/api/v1/templates/:id`       | 更新模板（若为预置模板则自动触发 Copy-on-Write 写入用户库）                     | `{ definition: TemplateProtocol, tagIds?: string[] }`                                                       | `TemplateDetail`                                                      |
| `POST`   | `/api/v1/templates/:id/fork`  | 基于任意模板克隆一份新模板到当前用户库                                          | `{ nameZh?: string, nameEn?: string }`                                                                      | `TemplateDetail`                                                      |
| `POST`   | `/api/v1/templates/:id/reset` | 撤销用户对预置模板的覆写，恢复为系统预置原版                                    | 无                                                                                                          | `TemplateDetail`                                                      |
| `DELETE` | `/api/v1/templates/:id`       | 删除用户自建/Fork 模板（预置模板返回 `403`）                                    | 无                                                                                                          | `{ deletedId }`                                                       |
| `POST`   | `/api/v1/templates/validate`  | 在线校验任意模板协议 JSON（不入库，供编辑器/用户自测）                          | `{ definition: unknown }`                                                                                   | `{ valid: boolean, errors?: ValidationIssue[], warnings?: string[] }` |

#### E. 简历工作副本（派生微调与生成，需 `X-User-Id`）

| Method   | Path                               | 说明                                                             | 请求体 / 查询参数                                                                                        | 响应 `data`                                                                               |
| :------- | :--------------------------------- | :--------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------- |
| `GET`    | `/api/v1/resumes`                  | 获取当前用户所有简历工作副本列表                                 | 无                                                                                                       | `ResumeDocumentSummary[]`（含关联模板名、版本数、是否落后于基础信息 `isProfileOutdated`） |
| `POST`   | `/api/v1/resumes`                  | 新建简历工作副本（从当前 Master Profile 派生，或从指定版本派生） | `{ title, targetRole?, templateId, locale?, fromVersionId? }`                                            | `ResumeDocumentDetail`                                                                    |
| `GET`    | `/api/v1/resumes/:id`              | 获取简历工作副本完整数据（含当前绑定的完整模板定义）             | 无                                                                                                       | `ResumeDocumentDetail`                                                                    |
| `PUT`    | `/api/v1/resumes/:id`              | 保存简历微调内容、切换模板、切换语言或调整模块显隐排序           | `{ title?, targetRole?, templateId?, locale?, data?: ResumeData, includePageNumbers?: boolean \| null }` | `ResumeDocumentDetail`                                                                    |
| `POST`   | `/api/v1/resumes/:id/sync-profile` | 将 Master Profile 的最新改动同步到当前简历工作副本               | `{ strategy: 'overwrite-all' \| 'merge-sections', sections?: string[] }`                                 | `ResumeDocumentDetail`                                                                    |
| `DELETE` | `/api/v1/resumes/:id`              | 删除简历及其所有历史版本                                         | 无                                                                                                       | `{ deletedId }`                                                                           |
| `POST`   | `/api/v1/resumes/:id/export/pdf`   | 直接导出当前工作副本的高保真 PDF                                 | `{ scale?, includePageNumbers? }`                                                                        | `application/pdf` 二进制流（`Content-Disposition: attachment`）                           |

草稿的 `includePageNumbers` 为 `null` 时使用模板页码设置。局部同步保留其余模块的内容，并在仍有模块未同步到当前基础信息修订时保留更新提示。

#### F. 简历版本管理与历史追溯（需 `X-User-Id`）

| Method   | Path                                      | 说明                                                              | 请求体 / 查询参数                                                      | 响应 `data`                                         |
| :------- | :---------------------------------------- | :---------------------------------------------------------------- | :--------------------------------------------------------------------- | :-------------------------------------------------- |
| `GET`    | `/api/v1/resumes/:id/versions`            | 获取某简历的全部不可变历史版本列表                                | 无                                                                     | `ResumeVersionSummary[]`（按 `versionNumber` 倒序） |
| `POST`   | `/api/v1/resumes/:id/versions`            | **固化/发布新版本**：冻结当前简历内容快照 + 当前模板完整协议快照  | `{ versionLabel?: string, note?: string }`                             | `ResumeVersionDetail`                               |
| `GET`    | `/api/v1/versions/:versionId`             | 查看指定版本的完整快照（含 `dataSnapshot` 与 `templateSnapshot`） | 无                                                                     | `ResumeVersionDetail`                               |
| `GET`    | `/api/v1/versions/diff`                   | 对比两个版本的结构化差异（模块增删、字段变更、模板变更）          | `?from=<versionIdA>&to=<versionIdB>`                                   | `VersionDiffReport`                                 |
| `POST`   | `/api/v1/versions/:versionId/restore`     | 将指定历史版本回滚覆写到所属草稿，或派生为一份新草稿              | `{ mode: 'overwrite-draft' \| 'create-new-draft', newTitle?: string }` | `ResumeDocumentDetail`                              |
| `POST`   | `/api/v1/versions/:versionId/export/pdf`  | **严格使用该版本的冻结快照**导出高保真 PDF                        | 无                                                                     | `application/pdf` 二进制流                          |
| `GET`    | `/api/v1/versions/:versionId/export/json` | 导出该版本的完整快照 JSON（含简历数据与模板协议，支持备份迁移）   | 无                                                                     | `application/json` 附件下载                         |
| `DELETE` | `/api/v1/versions/:versionId`             | 删除指定历史版本                                                  | 无                                                                     | `{ deletedVersionId }`                              |

#### G. 用户静态资源（头像上传，需 `X-User-Id`）

| Method | Path                              | 说明                                                                   | 请求体 / 约束                                                                   | 响应                                                    |
| :----- | :-------------------------------- | :--------------------------------------------------------------------- | :------------------------------------------------------------------------------ | :------------------------------------------------------ |
| `POST` | `/api/v1/assets/avatar`           | 上传用户证件照头像                                                     | `multipart/form-data`，仅允许 `image/png`, `image/jpeg`, `image/webp`，最大 5MB | `{ assetId, url: "/api/v1/assets/<userId>/<assetId>" }` |
| `GET`  | `/api/v1/assets/:userId/:assetId` | 读取用户头像资源（校验 `:userId` 合法性且仅读取该用户 `assets/` 目录） | 无                                                                              | 图片二进制流（`Cache-Control: private, max-age=86400`） |

---

## 5. 前端信息架构与核心页面交互规范

### 5.1 路由地图

| 路由路径                | 页面名称             | 核心职责                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| :---------------------- | :------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/onboarding`           | 本地用户引导页       | 本机无用户时自动跳转；创建第一个本地隔离工作区，可选一键载入中/英文示例基础信息                                                                                                                                                                                                                                                                                                                                                                          |
| `/profile`              | 基础信息工作台       | 左侧模块导航（支持拖拽排序与开关）+ 右侧结构化表单编辑器；支持自定义字段与自定义模块（4 种模板形态）；顶部提供「保存留档」「导入 JSON」「历史留档恢复」                                                                                                                                                                                                                                                                                                  |
| `/templates`            | 简历模板广场         | 顶部多维度岗位标签筛选栏（岗位方向 / 风格调性 / 求职阶段，支持多选筛选与搜索）+ 卡片网格实时微缩预览；支持标注 `系统预置` / `已个性化覆写` / `自建模板`；操作项：使用此模板创建简历、定制编辑、克隆、重置原版、导入自定义模板 JSON                                                                                                                                                                                                                       |
| `/templates/:id/edit`   | 模板双模式定制器     | 左栏：可视化配置面板（`declarative` 模式下可调色板、字体、字号、页边距、布局骨架、区块变体、岗位标签）+ 代码模式标签页（CodeMirror 编辑完整 JSON 协议，或 `custom-html` 模式下编辑 Handlebars + Scoped CSS，带实时 Zod 校验错误高亮）；右栏：使用当前用户真实基础信息（或示例数据）实时渲染的 A4 预览画布。若编辑预置模板，顶部明确提示「保存时将在您的个人库中生成独立覆写副本，不会影响系统预置模板」                                                  |
| `/resumes`              | 我的简历管理页       | 展示用户所有投递项目草稿卡片（含目标岗位、当前模板、已发布版本数、基础信息同步提醒徽章）；支持一键新建、复制、进入预览工作台、查看版本历史                                                                                                                                                                                                                                                                                                               |
| `/resumes/:id/studio`   | 简历生成与预览工作台 | **核心高频页面**：三段式/双栏可折叠布局。<br>• **左侧控制区（Tab 切换）**：①「内容派生微调」（勾选显隐某段经历、拖拽调序、局部改写文案，带「同步基础信息更新」按钮）②「一键换肤选模板」（按岗位标签筛选模板，点击即时无刷新切换渲染）③「语言与页面设置」（中/英切换、页码开关）<br>• **右侧 A4 预览区**：等比例缩放画布（支持 50%~150% 缩放、适合宽度、分页虚线指示）、顶部快捷栏含「**发布留档为新版本**」「导出高保真 PDF」「浏览器打印」「导出 JSON」 |
| `/resumes/:id/versions` | 版本追溯与导出中心   | 左侧垂直版本时间轴（展示 `vN`、标签、备注、模板名、创建时间）；右侧支持切换「历史快照精确预览」（使用冻结的 `dataSnapshot + templateSnapshot` 渲染）与「版本对比 Diff」（可视化高亮两个版本间的文案/模块/模板差异）；操作：导出此版本 PDF、导出此版本 JSON、回滚到当前草稿、基于此版本派生新简历                                                                                                                                                         |

### 5.2 前端关键体验细节要求

1. **顶部全局导航栏**：
   - Logo + 主导航（`基础信息` / `模板广场` / `我的简历`）。
   - 右侧工具区：`中 / EN` 界面语言切换器 + **本地用户切换器下拉菜单**（展示当前用户、一键切换其他本机用户、新建本地用户）。
2. **自定义字段与自定义模块交互**：
   - 基本信息区域内置常见字段外，提供「+ 添加自定义信息项（键值对，如：政治面貌 / 期望薪资 / 开源主页 / 签证状态）」。
   - 侧边栏底部提供「+ 新增自定义模块」，弹窗选择模块名称与 4 种数据结构形态之一（详见 [02-resume-data-protocol.md](./02-resume-data-protocol.md#38-customsections用户自定义模块--核心扩展能力)）：`timeline（经历型）`、`list（要点列表型）`、`tags（标签分组型）`、`richtext（Markdown 文本型）`。
3. **预览沙箱隔离**：
   - 前端 A4 预览画布统一使用 `<iframe srcDoc={renderedHtml} sandbox="allow-same-origin" />`（**严禁 `allow-scripts`**），既彻底隔离模板自定义 CSS 防止污染宿主 Tailwind 样式，又彻底阻断任何脚本执行风险！
   - 当用户通过 `declarative` 可视化面板或微调表单编辑时，使用 `150ms` debounce 触发 `renderResumeHtml` 更新预览，保证输入零卡顿。
4. **模板协议说明入口**：
   - 在模板广场的「导入/新建自定义模板」弹窗及模板编辑器右上角，提供「查看模板协议标准文档」抽屉/链接，并附带一键复制标准 JSON 范例和「复制给 AI 的模板生成 Prompt」按钮，极大降低用户自助定制门槛。

---

## 6. 同构渲染引擎与高保真 PDF 导出管线

### 6.1 `packages/renderer` 渲染契约

```ts
export interface RenderOptions {
  locale: 'zh-CN' | 'en-US';
  assetBaseUrl?: string; // 前端为 ''，后端 Playwright 渲染时为 'http://127.0.0.1:<port>' 或内联 data URI
  showPageBreakGuides?: boolean; // 仅前端预览画布开启 A4 分页参考虚线，导出 PDF 时强制 false
  includePageNumbers?: boolean; // 是否显示页脚页码
}

export interface RenderResult {
  html: string; // 完整自包含 <!DOCTYPE html>...</html> 文档
  warnings: string[]; // 渲染过程中的非致命告警（如未知自定义字段降级提示）
}

export function renderResumeHtml(
  resume: ResumeData,
  template: TemplateProtocol,
  options: RenderOptions,
): RenderResult;
```

### 6.2 后端 Playwright 高保真 PDF 导出设计（`pdf.service.ts`）

1. **浏览器实例复用**：维护单个常驻 `Browser` 实例（懒启动，闲置 10 分钟自动关闭以释放内存），每次导出创建独立轻量 `BrowserContext` + `Page`，导出完成即关闭 `Page/Context`。同时使用并发信号量（默认最大并发 `2`）防止高负载内存飙升。
2. **资源加载零外网依赖**：
   - 若简历中包含用户头像（`/api/v1/assets/<userId>/<assetId>`），PDF 导出服务在渲染前直接从磁盘读取图片并转换为 `data:<mime>;base64,...` 内联注入 `ResumeData.basics.avatar`，确保 Playwright `page.setContent(html, { waitUntil: 'networkidle' })` 100% 离线毫秒级渲染且不走额外鉴权。
3. **中英文字体保真**：
   - 渲染器内置优雅的无衬线与衬线中英混排字体栈（如 `"Inter", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`），并支持用户在 `apps/server/public/fonts/` 可选放置离线 `woff2` 字体自动加载。
4. **PDF 打印参数（严格对齐模板 `page` 协议）**：
   ```ts
   const pdfBuffer = await page.pdf({
     format: template.page.size, // 'A4' | 'Letter'
     printBackground: true, // 必须 true，保留侧边栏/表头色块与徽章背景
     preferCSSPageSize: true, // 尊重模板 @page { size; margin; }
     displayHeaderFooter: false,
   });
   ```
5. **浏览器打印兜底**：
   - 若用户本机尚未安装 Playwright Chromium（`/api/v1/health` 返回 `playwrightReady: false`），前端导出按钮自动友好提示安装命令（`pnpm --filter @personal-resume/server exec playwright install chromium`），同时始终提供可用的「浏览器直接打印（`@media print` 隐藏宿主 UI 仅打印完整 A4 iframe）」作为无缝兜底方案。

---

## 7. 安全规范与校验边界

| 风险点                     | 防护措施                                                                                                                                                                                                                                                                                            |
| :------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **用户数据意外提交 Git**   | `.gitignore` 严格屏蔽 `data/` 与 `*.db*`；开发文档与测试脚本检查 `git status` 不含运行期数据                                                                                                                                                                                                        |
| **跨用户越权/路径穿越**    | `X-User-Id` 强正则校验 + `path.resolve` 前缀边界断言；资产路由校验路径只允许落在 `data/users/<userId>/assets/`                                                                                                                                                                                      |
| **自定义模板 XSS 注入**    | ① `custom-html` 编译关闭 Handlebars 原型属性访问（`allowProtoPropertiesByDefault: false`）② 渲染产物必经 `DOMPurify` 白名单清洗（剔除 `<script>`, `<iframe>`, `<object>`, `<embed>`, `on*`, `javascript:`）③ 前端预览 iframe 严禁 `allow-scripts` ④ 后端 Playwright 开启 `javaScriptEnabled: false` |
| **恶意 CSS 外链/样式逃逸** | `customCss` 校验禁止 `@import`、`expression(`、`behavior:` 及外部 `http(s)://` URL（仅允许安全颜色/排版属性与 `data:image/`），并由渲染器统一包裹在 `.resume-root` 作用域下                                                                                                                         |
| **预置系统模板遭破坏**     | `data/system/system.db` 运行期以 `readonly: true` 打开；所有修改预置模板的请求强制走 Copy-on-Write 写入 `user.db`                                                                                                                                                                                   |

---

## 8. 开发 Agent 分阶段实施与验收标准（Checklist）

开发 Agent 请按以下 5 个阶段依次交付并自测验收：

- **Phase 1：协议包实现（[@personal-resume/protocol](../packages/protocol/README.md)）**
  - [ ] 运行 `pnpm install` 验证 Monorepo 依赖就绪（根目录 `pnpm-workspace.yaml`、`tsconfig.base.json` 与四包 `package.json` 已预初始化）。
  - [ ] 完成 `packages/protocol` 全部 Zod Schema（与 [resume-data.v1.schema.json](../schemas/resume-data.v1.schema.json)、[template-protocol.v1.schema.json](../schemas/template-protocol.v1.schema.json) 100% 语义对齐）。
  - [ ] 单元测试覆盖合法/非法简历数据、双模式模板协议及恶意 CSS/HTML 拦截。
- **Phase 2：同构渲染引擎（[@personal-resume/renderer](../packages/renderer/README.md)）**
  - [ ] 实现 `declarative` 渲染管线（支持 5 种布局骨架、5 种页眉变体、6 种区块标题样式、5 种条目变体、4 种技能样式、4 种自定义模块类型、中英双语标签与日期格式化）。
  - [ ] 实现 `custom-html` Handlebars 安全渲染管线与全部标准 Helpers（详见 [03-template-protocol-standard.md](./03-template-protocol-standard.md)）。
  - [ ] 单元测试验证输出 HTML 自包含、含 `@page` 打印样式且已清洗任何 `<script>`/`onerror` 载荷。
- **Phase 3：种子数据与后端服务（[seeds/](../seeds/README.md) + [@personal-resume/server](../apps/server/README.md)）**
  - [ ] 按 [04-preset-templates-and-tags-spec.md](./04-preset-templates-and-tags-spec.md) 与 [seeds/manifest.json](../seeds/manifest.json) 完成 `seeds/tags.json`、6 套精美预置模板 JSON 与中/英示例基础信息 JSON。
  - [ ] 实现三库隔离管理（`system.db` 启动同步+只读打开、`registry.db`、`user.db` LRU 连接池）与全部 REST API。
  - [ ] 实现 Playwright 高保真 PDF 导出服务与头像内联机制。
  - [ ] 集成测试验证：**用户 A 与用户 B 数据完全物理隔离**、**修改预置模板触发 Copy-on-Write 且系统库保持原样**、**重置预置模板生效**、**不可变版本快照在基础信息与模板变更后导出内容完全不变**。
- **Phase 4：前端全功能工作台（[@personal-resume/web](../apps/web/README.md)）**
  - [ ] 完成用户引导与顶栏本地多用户切换器、中英双语切换。
  - [ ] 完成基础信息表单（含自定义字段、4 种自定义模块、头像上传、JSON 导入导出、历史留档恢复）。
  - [ ] 完成模板广场（多标签筛选、预置/覆写/自建标识、重置原版、导入自定义模板）与模板双模式定制器（可视化调参 + CodeMirror 代码编辑 + 实时预览）。
  - [ ] 完成简历生成与派生微调工作台（内容裁剪/局部改写/同步基础信息/实时换模板/A4 缩放与分页线/发布新版本/导出 PDF/浏览器打印）。
  - [ ] 完成版本历史时间轴、快照精确预览、双版本 Diff 对比、回滚/派生与历史版本导出。
- **Phase 5：全链路验收**
  - [ ] 参照 [05-testing-standard-and-case-spec.md](./05-testing-standard-and-case-spec.md) 与 [core-acceptance-cases.md](../tests/cases/core-acceptance-cases.md)，所有 P0/P1 用例 100% 自动化通过并满足覆盖率门禁。
  - [ ] 参照 [06-engineering-standards.md](./06-engineering-standards.md)，`pnpm typecheck`、`pnpm test`、`pnpm build` 与 `pnpm format:check` 全部通过。
  - [ ] 6 套预置模板在中、英文模式下视觉美观精致，导出 PDF 文本可选中（ATS 友好），无文字截断或错位。
  - [ ] 运行 `git status` 确认 `data/` 下无任何用户数据库文件被跟踪。
