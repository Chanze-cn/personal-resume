# Playbook: 跨层功能改动食谱（Feature Change Recipes）

> 本手册针对 6 类最高频的跨层改动，列出**精确必须同步触及的文件清单与防踩坑检查点**，避免遗漏某层导致构建/类型/运行期不一致。编码命名与提交流程请配合阅读 [development-standards.md](./development-standards.md) 与 [git-workflow.md](./git-workflow.md)。

---

## Recipe 1：给简历数据新增字段或区块属性

1. **协议层**：修改 `packages/protocol/src/resume-schema.ts`（注意对象均 `.strict()`，新增字段通常应设为 `.optional()` 以兼容已有用户库与历史不可变快照）。
2. **JSON Schema**：同步更新 `schemas/resume-data.v1.schema.json`。
3. **默认空值与字典**：若为顶层新区块，更新 `builtInSections`、`packages/protocol/src/i18n-labels.ts`、`apps/server/src/db/store.ts`（`emptyProfile()`）及 `seeds/demo-profile.{zh,en}.json`。
4. **构建共享包**：运行 `pnpm build:shared`。
5. **渲染层**：更新 `packages/renderer/src/declarative.ts`（及必要时的 `content.ts`），确保字段缺失时优雅隐藏、HTML 输出正确转义或清洗。
6. **前端表单**：更新 `apps/web/src/forms.tsx` / `ResumeFields.tsx` / `profile.tsx` / `StudioPage.tsx`。
7. **测试与文档**：补充 `protocol.test.ts`、`renderer.test.ts`；若改变协议能力则更新 `agent-kb/domains/protocol-and-data.md`。

---

## Recipe 2：扩展模板协议（新样式 Token / 新变体 / 新 Helper）

1. **协议与 Schema**：更新 `packages/protocol/src/template-schema.ts` + `schemas/template-protocol.v1.schema.json`；若涉及新安全规则同步改 `packages/protocol/src/validators.ts`。
2. **渲染与样式**：
   - `declarative` 新变体：更新 `packages/renderer/src/declarative.ts` 与 `packages/renderer/src/styles.ts`。
   - `custom-html` 新 Helper：更新 `packages/renderer/src/custom-html.ts`（严禁暴露原型或执行代码能力）。
   - 若影响模板可渲染校验：更新 `packages/renderer/src/validation.ts`。
3. **构建共享包**：运行 `pnpm build:shared`。
4. **种子与编辑器**：若为必填新字段，同步补全 `seeds/templates/*.json`（否则服务启动会直接拒绝启动）；在 `apps/web/src/template-editor.tsx` 中暴露可视化控件（如有需要）。
5. **测试**：运行 `pnpm test` 验证 6 套预置模板和渲染器全部通过。

---

## Recipe 3：新增或修改后端 REST API 端点

1. **数据访问层**：按领域落盘在 `apps/server/src/db/resources.ts`（档案/模板/标签）或 `apps/server/src/db/resumes.ts`（草稿/版本/Diff）。
2. **路由与鉴权**：在 `apps/server/src/app.ts` 注册路由：
   - 全局端点放在 `api` 插件内；
   - **所有用户私有数据端点必须放在 `scoped` 子插件内**（自动强制校验 `X-User-Id`）。
3. **安全与错误信封**：
   - 使用 `text()` / `requiredText()` / `resumeData()` 等严格入参解析，禁止信任未校验 JSON；
   - 抛 `ApiError(statusCode, ERROR_CODE, details?)`，绝不把 PII 写入日志或把 5xx 堆栈透传前端。
4. **前端对接**：在 `apps/web/src/api.ts` 补齐 DTO 类型并调用 `api<T>(...)` / `binary(...)`。
5. **测试与 KB 同步**：在 `apps/server/src/app.test.ts` 补齐正常流 + 越权/非法输入回归测试，同步更新 `agent-kb/domains/backend-and-storage.md`。

---

## Recipe 4：给 SQLite 数据库新增表或列（Schema Migration）

> **铁律**：已存在的 `001-init.sql` / `002-resume-page-options.sql` **严禁回头修改**，只能追加新迁移文件！

1. 在 `apps/server/src/db/migrations/<system|registry|user>/` 下新增递增编号的 `.sql` 文件（例如 `user/003-<desc>.sql`）。
2. 在 `apps/server/src/db/store.ts` 的 `userDb()` 事务块内（`schema_migrations` 检查处）按版本号幂等执行新 SQL 并记录 `INSERT INTO schema_migrations VALUES (<version>, ?)`。
3. 验证老库升级与新库初始化均正常（`pnpm --filter @personal-resume/server test`）。
4. 同步更新 `agent-kb/domains/backend-and-storage.md` 的数据库表/迁移清单。

---

## Recipe 5：新增前端页面路由

1. **页面组件**：在 `apps/web/src/` 中实现组件（大体积编辑器组件应像 `TemplateEditorPage` 一样 `React.lazy` 懒加载）。
2. **前端路由**：在 `apps/web/src/workspace.tsx` 的 `<Routes>` 内注册，并确认是否需要登录态（`active` 守卫）与顶栏 `<NavLink>`。
3. **单进程 SPA 白名单（极易遗漏！）**：同步将该路由模式添加到 `apps/server/src/web.ts` 的路由数组中，否则 `pnpm build && pnpm start` 直接刷新该 URL 会返回 `404`。
4. **双语与四态**：静态 UI 文案使用 `useTranslate()` 并在 `apps/web/src/messages.zh-CN.json` 补齐中文键（数据层双语用 `useLocalizedText()`）；覆盖 Loading / Empty / Error / Success 四态；编辑页接入 `useEditorGuard(dirty, save)`；涉及删除或覆盖操作加 `ConfirmDialog` 二次确认。
5. 同步更新 `agent-kb/domains/frontend-workspace.md` 与 `agent-kb/index.json`。

---

## Recipe 6：新增预置模板或系统岗位标签

1. 若新增系统标签：添加到 `seeds/tags.json`（ID 必须符合 `(role|style|stage):[a-z0-9_-]+`）。
2. 新增模板 JSON 到 `seeds/templates/<template-id>.json`，确保 `id` 与文件名一致且 `meta.recommendedTags` 均在 `seeds/tags.json` 中存在。
3. 在 `seeds/manifest.json` 的 `templates` 数组中登记路径，并按需更新 `seedVersion`。
4. 运行 `pnpm test` 验证 `createStore()` 启动强校验与幂等同步通过，同步更新 `agent-kb/domains/seeds-and-presets.md`。

## 变更 Copilot 写动作

在 `ai/copilot.ts` 的当前上下文工具中登记 `propose_*`，复用 `db/ai-store.ts` 验证并保存待审提案。Web 提案卡片调用独立审批 API，事务校验当前目标指纹后保存。只读 Subagent 使用独立工具列表，测试应覆盖上游历史隔离及未知工具拒绝。
