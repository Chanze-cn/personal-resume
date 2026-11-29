# Personal Resume — 个人简历快速编辑与高保真排版系统

> 本仓库为 **TypeScript + pnpm Monorepo** 全栈本地工作台，内置共享数据与双模式模板协议、同构渲染引擎、SQLite 三库物理隔离后端与 React 前端工作台。
> **AI Agent 加载本仓库后，请首先阅读 [AGENTS.md](./AGENTS.md)**，并按其中的 L0 → L1 → L2 → L3 渐进协议按需查阅 [agent-kb/](./agent-kb/README.md) 面向 Agent 的结构化知识库。

---

## 一、项目核心特性

1. **基础信息留档（Master Profile）**：结构化表单快速录入通用求职信息，并支持任意自定义字段与 4 种形态的自定义模块，留档作为生成各类简历的源数据。
2. **模板管理与开放双模式协议**：内置 6 套覆盖不同岗位风格的精美预置模板（支持三维岗位多标签筛选）；同时提供详尽的 **Template Protocol v1.0**（声明式 JSON DSL + 受限 Handlebars HTML/CSS 双模式），支持用户及 AI 按协议标准自由扩展。
3. **派生微调与实时 A4 预览**：从基础信息派生工作副本，可针对不同目标岗位裁剪经历、调整排序、局部改写文案而不污染基础留档；实时 A4 预览并一键切换模板。
4. **不可变版本追溯与高保真导出**：每次发布的简历版本均冻结「内容快照 + 模板快照」，支持版本回溯、版本 Diff 对比、一键回滚，以及通过 Playwright 无头浏览器导出 **ATS 友好、像素级一致的高保真 PDF**、JSON 备份与浏览器打印兜底。
5. **严格用户隔离与 Git 安全边界**：
   - **允许提交 Git（系统只读层）**：[seeds/](./seeds/README.md) 预置模板与标签字典、数据库迁移脚本、源码、[docs/](./docs/01-architecture-and-tech-spec.md) 与 [schemas/](./schemas/template-protocol.v1.schema.json)。启动时幂等初始化至 `data/system/system.db`，运行期只读禁止编辑。
   - **禁止提交 Git（用户隔离层）**：`data/` 与所有 `*.db*` 已在 [.gitignore](./.gitignore) 全局屏蔽；采用本地多用户免密切换，每位用户独占 `data/users/<user_id>/user.db` 与 `assets/`。编辑预置模板时自动触发 **Copy-on-Write（写时复制）**，原预置保持不变，用户库保存完整覆写副本并支持一键重置。

---

## 二、仓库目录与 Workspace 包结构

| 路径                                                   | Workspace 包名 / 定位        | 说明                                                                                                   |
| :----------------------------------------------------- | :--------------------------- | :----------------------------------------------------------------------------------------------------- |
| [AGENTS.md](./AGENTS.md)                               | Agent 第一入口（L0）         | Agent 启动必读的定位总览、5 条架构红线、渐进加载协议与任务路由表                                       |
| [agent-kb/](./agent-kb/README.md)                      | 面向 Agent 的知识库（L1/L2） | 与真实源码同步的分层知识库（项目总览、代码地图、不变量、领域切片、操作食谱与 `index.json`）            |
| [packages/protocol](./packages/protocol/README.md)     | `@personal-resume/protocol`  | 共享 Zod Schema、TypeScript 类型、双语字典与安全校验器                                                 |
| [packages/renderer](./packages/renderer/README.md)     | `@personal-resume/renderer`  | 同构渲染引擎（声明式 DSL + 受限 Handlebars），前后端共用                                               |
| [apps/server](./apps/server/README.md)                 | `@personal-resume/server`    | Fastify + `better-sqlite3` 三库隔离后端 + Playwright PDF 导出                                          |
| [apps/web](./apps/web/README.md)                       | `@personal-resume/web`       | React + Vite + Tailwind 前端工作台（表单/模板广场/定制器/预览/版本 Diff）                              |
| [seeds/](./seeds/README.md)                            | 系统只读初始化种子           | 预置标签字典、6 套预置模板 JSON 与示例基础信息（受 [seeds/manifest.json](./seeds/manifest.json) 管理） |
| [docs/](./docs/01-architecture-and-tech-spec.md)       | 工程与协议规范文档           | 完整架构设计、数据与模板协议、测试规范与工程开发标准                                                   |
| [schemas/](./schemas/template-protocol.v1.schema.json) | 机器可校验 JSON Schema       | Draft 2020-12 标准 Schema，供代码校验与 IDE 提示                                                       |
| [tests/](./tests/README.md)                            | 测试用例矩阵、夹具与 E2E     | P0/P1 核心验收用例矩阵、跨包测试夹具与 Playwright 端到端测试                                           |

---

## 三、规范文档导航（全部使用仓库相对路径）

| 序号 | 文档路径                                                                                 | 核心内容                                                                                                                                                                          |
| :--: | :--------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|  00  | [AGENTS.md](./AGENTS.md) + [agent-kb/](./agent-kb/README.md)                             | **AI Agent 入口与渐进式知识库**：L0 路由、L1 全局总览/真实代码地图/不变量、L2 领域切片与高频操作手册。                                                                            |
|  01  | [docs/01-architecture-and-tech-spec.md](./docs/01-architecture-and-tech-spec.md)         | **主技术架构与全栈开发规范**：Monorepo 结构、技术栈、SQLite 三库隔离 DDL、Copy-on-Write 机制、全部 REST API 契约、前端交互规范、Playwright PDF 渲染管线与分阶段验收标准。         |
|  02  | [docs/02-resume-data-protocol.md](./docs/02-resume-data-protocol.md)                     | **简历数据协议标准 v1.0**：基础信息、派生草稿与不可变快照的完整 JSON 数据模型、4 种自定义模块规范、中英双语映射与范例。                                                           |
|  03  | [docs/03-template-protocol-standard.md](./docs/03-template-protocol-standard.md)         | **自定义简历模板协议标准与作者指南 v1.0**：面向用户与 AI 的双模式模板编写手册（`declarative` JSON DSL + `custom-html` Handlebars/CSS），含完整范例、安全白名单与 AI 生成 Prompt。 |
|  04  | [docs/04-preset-templates-and-tags-spec.md](./docs/04-preset-templates-and-tags-spec.md) | **预置岗位标签字典与 6 套预置模板蓝图**：三维标签体系与 6 套精选预置模板的完整视觉与协议配置规范。                                                                                |
|  05  | [docs/05-testing-standard-and-case-spec.md](./docs/05-testing-standard-and-case-spec.md) | **测试体系、测试用例格式与目录规范**：四层测试金字塔、`TC-ID` 编号规则、文档/代码用例标准模板、临时 `DATA_DIR` 隔离铁律与覆盖率门禁。                                             |
|  06  | [docs/06-engineering-standards.md](./docs/06-engineering-standards.md)                   | **项目工程开发与协作标准规范**：TypeScript/命名规范、Conventional Commits、统一错误码字典、PII 日志脱敏、数据库迁移、环境变量与 UI/UX 准则。                                      |
|  07  | [tests/cases/core-acceptance-cases.md](./tests/cases/core-acceptance-cases.md)           | **核心验收测试用例矩阵（P0/P1）**：覆盖全部安全、隔离、CoW、快照与导出红线的标准化验收清单。                                                                                      |
|  08  | [schemas/resume-data.v1.schema.json](./schemas/resume-data.v1.schema.json)               | 简历数据协议 JSON Schema（Draft 2020-12）。                                                                                                                                       |
|  09  | [schemas/template-protocol.v1.schema.json](./schemas/template-protocol.v1.schema.json)   | 自定义模板协议 JSON Schema（Draft 2020-12）。                                                                                                                                     |

---

## 四、开发环境前置要求与常用命令

- **Node.js**：`>= 20.0.0`
- **pnpm**：`>= 9.0.0`

```bash
# 安装全部 Monorepo 依赖
pnpm install

# 安装 Playwright Chromium（用于后端高保真 PDF 导出）
pnpm --filter @personal-resume/server exec playwright install chromium

# 构建并启动本地工作台（http://localhost:5173/）
pnpm build
pnpm start

# 并行启动前后端开发服务
pnpm dev

# 全量类型检查、单元测试与构建
pnpm typecheck
pnpm test
pnpm build
```
