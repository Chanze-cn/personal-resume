# 02. 架构不变量与安全红线（L1）

> 本文件提炼全系统 **5 组不可违背的架构不变量**。任何需求变更、重构或 Bug 修复，若可能触碰下列边界，必须先确认兼容方案并补齐对应回归测试。

---

## 不变量 1：Git 边界与运行期数据零污染

- **提交至 Git（只读/源码层）**：`seeds/`、`schemas/`、`docs/`、`agent-kb/`、`packages/`、`apps/`、`tests/`、`.env.example`。
- **严禁提交 Git（运行期/用户层）**：`data/`、`*.db*`、`.env`（已在 `.gitignore` 屏蔽）。
- **路径纯净约束**：任何源码、测试或文档中严禁硬编码开发者本机绝对路径；文档互链一律使用仓库相对路径；测试必须使用 `os.tmpdir()` 下的独立临时 `DATA_DIR` 并在结束时清理。

---

## 不变量 2：SQLite 三库物理隔离与路径安全守卫

运行期数据位于 `${DATA_DIR}`（默认 `./data`），严格划分为三类数据库：

| 数据库路径                     | 写入时机                                            | 运行期权限               | 职责                                                                 |
| :----------------------------- | :-------------------------------------------------- | :----------------------- | :------------------------------------------------------------------- |
| `data/system/system.db`        | 仅服务启动 `createStore()` 同步 `seeds/` 时临时可写 | **`readonly: true`**     | 预置标签、6 套预置模板、示例档案与 `seedVersion`                     |
| `data/users/registry.db`       | 用户创建/修改/删除及 `last_active_at` 更新          | 读写                     | 本地用户索引表 `users`                                               |
| `data/users/<user_id>/user.db` | 仅当 `X-User-Id === <user_id>` 时按需打开           | 读写（LRU 上限 32 连接） | 单用户的档案、留档、自定义标签、CoW/自建模板、草稿、版本与附件元数据 |

**强制安全守卫（`apps/server/src/db/store.ts` & `app.ts`）**：

1. **ID 强正则 + 保留字黑名单**：`userIdValid` 仅允许 `/^[a-z0-9][a-z0-9_-]{1,38}[a-z0-9]$/`，且禁止 `system`、`registry`、`default`、`shared`。
2. **路径穿越 + 符号链接双拦截**：`userPath()` 与 `assetPath()` 均断言 `resolve(...)` 位于目标根目录前缀之内，并调用 `ensurePlainPath()` 拒绝任何软链接（`isSymbolicLink()` → `403 INVALID_USER_PATH`）。
3. **跨用户资产零越权**：`GET /api/v1/assets/:userId/:assetId` 强制断言 `params.userId === X-User-Id`，且头像文件名仅匹配 UUID + 白名单扩展名（`png|jpg|webp`）；上传时做**文件头魔数校验**且要求与声明 MIME 一致，文件以 `0o600` 写入。
4. **PRAGMA 统一开启**：写入连接必开 `journal_mode = WAL`；所有连接必开 `foreign_keys = ON` 与 `busy_timeout = 5000`。

---

## 不变量 3：模板 Copy-on-Write（写时复制）与草稿模板冻结

### A. 预置模板的读合并与写时复制（`apps/server/src/db/resources.ts`）

- **合并读取（`listTemplates` / `getTemplate`）**：
  - 系统预置模板按 `sort_order` 列出；若当前用户 `user_templates` 中存在 `override_mode = 'override'` 且 `origin_template_id = sys.id` 的记录，则用用户完整副本替换之，保持 `effectiveId = sys.id` 不变，标记 `source: "user-override"`, `canResetToPreset: true`, `canDelete: false`。
  - 未覆写的预置模板标记 `source: "system"`, `canResetToPreset: false`, `canDelete: false`。
  - 用户 `fork` / `custom` 模板追加在后，标记 `source: "user-custom"`, `canDelete: true`。
- **写入规则（`PUT /api/v1/templates/:id`）**：
  - 绝不写 `system.db`。对系统模板（含已被覆写的系统模板）执行保存时，始终以 `override_mode = 'override'`、`origin_template_id = id` 全量 UPSERT 到 `user_templates`（存**完整自包含协议 JSON**，绝不存 diff 补丁）。
- **重置规则（`POST /api/v1/templates/:id/reset`）**：
  - 删除 `user_templates` 中对应的 `override` 行并立即返回 `system.db` 原版。
- **删除保护（`DELETE /api/v1/templates/:id`）**：
  - 预置模板（含已覆写）返回 `403 SYSTEM_RESOURCE_READONLY`；用户自建模板若仍被未冻结模板的草稿引用则返回 `409 TEMPLATE_IN_USE`。

### B. 草稿模板冻结机制（`draft_templates` 表）

- 当草稿由**历史版本恢复/派生**或**复制草稿**产生时，服务端会把当时的模板快照写入 `draft_templates(resume_id, definition_json)`。
- 读取草稿时优先使用 `draft_templates` 中的冻结定义；只有当用户在工作台显式切换 `templateId` 时，才会删除对应的 `draft_templates` 记录，重新绑定实时模板库。

---

## 不变量 4：同构渲染零偏差与多层次 XSS / CSS / 网络隔离

前端实时预览与后端 PDF 导出必须共用 `renderResumeHtml(resume, template, options)`，并叠加五道安全防线：

| 层级                     | 防护位置                                              | 具体约束                                                                                                                                                                                                                                                                                            |
| :----------------------- | :---------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. 协议静态校验**      | `packages/protocol/src/validators.ts`                 | `isSafeCss` 禁 `<`, `>`, `\`, `@`（阻断 `@import`/`@font-face` 等 at-rule）、控制字符、非 `data:image/*` 的 `url()`/`expression()`/`image-set()`/`behavior:`；`isSafeHtmlTemplate` 禁 `<script>/<iframe/object/embed/form/style/link/meta/base/svg/math>`、`on*=`/`srcdoc=`/`style=`、`javascript:` |
| **2. 可渲染预编译校验**  | `packages/renderer/src/validation.ts`                 | `validateRenderableTemplate` 额外执行 `Handlebars.precompile` 与 `scopeCss` 校验；所有种子、模板保存与前端 CodeMirror Lint 共用此入口                                                                                                                                                               |
| **3. 渲染期沙箱与清洗**  | `packages/renderer/src/custom-html.ts` & `content.ts` | Handlebars 编译强制 `{ allowProtoPropertiesByDefault: false, allowProtoMethodsByDefault: false }`；所有 `custom-html` 与 Markdown 输出经 `isomorphic-dompurify` 清洗；CSS 经 `scopeCss` 强制前缀 `.resume-root`；HTML 文档内置严格 CSP `<meta>`                                                     |
| **4. 前端预览隔离**      | `apps/web/src/ResumePreview.tsx`                      | `<iframe srcDoc={html} sandbox="allow-same-origin" />`（打印预览为 `allow-same-origin allow-modals`），**严禁 `allow-scripts`**                                                                                                                                                                     |
| **5. 后端 PDF 离线隔离** | `apps/server/src/pdf.ts`                              | Playwright Context 强制 `{ javaScriptEnabled: false, offline: true }` 且 `context.route("**/*", route => route.abort())`；导出前由服务端直接从当前用户磁盘读取头像并内联为 `data:` URI，杜绝 SSRF 与跨用户泄露                                                                                      |

---

## 不变量 5：不可变双快照与零 PII 日志

1. **不可变版本快照（`resume_versions`）**：
   - 发布版本时在同一事务内递增 `version_number`，冻结完整 `data_snapshot_json`、`template_snapshot_json`（合并进当前页码选项）、`template_name_snapshot` 与 `content_hash = SHA-256([data_json, definition, locale])`。
   - 查看历史版本、版本 Diff、导出历史版本 PDF/JSON 均**只读快照字段**，绝不回查实时 `master_profiles` 或实时模板表。
2. **PII 脱敏日志（`apps/server/src/app.ts`）**：
   - Fastify 关闭默认请求体日志，仅在 `onResponse` 记录 `{ requestId, method, url(路由模式), statusCode, durationMs, userId, errorCode }`。
   - **严禁**在任何日志中输出简历正文、姓名、联系方式、期望薪资、出生日期或头像 Base64。
