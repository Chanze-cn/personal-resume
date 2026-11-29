# 01. 真实代码库地图与 Spec/实现差异（L1）

> **重要**：本文件以**仓库当前真实落盘代码**为准。修改任何模块前先查此处，避免被 `docs/01` 中的早期规划目录误导。

---

## 1. Workspace 包依赖图

```mermaid
flowchart BT
    PROTO["@personal-resume/protocol\n(packages/protocol)\nZod Schema + TS Types + i18n + 安全正则"]
    RENDER["@personal-resume/renderer\n(packages/renderer)\n同构 HTML/CSS 渲染 + DOMPurify + 模板可渲染校验"]
    SERVER["@personal-resume/server\n(apps/server)\nFastify + better-sqlite3 三库 + Playwright PDF + SPA 托管"]
    WEB["@personal-resume/web\n(apps/web)\nReact + Vite + TanStack Query + Zustand + CodeMirror"]

    PROTO --> RENDER
    PROTO --> SERVER
    PROTO --> WEB
    RENDER --> SERVER
    RENDER --> WEB
```

> **构建顺序约束**：`apps/server` 与 `apps/web` 通过 workspace 引用 `packages/protocol` 与 `packages/renderer` 的 `dist/` 编译产物。改动任意 `packages/*` 后，运行 `pnpm build:shared`（已内置于 `pnpm dev`、`pnpm typecheck`、`pnpm test`）。

---

## 2. 真实源码逐文件职责表

### A. `@personal-resume/protocol` (`packages/protocol/src/`)

| 文件                 | 职责与核心导出                                                                                                          |
| :------------------- | :---------------------------------------------------------------------------------------------------------------------- |
| `index.ts`           | 统一 barrel 导出以下全部模块                                                                                            |
| `resume-schema.ts`   | `ResumeDataSchema`, `ResumeData`, `Locale`, `builtInSections`（10 个内置区块名）, 4 种 `customSections` 辨别联合 Schema |
| `template-schema.ts` | `TemplateProtocolSchema`, `TemplateProtocol`（`declarative` + `custom-html` 双模式严格校验）                            |
| `tag-schema.ts`      | `TagCategorySchema`（`role`/`style`/`stage`）, `TagSchema`, `Tag`                                                       |
| `i18n-labels.ts`     | `labels`（`zh-CN` / `en-US` 默认区块标题与日期/字段文案字典）                                                           |
| `validators.ts`      | `isSafeCss`, `isSafeHtmlTemplate`, `validateResumeData`, `validateTemplate`, `ValidationIssue`                          |
| `protocol.test.ts`   | 协议与安全校验单测                                                                                                      |

### B. `@personal-resume/renderer` (`packages/renderer/src/`)

| 文件               | 职责与核心导出                                                                                                                                                               |
| :----------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.ts`         | `renderResumeHtml(resume, template, options)`, `RenderOptions`, `RenderResult`, `RenderFont`, 重导出 `validateRenderableTemplate`                                            |
| `content.ts`       | `resolveSections`（区块显隐与排序解析）, `visibleItems`, `formatDate`, `dateRange`, `markdown`（Marked 安全转 HTML）, `sanitize`（DOMPurify 清洗）, `escape`, `skillPercent` |
| `declarative.ts`   | `renderDeclarative`, `renderSection`（5 种布局骨架、5 种页眉、6 种标题、5 种条目、4 种技能样式、4 种自定义模块渲染）                                                         |
| `custom-html.ts`   | `renderCustom`（Handlebars 沙箱编译 + 11 个内置 Helpers + DOMPurify）, `scopeCss`（强制前缀 `.resume-root` 的 CSS 作用域器）                                                 |
| `styles.ts`        | `documentCss`（Design Tokens → CSS 变量、`@page` 打印规则、分页参考线、本地字体 `@font-face` 注入）                                                                          |
| `validation.ts`    | `validateRenderableTemplate`（串联 `validateTemplate` + `Handlebars.precompile` + `scopeCss` 校验，前后端与种子加载共用）                                                    |
| `renderer.test.ts` | 渲染器、自定义模块与 XSS 清洗单测                                                                                                                                            |

### C. `@personal-resume/server` (`apps/server/src/`)

| 文件              | 职责与核心导出                                                                                                                                                                                            |
| :---------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.ts`        | CLI 启动入口：解析 `--web` 决定是否托管 `apps/web/dist/`，监听 `127.0.0.1`（默认 `--web` 为 `5173`，纯 API 为 `3001`）并处理 `SIGINT`/`SIGTERM`                                                           |
| `app.ts`          | `createApp(config)`：Fastify 实例组装、CORS（仅限 localhost/127.0.0.1）、Multipart(5MB)、PII 脱敏 `onResponse` 日志、全局错误信封、`X-User-Id` `preHandler` 与全部 `/api/v1/*` 路由                       |
| `web.ts`          | `serveWeb(app, directory)`：静态白名单托管 `apps/web/dist/assets/*` 与显式列举的 SPA 前端路由                                                                                                             |
| `pdf.ts`          | `pdfService(fonts)`（Playwright Chromium 复用池 + 并发限制 + 空闲回收 + 断网/禁 JS 导出）、`inlineAvatar`、`assetData`、`localFonts`                                                                      |
| `db/store.ts`     | `createStore(dataDir)`：启动种子校验与幂等写入 `system.db` 后转只读打开、初始化 `registry.db`、LRU(上限 32) `userDb` 连接池、用户迁移执行、`userIdValid`、路径穿越/软链防护 `ensurePlainPath`、`ApiError` |
| `db/resources.ts` | `getProfile`/`saveProfile`（含自动保留最近 20 份 `profile_archives`）、`listTemplates`/`getTemplate`/`getOriginal`/`saveTemplate`（CoW 合并与标签合法性校验）                                             |
| `db/resumes.ts`   | `createDraft`/`updateDraft`/`draftSummary`/`draftDetail`（含 `draft_templates` 冻结模板解析）、`publish`（不可变版本生成）、`versionDetail`/`versionSummary`/`versionDiff`                                |
| `db/migrations/`  | `system/001-init.sql`、`registry/001-init.sql`、`user/001-init.sql`、`user/002-resume-page-options.sql`                                                                                                   |
| `app.test.ts`     | 全链路 API、多用户隔离、CoW、快照与导出集成测试                                                                                                                                                           |

### D. `@personal-resume/web` (`apps/web/src/`)

| 文件                                                                   | 职责与核心导出                                                                                                                                                     |
| :--------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `main.tsx`                                                             | React 18 入口：挂 `QueryClientProvider` + `createBrowserRouter` (`RouterProvider`) + `App`                                                                         |
| `workspace.tsx`                                                        | `App` 与 `Onboarding`：顶栏导航、语言切换、本地用户切换器、`useBlocker` 未保存拦截与全应用 `<Routes>`（懒加载 `TemplateEditorPage`）                               |
| `state.ts`                                                             | `useWorkspace`（Zustand + `localStorage` 持久化 `activeUserId`/`interfaceLocale` 及 `dirty` 状态）、`useTranslate`、`useLocalizedText`、`useResource`、`useAction` |
| `i18n.ts` + `messages.zh-CN.json`                                      | `i18next` + `react-i18next` 实例配置（英文为 `MessageKey`，中文词典在 `messages.zh-CN.json`）及后端错误码映射表 `errorMessages`                                    |
| `use-editor-guard.ts`                                                  | `useEditorGuard(dirty, save)`：同步全局 `dirty`、绑定 `Cmd/Ctrl+S` 快捷键保存与 `beforeunload` 离开提醒                                                            |
| `api.ts`                                                               | `api`、`binary`、`download`、`saveJson` 及所有前端 API DTO 类型（自动注入 `X-User-Id` 并格式化 Zod 错误详情）                                                      |
| `components.tsx`                                                       | 通用基础 UI：`Dialog`、`ConfirmDialog`、`ConfirmationPrompt`、`Popover`、`ImportFile`、`Pill`、`Loading`、`ErrorMessage` 等                                        |
| `ResumePreview.tsx`                                                    | `Preview`（同构渲染 A4 预览画布 + 150ms 防抖 + 头像拉取转 DataURL + 缩放 + iframe 沙箱）                                                                           |
| `Sortable.tsx`                                                         | 基于 `@dnd-kit/core` + `@dnd-kit/sortable` 的拖拽排序容器与行句柄（`SortableItem`）                                                                                |
| `forms.tsx` + `ResumeFields.tsx`                                       | 动态表单基础控件、内置区块字段编辑器与 4 种自定义模块编辑器                                                                                                        |
| `profile.tsx`                                                          | `ProfilePage`：基础信息表单、自定义字段、4 种自定义模块、头像上传、示例/JSON 导入、历史留档恢复                                                                    |
| `templates.tsx` + `TemplateTools.tsx`                                  | `TemplatesPage`（三维标签多选 `any`/`all` 与搜索筛选、微缩预览、Fork/重置/删除）+ `ProtocolHelp`（`?raw` 读取 `docs/03` 提取范例与 AI Prompt）及标签管理           |
| `template-editor.tsx` + `TemplateQuickStyles.tsx` + `template-lint.ts` | `TemplateEditorPage`（懒加载）：快捷风格面板 + 可视化调参 + CodeMirror 6 JSON/Handlebars/CSS 编辑与 AST 实时诊断 + A4 预览                                         |
| `resumes.tsx` + `CreateResumeDialog.tsx`                               | `ResumesPage`（我的简历工作副本列表）与 `CreateResumeDialog`（新建简历弹窗）                                                                                       |
| `StudioPage.tsx`                                                       | `StudioPage`：简历派生微调、同步基础信息、实时换模板、语言与页码开关、发布版本与 PDF/打印导出工作台                                                                |
| `VersionsPage.tsx`                                                     | `VersionsPage`：不可变版本时间轴、冻结快照精确预览、双版本 Diff、回滚/派生与历史导出中心                                                                           |
| `style.css` + `styles/*.css`                                           | 样式入口，依次引入 `styles/{foundation,workspace,editor,collections}.css` 与 Tailwind Utilities                                                                    |
| `api.test.ts`                                                          | 前端 API 客户端单测                                                                                                                                                |

### E. 共享种子、Schema 与测试目录

| 路径           | 职责                                                                                                                                   |
| :------------- | :------------------------------------------------------------------------------------------------------------------------------------- |
| `seeds/`       | `manifest.json`（清单与 `seedVersion`）、`tags.json`（18 个三维标签）、`demo-profile.{zh,en}.json`、`templates/*.json`（6 套预置模板） |
| `schemas/`     | Draft 2020-12 机器可读 JSON Schema：`resume-data.v1.schema.json`、`template-protocol.v1.schema.json`                                   |
| `tests/e2e/`   | Playwright 全栈 E2E：`full-journey.e2e.spec.ts`、`user-isolation.e2e.spec.ts`、`workspace-fixture.ts`                                  |
| `tests/cases/` | `core-acceptance-cases.md`（P0/P1 标准化验收矩阵与 `TC-ID` 索引）                                                                      |

---

## 3. 原始规划（`docs/`）与真实实现的差异对照（Spec-vs-Code Drift）

> 新接入 Agent 最常踩的坑在于按 `docs/01` 的规划目录找文件。以下为已确认的真实实现差异，均属有意简化或演进增强：

| 主题                 | `docs/01` / `docs/06` 原始规划                                                                                                                       | 仓库当前真实实现                                                                                                                                                                     | Agent 注意事项                                                                                         |
| :------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| **源码目录层级**     | `apps/server/src/{plugins,routes,services}/`、`apps/web/src/{api,components,i18n,pages,stores}/`、`packages/renderer/src/{declarative,custom-html}/` | 上述子目录仅剩 `.gitkeep` 占位，真实代码采用紧凑的扁平文件模块                                                                                                                       | 新增/修改代码请直接沿用现有扁平模块，不要在空 `.gitkeep` 目录下重复造轮子                              |
| **前端国际化方案**   | `apps/web/src/i18n/` 目录下的双语 JSON 文件                                                                                                          | `apps/web/src/i18n.ts` + `messages.zh-CN.json`（英文原文作 `MessageKey`，经 `i18next` + `react-i18next` 提供 `useTranslate()`；数据层双语用 `useLocalizedText()`）                   | 新增可见 UI 文案需同步补充 `messages.zh-CN.json` 对应中文键，否则 `MessageKey` 类型检查报错            |
| **用户库新增表与列** | `user/001-init.sql` 6 张表                                                                                                                           | 额外包含：① `draft_templates` 表（在 `store.ts` 建表，保存从历史版本或草稿派生时的冻结模板快照）② `002-resume-page-options.sql`（给 `resume_documents` 增加 `include_page_numbers`） | 删除自定义模板时会联合检查 `draft_templates`；改草稿页码设置走 `includePageNumbers`                    |
| **扩展 API 端点**    | `docs/01 §4.2` 基础端点清单                                                                                                                          | 额外实现了：`GET /api/v1/fonts`（本地字体列表）、`GET /api/v1/profile/demo`（只读预览示例档案）、`POST /api/v1/resumes` 支持 `fromDraftId` 复制草稿                                  | 详见 [domains/backend-and-storage.md](./domains/backend-and-storage.md)                                |
| **单进程托管模式**   | 仅开发期前后端分离                                                                                                                                   | `apps/server/src/web.ts` 支持 `node apps/server/dist/index.js --web` 同进程托管 SPA                                                                                                  | **新增前端路由时，必须同步更新 `apps/server/src/web.ts` 的路由白名单**，否则 `pnpm start` 下刷新会 404 |
| **测试文件位置**     | `*/tests/{unit,integration}/*.test.ts`                                                                                                               | 单测与集成测试就近放在各包 `src/*.test.ts`；E2E 在 `tests/e2e/*.e2e.spec.ts`                                                                                                         | 运行 `pnpm test` 会自动执行 4 个包的全部 Vitest 用例                                                   |
