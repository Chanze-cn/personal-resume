# Playbook: 知识库维护与反漂移指南（KB Maintenance）

> 面向 Agent 的知识库只有在**持续与真实代码保持同步**时才具备最高价值。本手册规定何时、如何更新 `AGENTS.md` 与 `agent-kb/`，防止知识库退化为过时文档。
> **可执行标准 Skill**：对项目知识进行新增、整理、拆分或联动同步时，请优先按标准技能 [manage-project-knowledge](../../.agents/skills/manage-project-knowledge/SKILL.md) 及其 [同步矩阵与检查脚本](../../.agents/skills/manage-project-knowledge/references/sync-matrix-and-checklists.md) 执行。

---

## 1. 触发同步矩阵（改了什么 → 必须更新哪份 KB）

| 你完成的代码或知识改动                                             | 必须同步更新的知识库与锚点文件                                                                                                              |
| :----------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------ |
| 新增/重命名/拆分/删除 L2 知识库文档（`domains/` 或 `playbooks/`）  | `AGENTS.md`（`§4` 路由表）+ `agent-kb/README.md` + `agent-kb/index.json` + 本文件（及关联的 `README.md` / 同级 L2 互链）                    |
| 新增/调整标准 Skills（`.agents/skills/`）                          | `agent-kb/01-codebase-map.md`（`§2E`）+ `agent-kb/domains/ai-native-and-mcp.md` + `agent-kb/index.json` + `README.md`（`§二`）+ `AGENTS.md` |
| 新增/重命名/拆分源码文件或 Workspace 包                            | `agent-kb/01-codebase-map.md` + `agent-kb/index.json` + 对应 `agent-kb/domains/*.md`                                                        |
| 改动系统级红线（隔离策略、CoW 机制、安全白名单、快照或日志策略）   | `AGENTS.md`（若触及 5 大红线）+ `agent-kb/02-architecture-invariants.md` + `agent-kb/index.json`（`hardInvariants`）                        |
| 改动 `ResumeData` / `TemplateProtocol` / `Tag` Schema 或安全校验器 | `agent-kb/domains/protocol-and-data.md`（并确保 `schemas/*.json` 同步）                                                                     |
| 改动渲染器选项、Handlebars Helpers、CSS 作用域或 PDF 导出行为      | `agent-kb/domains/rendering-and-pdf.md`                                                                                                     |
| 新增/修改 REST API 端点、错误码、SQLite 表或迁移脚本               | `agent-kb/domains/backend-and-storage.md` + `agent-kb/playbooks/feature-change-recipes.md` + `agent-kb/playbooks/development-standards.md`  |
| 新增/修改前端页面路由、全局状态或预览沙箱行为                      | `agent-kb/domains/frontend-workspace.md` + `agent-kb/domains/backend-and-storage.md`（若涉及 `web.ts` 路由白名单）                          |
| 新增/删除预置模板、系统标签或示例档案                              | `agent-kb/domains/seeds-and-presets.md`                                                                                                     |
| 改动 TS/Prettier/环境变量/Git 忽略边界或工作流规范                 | `agent-kb/playbooks/development-standards.md` / `agent-kb/playbooks/git-workflow.md` + `docs/06-engineering-standards.md`                   |
| 改动根目录脚本、测试命令或测试目录结构                             | `AGENTS.md` + `agent-kb/playbooks/verification-and-testing.md` + `agent-kb/index.json` + `README.md`                                        |
| 新增或完成 `docs/specs/` 中的需求规格书或架构 RFC                  | 更新 `docs/specs/README.md` 索引与对应规格书 `Status`（实施完毕同步相关 `agent-kb/domains/*.md`）                                           |
| 消除了 `01-codebase-map.md §3` 中的某项 Spec-vs-Code 差异          | 及时从差异表中移除或更新状态                                                                                                                |

---

## 2. Agent 知识库编写准则（Token-Efficient Style）

更新任何 `agent-kb/` 文档时，严格遵守以下风格，确保对后续 Agent 极度友好：

1. **短而准，用表不用长段落**：优先用 Markdown 表格、文件→符号映射、Mermaid 简洁流程图，避免叙事性废话。
2. **保持单文件轻量化**：
   - `AGENTS.md`（L0）控制在 **100 行以内**；
   - 每篇 L1/L2 文档控制在 **60~150 行以内**，确保 Agent 单次读取零截断、低 Token 消耗。
3. **只写事实，不写猜测**：文档中的每一个文件路径、导出函数名、路由 URL、错误码和 SQLite 表名必须与源码精确一致。
4. **相对路径铁律**：所有文档互链一律使用仓库相对路径（如 `./domains/backend-and-storage.md`、`../../docs/01-architecture-and-tech-spec.md`），**严禁出现开发者本机绝对路径**。
5. **与 `docs/` 各司其职**：不要把 `docs/01~07` 的整段长篇协议复制粘贴到 `agent-kb/`；提炼核心心智模型与防踩坑边界，细节用相对路径指向 L3 `docs/` 或 `schemas/`。

---

## 3. 提交前 KB 自检清单

- [ ] `agent-kb/index.json` 是合法 JSON，且 `progressiveDisclosure`、`taskRoutes` 中引用的全部路径真实存在。
- [ ] `AGENTS.md`、`README.md`、`agent-kb/` 与 `.agents/skills/` 中的相对路径链接全部有效、无死链。
- [ ] `AGENTS.md`、目录树、技能数量描述及 `01-codebase-map.md` 与当前仓库实态完全一致、无错位。
- [ ] 无任何 `/Users/`、`/home/`、`C:\` 等本机绝对路径残留。
- [ ] 已按 `.prettierrc.json` 格式化检查通过，且文档反映的是**当前真实实现**而非历史规划假设。
