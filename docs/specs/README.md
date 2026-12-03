# 可执行需求规格与架构 RFC 目录（`docs/specs/`）

> 本目录用于存放由 **AI 产品经理 & 系统架构师角色**（[act-as-pm-architect](../../.agents/skills/act-as-pm-architect/SKILL.md)）与用户对齐细节后产出的**增量可执行文档**，供开发 Agent 直接承接、实现、验收与回写知识库。
> 基础常青规范请查阅上层 `docs/01~08`；本目录专注**单次迭代需求规格**与**架构升级 RFC**。

---

## 1. 文件命名与状态流转

| 文档类型              | 命名约定                     | 适用场景                                                  |
| :-------------------- | :--------------------------- | :-------------------------------------------------------- |
| **功能需求规格书**    | `<short-kebab-topic>.md`     | 明确的新功能、页面交互、API/数据模型扩展或 AI-Native 迭代 |
| **架构升级/重构 RFC** | `rfc-<short-kebab-topic>.md` | 跨包重构、协议演进、存储/安全/性能架构升级与方案权衡      |

状态流转：`draft`（对齐中）→ `approved`（已确认，可交付开发 Agent 执行）→ `in-progress`（开发中）→ `implemented`（已上线验收并同步 `agent-kb/`）。

---

## 2. 开发 Agent 承接执行协议

当用户把本目录中的某份 `approved` 文档交给开发 Agent 执行时，开发 Agent 应按以下顺序落地：

1. 阅读 [AGENTS.md](../../AGENTS.md)、本目标规格书，以及规格书中引用的 `agent-kb/` L2 切片与 [development-standards.md](../../agent-kb/playbooks/development-standards.md)。
2. 严格按规格书的 **协议/DB/API 契约**、**五大架构红线检查项** 与 **逐文件实施清单** 实现代码与 `TC-*` 自动化测试。
3. 运行规格书要求的验证门禁（`pnpm typecheck`、`pnpm test`、`pnpm build`、`pnpm format:check` 及按需 `pnpm test:e2e`）。
4. 按 [manage-project-knowledge](../../.agents/skills/manage-project-knowledge/SKILL.md) 同步受影响的 `agent-kb/` 锚点，并将规格书顶部 `Status` 更新为 `implemented`。
5. 按 [git-workflow.md](../../agent-kb/playbooks/git-workflow.md) 执行本会话独立原子 `commit` + `push`。

---

## 3. 规格与 RFC 索引

| 文档                                                             | 类型     | 状态       | 概要                                                                                                          |
| :--------------------------------------------------------------- | :------- | :--------- | :------------------------------------------------------------------------------------------------------------ |
| [apple-inspired-ui-redesign.md](./apple-inspired-ui-redesign.md) | 功能规格 | `approved` | 基于 [docs/09-frontend-design-system.md](../09-frontend-design-system.md) 的 Apple 风格极简视觉与交互改造方案 |
