# AGENTS.md — Agent 第一入口与任务路由（L0 Bootstrap）

> **致所有加载本仓库的 AI Agent**：这是你进入 `personal-resume` 后的**第一必读文件**。请不要一次性通读 `docs/` 下 3,000+ 行原始规范，而是严格遵循下方的**分层渐进加载协议（L0 → L1 → L2 → L3）**，按需从 [`agent-kb/`](./agent-kb/README.md) 获取高精度、与当前实现同步的上下文。

---

## 1. 一句话定位与当前状态

- **项目定位**：`personal-resume` 是一个 **Local-first、本地多用户物理隔离**的个人简历快速编辑、双模式自定义模板排版、不可变版本追溯与高保真 PDF 导出工作台（TypeScript + pnpm Monorepo）。
- **当前真实状态**：**全栈业务已落地并可构建测试**（并非空骨架）。4 个 Workspace 包（`@personal-resume/protocol`、`@personal-resume/renderer`、`@personal-resume/server`、`@personal-resume/web`）、6 套预置种子模板、SQLite 三库隔离迁移与单测/集成/E2E 测试均已实现。
- **核心运行闭环**：`本地隔离用户(X-User-Id)` → `基础信息留档(Master Profile)` → `模板广场/双模式定制(CoW)` → `派生简历微调 + 同构实时 A4 预览` → `不可变双快照版本发布/Diff/回滚` → `Playwright 离线高保真 PDF / JSON 导出`。

---

## 2. 分层渐进阅读协议（Progressive Disclosure）

按任务复杂度逐层加载，避免上下文膨胀：

|  层级  | 路径                                                                                                                                                                                                                 | 何时阅读                                                             | 预期耗时/体量          |
| :----: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------- | :--------------------- |
| **L0** | 本文件 [AGENTS.md](./AGENTS.md)                                                                                                                                                                                      | **每次会话启动自动/最先必读**                                        | 极轻（~100 行）        |
| **L1** | [agent-kb/00-project-brief.md](./agent-kb/00-project-brief.md)<br>[agent-kb/01-codebase-map.md](./agent-kb/01-codebase-map.md)<br>[agent-kb/02-architecture-invariants.md](./agent-kb/02-architecture-invariants.md) | **首次接触项目或跨模块改造必读**（全局目标、真实源码映射、设计红线） | 轻（3 篇总计 ~300 行） |
| **L2** | [agent-kb/domains/](./agent-kb/README.md#知识库目录结构) 与 [agent-kb/playbooks/](./agent-kb/README.md#知识库目录结构)                                                                                               | **开始具体模块开发/修 Bug/测试前按需加载对应 1~2 篇**                | 精准按需               |
| **L3** | [docs/01~06](./README.md#三规范文档导航全部使用仓库相对路径)、[schemas/](./schemas/template-protocol.v1.schema.json)、[tests/cases/core-acceptance-cases.md](./tests/cases/core-acceptance-cases.md)                 | **需要查证协议字段极限约束、写自定义模板、核对 TC-ID 细则时查阅**    | 权威长规范             |

> 机器/自动化脚本可直接读取 [`agent-kb/index.json`](./agent-kb/index.json) 按 `taskType` 或 `sourceGlobs` 路由到对应知识文档。

---

## 3. 不可违背的 5 条架构红线（Hard Invariants）

修改任何代码前，必须确保绝不破坏以下 5 条系统不变量（详见 [agent-kb/02-architecture-invariants.md](./agent-kb/02-architecture-invariants.md)）：

1. **Git 边界洁净**：运行期数据与用户附件必须落盘在 `data/`（已 `.gitignore`），严禁写入 `seeds/` 或将 `data/`、`*.db*`、`.env` 提交 Git；文档和代码内严禁出现本机绝对路径。
2. **系统库只读 + 模板写时复制（CoW）**：`seeds/` 仅在服务启动时幂等同步至 `data/system/system.db`，随后以 `readonly: true` 打开。编辑预置模板必须写入 `data/users/<user_id>/user.db` 的完整覆写副本，保留原预置并支持重置。
3. **物理用户隔离与路径防穿越**：用户态接口强制校验 `X-User-Id` 正则、保留字黑名单、`path.resolve` 前缀断言与软链防护（`ensurePlainPath`），严禁跨用户读库或读 `assets/`。
4. **同构渲染与零 XSS/外网泄露**：前端预览与后端 Playwright PDF 必须共用 `@personal-resume/renderer`；预览 iframe 严禁 `allow-scripts`；`custom-html` 禁原型访问并经 DOMPurify 清洗，`customCss` 经安全校验与 `.resume-root` 作用域封装；Playwright 导出强制 `javaScriptEnabled: false` + `offline: true` + 全外网拦截。
5. **不可变双快照与隐私日志脱敏**：发布版本同时冻结完整 `data_snapshot_json` 与 `template_snapshot_json`，历史导出永不受后续修改影响；后端日志严禁打印姓名、手机、邮箱、正文 JSON 或头像 Base64 等 PII。

---

## 4. 任务快速路由表（Task → KB → Real Source）

| 你的任务类型                                      | 先读哪篇 L2 知识库                                                                                          | 真实核心源码路径（以实际实现为准）                                 |
| :------------------------------------------------ | :---------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------- |
| 理解项目目的、能力与代码全局                      | [00-project-brief.md](./agent-kb/00-project-brief.md) + [01-codebase-map.md](./agent-kb/01-codebase-map.md) | 全仓                                                               |
| 修改简历数据结构 / 模板协议 / 校验规则            | [domains/protocol-and-data.md](./agent-kb/domains/protocol-and-data.md)                                     | `packages/protocol/src/*`, `schemas/*.json`                        |
| 修改双模式 HTML 渲染 / CSS Scope / PDF 导出       | [domains/rendering-and-pdf.md](./agent-kb/domains/rendering-and-pdf.md)                                     | `packages/renderer/src/*`, `apps/server/src/pdf.ts`                |
| 修改 REST API / SQLite 三库 / CoW / 版本快照      | [domains/backend-and-storage.md](./agent-kb/domains/backend-and-storage.md)                                 | `apps/server/src/{app,index,web}.ts`, `apps/server/src/db/*`       |
| 修改前端页面 / 状态 / 预览画布 / 模板编辑器       | [domains/frontend-workspace.md](./agent-kb/domains/frontend-workspace.md)                                   | `apps/web/src/*`                                                   |
| 新增或调整预置模板 / 岗位标签 / 示例数据          | [domains/seeds-and-presets.md](./agent-kb/domains/seeds-and-presets.md)                                     | `seeds/manifest.json`, `seeds/tags.json`, `seeds/templates/*.json` |
| 按步骤实施跨层改动（加字段/加 API/加路由/加迁移） | [playbooks/feature-change-recipes.md](./agent-kb/playbooks/feature-change-recipes.md)                       | 见文档内精确文件检查清单                                           |
| 运行测试、排查环境、提交前自检                    | [playbooks/verification-and-testing.md](./agent-kb/playbooks/verification-and-testing.md)                   | `**/src/*.test.ts`, `tests/e2e/*`                                  |

> **关键防踩坑提示**：`docs/01` 中的部分子目录（如 `apps/server/src/routes/`、`services/`、`apps/web/src/pages/`、`stores/`）仅为早期骨架占位 `.gitkeep`，**实际源码采用了更紧凑的扁平模块布局**。查找或修改文件前务必以 [agent-kb/01-codebase-map.md](./agent-kb/01-codebase-map.md) 为准。

---

## 5. 标准开发与验收命令

```bash
pnpm install              # 安装全部 Workspace 依赖
pnpm dev                  # 构建共享包并并行启动前后端开发服务 (server:3001 + web:5173)
pnpm build && pnpm start  # 单进程构建并托管前后端工作台 (http://127.0.0.1:5173)
pnpm typecheck            # 构建共享包并全仓严格类型检查
pnpm test                 # 构建共享包并运行全部单测与集成测试
pnpm test:e2e             # 全量构建并运行 Playwright E2E 测试
pnpm format:check         # 检查 Prettier 代码格式
git status -s             # 提交前确认不含 data/、*.db*、.env
```

---

## 6. 知识库同步义务（Anti-Drift Rule）

凡是修改了**模块结构、数据库表/迁移、API 契约、协议字段、安全约束或前端路由**，完成代码与测试后必须同步更新 [`agent-kb/`](./agent-kb/README.md) 中对应的文档与 [`agent-kb/index.json`](./agent-kb/index.json)（维护细则见 [playbooks/kb-maintenance.md](./agent-kb/playbooks/kb-maintenance.md)）。
