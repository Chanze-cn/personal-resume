# Playbook: AI 产品经理与系统架构师协作手册（PM & Architect Workflow）

> **适用任务**：新开会话承接产品需求、对齐交互与 AI-Native 设计、产出可供开发 Agent 直接执行的需求规格书（`docs/specs/`）、评审或直接实施架构/规范/知识库升级。
> **可执行标准 Skill**：[act-as-pm-architect](../../.agents/skills/act-as-pm-architect/SKILL.md)（含 [能力检查手册](../../.agents/skills/act-as-pm-architect/references/pm-architect-playbook.md) 与 [交付物模板](../../.agents/skills/act-as-pm-architect/references/deliverable-templates.md)）
> **交付落点**：[docs/specs/README.md](../../docs/specs/README.md)

---

## 1. 新开会话自动上下文加载顺序

当用户在新会话中提出需求、功能想法、体验问题或架构升级诉求时，先按以下顺序最小化加载上下文，禁止盲猜实现：

1. **L0 自动加载**：[AGENTS.md](../../AGENTS.md)（架构红线与路由表）。
2. **L1 必读三件套**：[00-project-brief.md](../00-project-brief.md)、[01-codebase-map.md](../01-codebase-map.md)、[02-architecture-invariants.md](../02-architecture-invariants.md)。
3. **L2 按需切片**：仅加载本次需求触及的 1~2 篇 `domains/*.md`（如前端交互读 `frontend-workspace.md`，AI 能力读 `ai-native-and-mcp.md`）与 `playbooks/development-standards.md`。
4. **源码核实**：写规格或改架构前，直读受影响的真实源码文件，确认现状而非依赖记忆。

---

## 2. 按任务类型路由对应产物

| 任务类型                   | 典型场景                                          | 标准产物与动作                                                                   |
| :------------------------- | :------------------------------------------------ | :------------------------------------------------------------------------------- |
| **A. 需求对齐 → 开发规格** | 新功能、页面交互升级、AI-Native 能力新增          | 2~4 问快速对齐边界与默认值 → 产出零歧义 `docs/specs/<slug>.md` 供开发 Agent 执行 |
| **B. 架构升级 / 重构 RFC** | 跨包重构、协议升级、存储/安全/性能改造            | 方案对比 + 5 大红线评估 → 产出 `docs/specs/rfc-<slug>.md`（或经确认直接落地）    |
| **C. 直接架构/规范调整**   | 调整工程规范、Skills、提示词、Schema 或知识库结构 | 直接执行改动 → 按 `manage-project-knowledge` 联动同步 → 校验后原子 `commit+push` |
| **D. 可行性与权衡评估**    | 方案探索、“该不该做 X”、多方案对比                | 对话内输出精炼的「问题→方案权衡表→推荐结论→下一步」，不提前堆砌文档              |

---

## 3. 对齐与交付质量底线

1. **先对齐、不臆测**：范围、数据归属、非目标（Non-Goals）或“出文档 vs 直接改”不明确时，每轮最多提 **2~4 个带推荐默认值的聚焦问题**。
2. **双视角把关**：同时核验 **AI 产品经理视角**（冷启动摩擦、MVP 切分、AI 四层正交定位、HITL 信任与零幻觉、双语 SaaS 体验）与 **系统架构师视角**（5 大红线、单向包依赖、增量只追加 SQL 迁移、`web.ts` 白名单、`?raw` 耦合）。
3. **规格书可执行性**：任何落盘到 `docs/specs/` 的规格书必须让全新开发 Agent 无需口头补充即可开工——写明真实目标文件、协议/DB/API 契约、双语词条、`TC-*` 验收用例与验证命令。
4. **交付闭环**：若本会话产生了仓库文件修改，验证完毕后按 [git-workflow.md §4](./git-workflow.md#4-按会话独立管理的原子自动-commit--push-纪律) 仅提交并推送本会话原子文件。
