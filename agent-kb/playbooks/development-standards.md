# Playbook: 开发规范与工程编码准则（Development Standards）

> **适用任务**：编写或重构前后端、共享包、数据库迁移、Skills 或测试代码前，对齐本仓真实生效的编码风格、命名约定、包依赖边界与工程门禁。
> **真实依据**：`tsconfig.base.json`、`.prettierrc.json`、`.editorconfig`、`package.json`、`pnpm-workspace.yaml`、`.env.example`、`apps/server/src/*`、`apps/web/src/*`
> **L3 权威规范**：[docs/06-engineering-standards.md](../../docs/06-engineering-standards.md)

---

## 1. TypeScript、格式化与静态检查红线

基于仓库根目录 `tsconfig.base.json`、`.prettierrc.json` 与 `.editorconfig`，全仓统一执行：

| 维度           | 强制约束                                                                                                                      |
| :------------- | :---------------------------------------------------------------------------------------------------------------------------- |
| **TS 严格度**  | `strict: true` + `noUncheckedIndexedAccess: true` + `isolatedModules: true`（数组/Record 索引访问必判 `undefined`）           |
| **类型安全**   | **严禁显式或隐式 `any`**；外部 JSON/请求体一律先标 `unknown`，经 `@personal-resume/protocol` 的 Zod Schema（`.strict()`）收窄 |
| **导出边界**   | 跨包导出函数与服务接口必须显式声明参数与返回类型；纯类型导入统一使用 `import type { ... }`                                    |
| **代码格式**   | Prettier 统一管理：2 空格缩进、单引号、分号、尾逗号 `all`、行宽 `100`、LF 换行、`arrowParens: "always"`（`pnpm format`）      |
| **文件与函数** | 沿用现有**扁平高内聚模块**（勿往早期空 `.gitkeep` 目录塞代码）；单文件建议 `<= 400` 行；`@personal-resume/renderer` 禁副作用  |
| **路径洁净**   | 源码、测试与文档严禁硬编码本机绝对路径；测试运行期一律使用 `os.tmpdir()` 临时 `DATA_DIR` 并在结束时清理                       |

---

## 2. Monorepo 依赖边界与构建约束

1. **单向依赖铁律**：`packages/protocol` → `packages/renderer` → `{apps/server, apps/web}`（以及规划/实施中的 `packages/mcp-server` 仅通过本地 HTTP + `X-User-Id` 调用 `apps/server`，禁止反向或跨层直接读内部文件）。
2. **共享包先构建**：`apps/*` 消费 `packages/protocol` 与 `packages/renderer` 的 `dist/` 产物；修改任意 `packages/*` 后必须执行 `pnpm build:shared`（已内置于 `pnpm dev` / `pnpm typecheck` / `pnpm test`）。
3. **运行环境**：`Node.js >= 20.0.0`、`pnpm >= 9.0.0`；原生依赖 `better-sqlite3` 与 `esbuild` 由 `pnpm-workspace.yaml` 的 `allowBuilds` 白名单管理。

---

## 3. 跨层命名约定（以仓库真实实现为准）

| 层级 / 对象              | 本仓真实规范                                                              | 示例                                                                        |
| :----------------------- | :------------------------------------------------------------------------ | :-------------------------------------------------------------------------- |
| 普通 TS 工具与服务端文件 | `kebab-case`                                                              | `resume-schema.ts`, `custom-html.ts`, `template-lint.ts`, `ai-actions.ts`   |
| React 组件与页面文件     | 通用/复杂页面 `PascalCase.tsx`；入口/领域页允许沿用现有 `kebab-case.tsx`  | `StudioPage.tsx`, `ResumePreview.tsx`, `profile.tsx`, `template-editor.tsx` |
| React Hooks              | 文件 `use-*.ts`，导出 `useXxx`                                            | `use-editor-guard.ts` → `useEditorGuard()`                                  |
| 测试文件                 | 单测/集成就近 `src/<module>.test.ts`；E2E `tests/e2e/<topic>.e2e.spec.ts` | `app.test.ts`, `protocol.test.ts`, `full-journey.e2e.spec.ts`               |
| 类型与 Zod Schema        | `PascalCase`（Schema 后缀 `Schema`）                                      | `ResumeData`, `TemplateProtocolSchema`                                      |
| 常量与 API 错误码        | `UPPER_SNAKE_CASE`                                                        | `SYSTEM_RESOURCE_READONLY`, `TEMPLATE_IN_USE`                               |
| SQLite 表名与列名        | `snake_case`（表名复数）                                                  | `resume_versions`, `template_snapshot_json`                                 |
| SQL 迁移文件             | `<3位递增序号>-<kebab-case>.sql`（实态区别于 `docs/06` 的 `0001_`）       | `001-init.sql`, `002-resume-page-options.sql`, `003-ai-native.sql`          |
| REST API 路径与 JSON     | 路径 `kebab-case` 复数；JSON 字段 `camelCase`                             | `/api/v1/resumes/:id/sync-profile`, `canResetToPreset`                      |
| CSS 变量与 Agent Skills  | CSS `--<group>-<token>`；Skill `.agents/skills/<verb-object>/`            | `--color-primary`, `craft-xyz-bullets`, `manage-project-knowledge`          |

---

## 4. 后端服务、数据迁移与隐私开发准则

1. **鉴权与隔离**：所有用户私有路由必须注册在 `apps/server/src/app.ts` 的 `scoped` 插件内（自动校验 `X-User-Id`、黑名单与路径穿越）；跨用户访问或操作只读系统资源必须返回 `403`。
2. **统一响应信封与错误码**：成功返回 `{ ok: true, data }`；业务异常统一抛 `ApiError(status, CODE, details?)`，5xx 内部异常严禁向前端泄露堆栈（完整错误码见 [domains/backend-and-storage.md](../domains/backend-and-storage.md) 与 [docs/06 §3](../../docs/06-engineering-standards.md#3-统一错误码字典api-error-catalog)）。
3. **零 PII 日志**：仅记录 `requestId`、`method`、`url`、`statusCode`、`durationMs`、`userId`、`errorCode`；严禁在任何日志级别输出简历正文、姓名、手机、邮箱或头像 Base64。
4. **迁移只增不改**：已合并的 `migrations/<system|registry|user>/*.sql` 严禁事后修改；新增迁移文件须按 3 位序号递增，并在 `apps/server/src/db/store.ts` 的单事务中幂等执行并写入 `schema_migrations`。
5. **环境变量**：默认仅绑定 `HOST=127.0.0.1`；新增配置项必须同步登记到 `.env.example` 与 `docs/06 §6`，绝不把本地 `.env` 提交 Git。

---

## 5. 前端 UI/UX、双语与交互准则

1. **视觉体系**：复用 `apps/web/src/styles/foundation.css` 的 Clean Light SaaS 变量（`--canvas`、`--surface`、`--ink`、`--muted`、`--line`、`--accent`、`--radius`、`--shadow`）及 `.panel`/`.button` 通用类；预览纸张内部样式完全交由 `@personal-resume/renderer` 控制。
2. **四态完备与防误操作**：异步视图必须具备 **Loading / Empty / Error / Success** 四态；删除、重置模板、全量覆盖等不可逆操作必须经 `ConfirmDialog` 二次确认。
3. **编辑保护与性能**：表单/编辑页接入 `useEditorGuard(dirty, save)`（支持 `Cmd/Ctrl + S` 与未保存拦截）；大体积编辑器组件使用 `React.lazy` 懒加载；新增 SPA 路由必须同步登记到 `apps/server/src/web.ts` 路由白名单。
4. **双语一致**：静态 UI 文案一律经 `useTranslate()`（英文作 `MessageKey`）并在 `apps/web/src/messages.zh-CN.json` 补齐中文键；数据层双语字段用 `useLocalizedText()`。

---

## 6. 原子功能交付闭环：按会话验证后自动 Commit + Push

**每个会话独立管理自己的提交。** 只要当前会话完成了一个独立原子功能/修复/文档单元、其变更可独立原子提交且验证完毕，开发 Agent 必须按以下顺序自动闭环交付，**工作区中其他会话的变更一律不动**：

1. **全量门禁验证**：按 [verification-and-testing.md](./verification-and-testing.md) 跑完对应层级的 `pnpm typecheck`、`pnpm test`、`pnpm build`、`pnpm format:check`（涉及 UI/路由/导出时补跑 `pnpm test:e2e`）；如触及知识锚点则同步执行 [manage-project-knowledge](../../.agents/skills/manage-project-knowledge/SKILL.md) 校验。
2. **仅暂存本会话的原子内容**：运行 `git status -s`，显式 `git add <本会话路径>`（只提交本会话调整的文件；其他会话的未提交修改保持原状不动，严禁混入 `data/`、`*.db*`、`.env`），并用 `git diff --cached --stat` 复核。
3. **按规范模板自动 `commit` + `push`**：严格套用 [git-workflow.md §3~§4](./git-workflow.md#3-conventional-commits-10-与规范提交模板) 的模板与“写/不写”清单完成提交，并立即 `git push` 推送至远端跟踪分支（任一门禁未通过或共享文件与其他会话未提交改动强耦合且不可单独自洽提交时，不越权提交对方内容并说明原因）。

---

## 7. 配套手册速查

- 跨层改动精确文件清单 → [feature-change-recipes.md](./feature-change-recipes.md)
- 测试分层与交付门禁 → [verification-and-testing.md](./verification-and-testing.md)
- 分支、Commit 模板与自动推送规范 → [git-workflow.md](./git-workflow.md)
- 代码变更后的知识库同步 → [kb-maintenance.md](./kb-maintenance.md) & [manage-project-knowledge](../../.agents/skills/manage-project-knowledge/SKILL.md)
