# Domain: 后端服务、SQLite 三库与 REST API (`@personal-resume/server`)

> **适用任务**：修改 REST 路由、参数校验、SQLite 表结构/迁移、用户隔离、模板 CoW、草稿同步、版本快照/Diff 或静态前端托管。
> **真实源码**：`apps/server/src/{index,app,web,pdf}.ts`、`apps/server/src/db/{store,resources,resumes}.ts`、`apps/server/src/db/migrations/**`
> **L3 深度规范**：[docs/01-architecture-and-tech-spec.md §3~§4](../../docs/01-architecture-and-tech-spec.md#3-用户隔离sqlite-分库与-copy-on-write-核心设计)、[docs/06-engineering-standards.md §3~§6](../../docs/06-engineering-standards.md#3-统一错误码字典api-error-catalog)

---

## 1. 数据库拓扑与表结构总览

| 数据库文件                                | 迁移脚本                                                                   | 核心表                                                                                                                                                             |
| :---------------------------------------- | :------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data/system/system.db`（启动同步后只读） | `migrations/system/001-init.sql` + 运行时建表                              | `system_meta`, `system_tags`, `system_templates`, `system_template_tags`, `demo_profiles`                                                                          |
| `data/users/registry.db`                  | `migrations/registry/001-init.sql`                                         | `users`                                                                                                                                                            |
| `data/users/<user_id>/user.db`            | `migrations/user/001-init.sql`, `002-resume-page-options.sql` + 运行时建表 | `schema_migrations`, `master_profiles`, `profile_archives`, `user_tags`, `user_templates`, `resume_documents`, `resume_versions`, `user_assets`, `draft_templates` |

> **关键实现细节**：
>
> - `userDb()` 采用 Map 实现的 **LRU 连接池（上限 32）**，超限时关闭最久未用连接。
> - `master_profiles` 固定单行 `id = 'primary'`，每次 `saveProfile()` 递增 `revision`；若 `archive = true` 写入 `profile_archives` 并自动裁剪只保留最近 20 条。
> - `draft_templates(resume_id, definition_json)` 用于在从历史版本或现有草稿派生/恢复时冻结草稿的模板快照；直到 `PUT /resumes/:id` 显式更换 `templateId` 才解除冻结。

---

## 2. REST API 完整端点清单（Base: `/api/v1`）

### A. 无需 `X-User-Id` 的全局端点

| Method   | Path                          | 说明                                                                                   |
| :------- | :---------------------------- | :------------------------------------------------------------------------------------- |
| `GET`    | `/health`                     | 返回 `{ status: "ok", seedVersion, playwrightReady }`                                  |
| `GET`    | `/users`                      | 按 `last_active_at DESC` 列出本机所有用户                                              |
| `POST`   | `/users`                      | 创建用户并初始化 `user.db`（可选 `id`、`preferredLocale`、`seedDemoProfile: boolean`） |
| `PATCH`  | `/users/:userId`              | 修改 `displayName` / `preferredLocale` / `avatarColor`                                 |
| `DELETE` | `/users/:userId?confirm=true` | 校验确认参数 → 关闭连接 → 删除 `data/users/<id>/` → 删除注册表行                       |

### B. 强制携带 `X-User-Id` 的用户隔离端点

> 统一在 `scoped.addHook("preHandler")` 校验 Header 存在性、`userIdValid`、用户存在性并刷新 `last_active_at`。

| 领域           | Method & Path                                                                                                                                                                                                                                                                           | 关键行为与特殊逻辑                                                                                                                                                                                                                                                                     |
| :------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **字体**       | `GET /fonts`                                                                                                                                                                                                                                                                            | 返回后端加载的本地 `.woff2` Base64 字体列表                                                                                                                                                                                                                                            |
| **基础信息**   | `GET /profile`<br>`PUT /profile`<br>`GET /profile/demo`<br>`POST /profile/import-demo`<br>`POST /profile/import-json`<br>`GET /profile/archives`<br>`POST /profile/archives/:archiveId/restore`                                                                                         | `PUT` 支持 `createArchive`/`archiveNote`；`import-demo`/`import-json`/`restore` 均自动先留档再覆盖；`GET /profile/demo?locale=` 只读返回示例数据                                                                                                                                       |
| **标签**       | `GET /tags`<br>`POST /tags`<br>`DELETE /tags/:tagId`                                                                                                                                                                                                                                    | `GET` 合并系统与用户标签（可按 `?category=` 过滤）；`POST` 生成 `user:<uuid>`；`DELETE` 删系统标签返回 `403 SYSTEM_RESOURCE_READONLY`，删用户标签同时在事务内清理引用该标签的 `user_templates`                                                                                         |
| **模板 (CoW)** | `GET /templates`<br>`GET /templates/:id`<br>`POST /templates/validate`<br>`POST /templates`<br>`PUT /templates/:id`<br>`POST /templates/:id/fork`<br>`POST /templates/:id/reset`<br>`DELETE /templates/:id`                                                                             | `GET /templates` 支持 `?tags=&match=any\|all&mode=&source=&q=`；`GET /:id?includeOriginal=true` 附带系统原版；`PUT` 对预置模板触发 CoW（`override`）；`DELETE` 拒绝系统模板（`403`）与在用自建模板（`409 TEMPLATE_IN_USE`）                                                            |
| **简历草稿**   | `GET /resumes`<br>`POST /resumes`<br>`GET /resumes/:id`<br>`PUT /resumes/:id`<br>`DELETE /resumes/:id`<br>`POST /resumes/:id/sync-profile`<br>`POST /resumes/:id/export/pdf`                                                                                                            | `POST /resumes` 支持从 `master_profiles`、或 `fromVersionId`、或 `fromDraftId` 派生（后两者互斥）；`sync-profile` 支持 `overwrite-all` 与 `merge-sections`（局部同步仅在覆盖全部区块键时才推进 `base_profile_revision`，否则保留落后提醒）                                             |
| **不可变版本** | `GET /resumes/:id/versions`<br>`POST /resumes/:id/versions`<br>`GET /versions/diff?from=&to=`<br>`GET /versions/:versionId`<br>`POST /versions/:versionId/restore`<br>`DELETE /versions/:versionId`<br>`GET /versions/:versionId/export/json`<br>`POST /versions/:versionId/export/pdf` | `POST .../versions` 可传入 `includePageNumbers` 固化进 `templateSnapshot`；`diff` 强制要求两版本同属一份 `resumeId`（否则 `400 VERSION_RESUME_MISMATCH`），且对含 `id` 的对象数组按 `id` 索引对比并额外记录 `.$order` 顺序变更；`restore` 支持 `overwrite-draft` 与 `create-new-draft` |
| **用户头像**   | `POST /assets/avatar`<br>`GET /assets/:userId/:assetId`                                                                                                                                                                                                                                 | Multipart 单文件 ≤5MB，强校验 PNG/JPEG/WEBP 文件头魔数与 MIME 一致；`GET` 强校验 `params.userId === X-User-Id`，返回 `Cache-Control: private, max-age=86400` 与 `X-Content-Type-Options: nosniff`                                                                                      |

---

## 3. 响应信封、核心错误码与单进程 SPA 托管

- **统一信封**：成功 `{ ok: true, data }`；失败 `{ ok: false, error: { code, message, details? } }`（5xx 非 `ApiError` 屏蔽内部堆栈消息）。
- **高频错误码**：`VALIDATION_ERROR(400)`、`INVALID_USER_ID(400)`、`CONFIRMATION_REQUIRED(400)`、`NO_SECTIONS_SELECTED(400)`、`UNKNOWN_SECTION(400)`、`UNKNOWN_TAG(400)`、`VERSION_RESUME_MISMATCH(400)`、`USER_CONTEXT_REQUIRED(401)`、`INVALID_USER_PATH(403)`、`SYSTEM_RESOURCE_READONLY(403)`、`FORBIDDEN_ASSET_ACCESS(403)`、`USER_NOT_FOUND / TEMPLATE_NOT_FOUND / RESUME_NOT_FOUND / VERSION_NOT_FOUND / ARCHIVE_NOT_FOUND / TAG_NOT_FOUND / ASSET_NOT_FOUND (404)`、`USER_ALREADY_EXISTS / TEMPLATE_IN_USE (409)`、`PAYLOAD_TOO_LARGE(413)`、`UNSUPPORTED_MEDIA_TYPE(415)`、`PDF_ENGINE_UNAVAILABLE(503)`。
- **CORS 边界**：`app.ts` 仅放行 `^https?://(?:localhost|127\.0\.0\.1)(?::\d+)?$`。
- **单进程 SPA 托管（`apps/server/src/web.ts`）**：`node apps/server/dist/index.js --web` 仅注册 `apps/web/dist/assets/*.{js,css}` 与白名单前端路由列表。**新增任何 SPA 路由时必须同步添加到 `web.ts` 第 23 行数组**。

## AI 原子动作与布局测量

- `/api/v1/ai/profile/{index,sections/:sectionKey,patch}` 提供目录、区块、增量修改。明确提交档案时自动留档。
- `POST /api/v1/ai/resumes/:id/{patch,sync-profile}` 修改或同步草稿。版本 Diff 与 Dry-run 共用 `db/diff.ts`。
- `GET /api/v1/ai/templates/recommend` 按语言、模式、标签和 ATS 能力推荐模板。`POST /api/v1/ai/templates/:id/tweak-cow` 校验并保存用户模板。
- `POST /api/v1/resumes/:id/inspect-layout` 使用同构渲染与离线 Chromium 上下文。

## 提案审批与文档导入

- 用户库迁移 `003-ai-native.sql` 注册 `target_jds`、`ai_proposals` 与 `evidence_notes`。草稿删除时级联清除关联 JD。
- `db/ai-store.ts` 在 `POST /api/v1/proposals` 预演并冻结变更 Diff 和当前目标 SHA-256。采纳路径在同一个写事务中检查状态和指纹并执行保存。已结束的提案返回 `PROPOSAL_ALREADY_RESOLVED`，目标变化或被删除时返回 `PROPOSAL_STALE`。
- `/api/v1/resumes/:id/jd` 管理草稿绑定的 JD，`/api/v1/evidence-notes` 管理已核实事实。
- `POST /api/v1/profile/parse-document` 在本地解析单个 ≤5 MiB 的 PDF、DOCX、Markdown 或文本文件，返回分段文本及截断标记。

## 工作台 Copilot

- `GET /api/v1/ai/status` 返回 provider、模型、离线及脱敏状态。
- `POST /api/v1/ai/chat` 通过 SSE 返回增量文本、工具执行状态、只读评审状态、待审提案与结束事件。连接断开时取消上游模型请求。
- `ai/copilot.ts` 在进程内使用当前工作区的动作和存储函数。写工具仅创建 `ai_proposals`，采纳继续走独立事务审批。
