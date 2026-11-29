# Agent Knowledge Base (`agent-kb/`)

> 本目录是专门面向 AI Coding Agent 设计的**高密度、渐进式项目知识库**。与 `docs/` 中 3,000+ 行的原始立项规范不同，`agent-kb/` 以**当前真实代码实现为事实源**，按「全局认知 → 领域切片 → 任务食谱 → 机器索引」组织，帮助 Agent 用最少上下文 Token 在数秒内精准理解项目目的、设计边界与改动落点。

---

## 设计原则（Agent-First Best Practices）

1. **渐进披露（Progressive Disclosure）**：分为 L0 → L1 → L2 → L3 四层，禁止把全仓规范一次性塞入上下文。
2. **代码实态优先（Reality Over Plan）**：清晰标注 `docs/` 原始规划与实际落盘代码之间的差异（Spec-vs-Code Drift），防止 Agent 搜索或编辑不存在的路径。
3. **不变量显式化（Explicit Invariants）**：将安全边界、物理隔离、Copy-on-Write、不可变快照等不可违背的约束集中提炼，避免修改功能时无意击穿红线。
4. **任务驱动路由（Task-to-File Routing）**：提供按任务类型直达文件、符号和验证命令的食谱与机器可读 `index.json`。
5. **反漂移维护（Anti-Drift）**：任何结构/契约/路由变更都对应明确的同步更新规则（见 [playbooks/kb-maintenance.md](./playbooks/kb-maintenance.md)）。

---

## 知识库目录结构

```text
AGENTS.md                               # [L0] Agent 自动加载的强制第一入口、红线与任务路由
agent-kb/
├── README.md                           # 本文件：知识库使用协议与结构索引
├── index.json                          # [机器可读] 任务/源码路径/文档/命令的结构化索引
├── 00-project-brief.md                 # [L1] 项目目的、业务闭环、核心能力矩阵与运行模式
├── 01-codebase-map.md                  # [L1] 真实 Monorepo 代码地图、核心符号与 Spec/实现差异表
├── 02-architecture-invariants.md       # [L1] 五大系统不变量、数据隔离、CoW 与安全边界
├── domains/                            # [L2 按需加载 — 领域深度切片]
│   ├── protocol-and-data.md            # @personal-resume/protocol：数据协议、双模式模板 Schema 与安全校验
│   ├── rendering-and-pdf.md            # @personal-resume/renderer + pdf.ts：同构渲染与离线 PDF 导出
│   ├── backend-and-storage.md          # @personal-resume/server：三库 SQLite、迁移、REST API 与错误码
│   ├── frontend-workspace.md           # @personal-resume/web：路由、状态、A4 沙箱预览与代码编辑器 Lint
│   └── seeds-and-presets.md            # seeds/：三维岗位标签、6 套预置模板与启动幂等同步
└── playbooks/                          # [L2 按需加载 — 操作手册 SOP]
    ├── feature-change-recipes.md       # 高频跨层改动食谱（精确涉及文件与注意事项）
    ├── verification-and-testing.md     # 测试分层、TC-ID 映射、本地排障与提交前门禁
    └── kb-maintenance.md               # 知识库更新触发条件与反漂移自检清单
```

---

## 与 `docs/` 的分工关系

| 目录                          | 定位                                                          | 适用场景                                                   |
| :---------------------------- | :------------------------------------------------------------ | :--------------------------------------------------------- |
| **`AGENTS.md` + `agent-kb/`** | 面向 Agent 的**现行运行态知识库**（精炼、同步代码、任务导向） | 快速建立心智模型、定位修改文件、遵守架构不变量、运行验收   |
| **`docs/01~06` + `schemas/`** | **权威原始规范与协议参考手册**（L3 深度查阅）                 | 查阅完整字段定义与示例、编写新自定义模板、核对详细验收用例 |

---

## 推荐阅读路径

- **首次接手仓库（全貌理解）**：`AGENTS.md` → `00-project-brief.md` → `01-codebase-map.md` → `02-architecture-invariants.md`
- **定点开发/修复 Bug**：`AGENTS.md` 查路由表 → 读 1 篇对应 `domains/*.md` + `playbooks/feature-change-recipes.md` → 直接读目标源码
- **验证与交付**：读 `playbooks/verification-and-testing.md` → 运行命令门禁 → 若改了架构/接口则按 `playbooks/kb-maintenance.md` 同步 KB
