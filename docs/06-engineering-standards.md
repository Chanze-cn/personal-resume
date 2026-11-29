# 06. 项目工程开发与协作标准规范

> **文档定位**：本文件确立 `personal-resume` 的编码风格、跨层命名规范、Git 工作流、统一错误码字典、隐私脱敏日志规范、数据库迁移规约、环境变量标准以及前端 UI/UX 体验准则，确保不同阶段接入的开发 Agent 产出风格高度一致、可直接维护的代码。

---

## 1. 代码风格与命名规范

### 1.1 TypeScript 与静态检查红线

1. **严禁 `any`**：禁止使用显式或隐式 `any`；面对未知 JSON 输入必须使用 `unknown` 并通过 `@personal-resume/protocol` 的 Zod Schema 收窄类型。
2. **显式导出边界类型**：所有跨包导出的函数与服务接口必须显式声明参数与返回类型，并优先使用 `import type { ... }` 导入纯类型。
3. **格式化统一**：仓库根目录配置了 [.prettierrc.json](../.prettierrc.json) 与 [.editorconfig](../.editorconfig)（2 空格缩进、单引号、分号、尾逗号 `all`、单行宽度 `100`、LF 换行）。
4. **函数与文件内聚**：单文件建议不超过 400 行，超过时按领域职责拆分子模块；渲染器核心纯函数禁止副作用（不读磁盘、不发网络请求、不修改入参对象）。

### 1.2 跨层命名约定（唯一标准，严禁混用）

| 层级 / 对象                     | 命名风格                             | 正确示例                                                  |
| :------------------------------ | :----------------------------------- | :-------------------------------------------------------- |
| 普通 TS 文件与目录              | `kebab-case`                         | `template-service.ts`, `user-db-pool.ts`, `custom-html/`  |
| React 组件文件与组件名          | `PascalCase`                         | `StudioPage.tsx`, `ResumePreviewCanvas.tsx`               |
| React Hooks 文件与函数          | 文件 `use-*.ts`，函数 `useXxx`       | `use-active-user.ts` -> `export function useActiveUser()` |
| 测试文件                        | `<domain>.<layer>.test.ts`           | `template-cow.integration.test.ts`                        |
| TS 类型 / 接口 / Zod Schema     | `PascalCase`（Schema 后缀 `Schema`） | `ResumeData`, `ResumeDataSchema`                          |
| 常量与错误码                    | `UPPER_SNAKE_CASE`                   | `USER_ID_REGEX`, `SYSTEM_RESOURCE_READONLY`               |
| SQLite 表名与列名               | `snake_case`（表名复数）             | `resume_versions`, `template_snapshot_json`               |
| REST API URL 路径               | `kebab-case`（资源名复数）           | `/api/v1/resumes/:id/sync-profile`                        |
| REST API JSON 字段              | `camelCase`                          | `originTemplateId`, `canResetToPreset`                    |
| CSS 自定义变量（Design Tokens） | `--<group>-<token>` (`kebab-case`)   | `--color-primary`, `--space-section-gap`                  |

---

## 2. Git 工作流与 Conventional Commits 规范

### 2.1 分支策略

- `main`：主干分支，必须始终保持可构建、可测试、无运行期脏数据。
- 功能分支：`feat/phase<N>-<short-topic>`（如 `feat/phase1-protocol-schemas`、`feat/phase3-server-cow`）
- 修复分支：`fix/<short-topic>`
- 文档分支：`docs/<short-topic>`

### 2.2 Commit Message 格式（Conventional Commits 1.0）

```text
<type>(<scope>): <concise imperative subject>
```

- **`type`**：`feat` | `fix` | `docs` | `style` | `refactor` | `perf` | `test` | `build` | `ci` | `chore`
- **`scope`**：`protocol` | `renderer` | `server` | `web` | `seeds` | `docs` | `tests` | `repo`
- **示例**：
  - `feat(protocol): implement ResumeData and TemplateProtocol zod schemas`
  - `feat(server): add copy-on-write template override and reset endpoints`
  - `test(server): add user physical isolation and immutable snapshot integration tests`

### 2.3 提交前强制门禁（严禁跳过）

每次提交代码之前必须全部满足：

1. `pnpm typecheck` 零报错。
2. `pnpm test` 全部通过（含所有对应阶段的 P0/P1 测试用例）。
3. `git status` 检查确认 **绝不包含 `data/`、`*.db*`、`.env` 或任何用户个人测试数据**。
4. 文档与源码中 **绝不包含开发者本机绝对路径**（如 `/Users/...`、`C:\...`），所有跨文件引用必须使用仓库相对路径。

---

## 3. 统一错误码字典（API Error Catalog）

所有后端 API 失败响应必须严格遵守信封格式 `{ "ok": false, "error": { "code", "message", "details?" } }`，并使用以下标准错误码：

| Error Code                  | HTTP Status | 触发场景                                                                                 |
| :-------------------------- | :---------: | :--------------------------------------------------------------------------------------- |
| `VALIDATION_ERROR`          |    `400`    | 请求参数、ResumeData 或 TemplateProtocol 未通过 Zod 校验（`details` 返回字段级错误数组） |
| `INVALID_USER_ID`           |    `400`    | `X-User-Id` 或创建用户 ID 不符合安全正则或命中保留字                                     |
| `INVALID_TEMPLATE_SECURITY` |    `400`    | 模板 `customCss` 含 `@import`/`expression()`/外网 URL 或非法危险构造                     |
| `USER_CONTEXT_REQUIRED`     |    `401`    | 访问用户隔离接口时缺失 `X-User-Id` Header                                                |
| `SYSTEM_RESOURCE_READONLY`  |    `403`    | 尝试删除系统预置模板、系统标签或直接写入只读系统库                                       |
| `FORBIDDEN_ASSET_ACCESS`    |    `403`    | 尝试跨用户读取其他用户的 `assets/` 路径或非法路径穿越                                    |
| `USER_NOT_FOUND`            |    `404`    | 指定本地用户不存在                                                                       |
| `TEMPLATE_NOT_FOUND`        |    `404`    | 模板不存在于系统库及当前用户库                                                           |
| `RESUME_NOT_FOUND`          |    `404`    | 简历工作副本不存在                                                                       |
| `VERSION_NOT_FOUND`         |    `404`    | 历史版本快照不存在                                                                       |
| `ASSET_NOT_FOUND`           |    `404`    | 静态资源不存在                                                                           |
| `USER_ALREADY_EXISTS`       |    `409`    | 创建本地用户时 `id` 已被占用                                                             |
| `TEMPLATE_ID_CONFLICT`      |    `409`    | 新建自定义模板 `id` 与已有模板冲突                                                       |
| `PAYLOAD_TOO_LARGE`         |    `413`    | 上传头像超过 5MB 或请求体超限                                                            |
| `UNSUPPORTED_MEDIA_TYPE`    |    `415`    | 上传文件 MIME 不在 `image/png, image/jpeg, image/webp` 白名单                            |
| `PDF_ENGINE_UNAVAILABLE`    |    `503`    | Playwright Chromium 未安装或不可用（前端据此展示安装提示与浏览器打印兜底）               |
| `INTERNAL_SERVER_ERROR`     |    `500`    | 未预期的服务端内部异常（不向前端泄露堆栈详情）                                           |

---

## 4. 结构化日志与隐私（PII）脱敏规范

后端使用 Fastify 内置 Pino 结构化 JSON 日志：

1. **必打字段**：`requestId`、`method`、`url`、`statusCode`、`durationMs`、`userId`（仅安全 slug，不记录昵称外的敏感信息）、`errorCode`。
2. **严格 PII 脱敏红线**：**禁止在任何日志级别（含 `debug` / `error`）输出**用户的简历正文（`data_json`）、姓名、手机号、邮箱、期望薪资、出生年月或上传图片 Base64 数据。仅允许记录记录 ID、区块数量、数据字节大小与校验失败字段路径（如 `basics.email`）。

---

## 5. 数据库迁移与演进规范

三套独立数据库迁移脚本分别存放于：

- `apps/server/src/db/migrations/system/`
- `apps/server/src/db/migrations/registry/`
- `apps/server/src/db/migrations/user/`

迁移铁律：

1. **文件命名**：`<4位递增序号>_<snake_case描述>.sql`，如 `0001_init.sql`、`0002_add_resume_tags.sql`。
2. **只增不改**：已经合并进 `main` 的迁移文件严禁事后修改，任何表结构调整必须新增下一个序号的 SQL 文件。
3. **事务原子执行**：每条迁移在单个事务中执行，并向 `schema_migrations(version, applied_at)` 写入记录；失败则整事务回滚并阻止服务启动。

---

## 6. 环境变量配置标准

环境变量样例维护在仓库根目录 [.env.example](../.env.example)（提交 Git）；本机覆盖文件 `.env` 严格禁止提交 Git。

| 变量名                       | 默认值                  | 说明                                                                  |
| :--------------------------- | :---------------------- | :-------------------------------------------------------------------- |
| `PORT`                       | `3001`                  | Fastify 后端监听端口                                                  |
| `HOST`                       | `127.0.0.1`             | 默认仅绑定本机回环地址，保障本地多用户安全                            |
| `DATA_DIR`                   | `./data`                | 运行期 SQLite 与用户资产根目录（测试时覆写为 `os.tmpdir()` 临时目录） |
| `LOG_LEVEL`                  | `info`                  | Pino 日志级别（`debug \| info \| warn \| error`）                     |
| `PLAYWRIGHT_MAX_CONCURRENCY` | `2`                     | PDF 渲染最大并发数                                                    |
| `PLAYWRIGHT_IDLE_TIMEOUT_MS` | `600000`                | 无头浏览器空闲自动回收时间（毫秒，默认 10 分钟）                      |
| `VITE_API_BASE_URL`          | `http://127.0.0.1:3001` | 前端开发代理与请求基址                                                |

---

## 7. 前端 UI/UX 设计与交互准则

1. **视觉基调**：现代专业效率工具风格（清爽白/冷灰画布 + 清晰信息层级 + 适度微阴影与圆角），保证用户视觉焦点集中在右侧高保真 A4 简历画布本身，宿主 UI 不喧宾夺主。
2. **四态完备**：所有异步数据视图必须显式实现 **Loading（骨架屏）**、**Empty（引导操作空状态）**、**Error（可读错误提示 + 重试按钮）** 与 **Success（即时保存状态反馈）**。
3. **防误操作保护**：删除用户、删除简历、重置已覆写的预置模板、用基础信息全量覆盖草稿等不可逆操作，必须弹出明确的二次确认对话框。
4. **高效编辑快捷键**：
   - `Cmd/Ctrl + S`：在基础信息页、模板编辑器、简历工作台内触发立即保存（阻止浏览器默认保存网页弹窗）。
   - 未保存更改离开页面时给出友好提示。
5. **双语一致性**：界面所有可见文案、按钮、占位符、提示语与错误文案必须全部走 `react-i18next` 词典（`zh-CN` / `en-US`），禁止在 JSX 中散落硬编码未国际化的文案。

---

## 8. 开发 Agent 阶段交付标准

每个 Phase 交付时，开发 Agent 应完成以下动作：

1. 实现该 Phase 规划模块与对应 [tests/cases/core-acceptance-cases.md](../tests/cases/core-acceptance-cases.md) 中的自动化测试用例。
2. 运行 `pnpm typecheck` 与 `pnpm test` 确认全部通过，并检查覆盖率达到 [05-testing-standard-and-case-spec.md §6](./05-testing-standard-and-case-spec.md#6-覆盖率与质量门禁要求) 要求。
3. 若新增了接口字段、配置项或种子文件，同步更新 `docs/` 与 `schemas/` 保持文档即事实。
4. 按 Conventional Commits 规范做原子化提交（每个 Phase 至少 1 个清晰 commit）。
