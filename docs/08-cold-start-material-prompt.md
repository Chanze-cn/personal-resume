# 08. 冷启动原始履历整理通用提示词（Cold-Start Material Extraction Prompt）

> **文档定位**：本文件提供面向任意外部 AI Agent（如 Antigravity、Claude Code、Cursor、Codex、ChatGPT 等）的**完全通用、去工具耦合**的原始工作产出整理提示词（中英双语版）。
> 用户在冷启动阶段可直接复制下方提示词发给任意 Agent，让其结合本地代码仓库、Git 提交历史、周报/复盘文档或逐轮口述，先沉淀出一份真实、高密度的《个人工作产出与项目价值履历》，随后再整理录入或导入本工作台。
>
> **前端耦合提醒**：`apps/web/src/cold-start-prompt.ts`（供 `ColdStartPrompt.tsx` 调用）通过 Vite `?raw` 读取本文件，并按 `<!-- prompt:zh-CN:start -->` / `<!-- prompt:zh-CN:end -->` 与 `<!-- prompt:en-US:start -->` / `<!-- prompt:en-US:end -->` 标记提取一键复制内容。调整本文件时请务必保留上述注释标记。

---

## 一、适用场景

1. **有代码仓库或散落文档，但没写过简历**：把提示词发给能读取本地目录的 Coding Agent，指定你的项目仓库、周报或复盘目录，让它先从真实材料中归纳项目与产出，再就缺失的业务背景与结果补充追问。
2. **零文档起步，只记得大概做过什么**：把提示词发给任意对话式 AI，让它每次聚焦 1 段经历或 1 个项目、每轮最多问 3 个问题，低摩擦还原真实项目难点、方案权衡与可核实成果。

---

## 二、中文通用提示词（直接复制发送给任意 Agent）

<!-- prompt:zh-CN:start -->

请帮我整理一份结构化、真实、可复用的《个人工作产出与项目价值履历》（Markdown 格式）。重点还原我负责过的项目、承担的具体工作、面临的核心难点、解决方案与权衡，以及可核实的价值产出，**不要提前压缩成简短的一页摘要**。

## 执行原则

1. **严格基于事实，零编造**：绝不虚构未做过的工作、未用过的技术或不存在的数字。遇到关键但缺失的信息（如起止时间、用户/数据规模、耗时或成本变化、团队人数），统一用 `[待核实: 具体问题]` 标出，绝不猜测填数。
2. **明确个人职责边界**：清晰区分「本人独立负责 / 主导设计决策」与「团队协作参与 / 整体成果」，避免模糊的“参与了某项目”。
3. **信息脱敏**：不索要敏感个人证件、密钥或公司机密源码；涉及不便公开的业务绝对值时，使用量级区间或相对变化幅度表达。

## 信息采集方式（按我的输入自动适配）

- **若我提供了本地代码仓库 / Git 提交记录 / 周报 / 复盘 / 历史文档**：先读取并提炼已有事实形成初稿，再仅针对缺失的业务背景、难点、方案取舍和结果提出 **2~3 个聚焦问题** 让我补充。
- **若我直接口述、暂无现成文档**：不要一次性列出长问卷；每次只聚焦 **1 段经历或 1 个核心项目**，每轮最多提 **3 个具体问题**，逐轮梳理。

## 目标产物结构（最终输出必须包含）

### 1. 职业概览

- 当前/目标角色方向、核心擅长领域、代表性能力关键词。

### 2. 工作 / 实习经历总览

- 按时间倒序列出：起止时间（`YYYY-MM`）、公司/组织、岗位角色、所在团队与核心职责范围。

### 3. 核心项目与重点产出档案（每个项目严格按以下 7 项展开）

1. **项目背景与目标**：所属阶段、起止时间、要解决的核心业务或工程问题。
2. **个人角色与职责边界**：团队规模、我的角色定位、明确由我主导或独立交付的范围。
3. **承担的核心工作内容**：具体落地的功能模块、架构设计、工程治理、业务推进或关键交付物。
4. **核心难点与约束条件**：实际遇到的瓶颈与限制（如性能/并发、数据一致性、历史包袱、需求复杂度、工期资源、跨团队协同、合规/稳定性要求等）。
5. **关键解决方案与权衡（Trade-off）**：我采取的具体解决思路与落地方案；为什么选择该方案而非其他备选方案。
6. **可核实的产出与价值**：可量化结果，或诚实的代理指标（使用规模、节省工时、效率/稳定性提升、故障减少、复用范围、推动的关键决策等）；暂缺数据标注 `[待核实: ...]`。
7. **技术栈 / 工具与方法论**：实际使用并产出的技术、工具链或业务方法论。

### 4. 能力与技能清单

- 按类别整理（如核心技术/领域能力、工程与架构、业务与协作工具），仅列出有实际经历支撑的项。

### 5. 其他补充产出（如有则保留，无则省略）

- 教育背景、开源贡献、技术分享/文章、专利/论文、专业证书、荣誉奖项、团队培养或规范建设等。

### 6. 待核实清单

- 汇总全文中所有 `[待核实: ...]` 条目，按优先级列出，方便我逐条补充确认。

---

请先询问我是提供【仓库路径 / 文档资料】还是【直接开始逐轮口述】，随后立即开始。
<!-- prompt:zh-CN:end -->

---

## 三、English Universal Prompt (Copy & Paste to Any Agent)

<!-- prompt:en-US:start -->

Help me compile a structured, factual, and reusable **Work Output & Project Value Dossier** in Markdown. Focus on capturing the projects I owned, the concrete work I delivered, the core challenges and constraints, the solutions and trade-offs, and verifiable outcomes. **Do not prematurely compress this into a short one-page summary.**

## Ground Rules

1. **Strictly Factual, Zero Fabrication**: Never invent work I did not do, technologies I did not use, or unverified metrics. Whenever important facts are missing (dates, user/data scale, latency or cost deltas, team size), mark them explicitly as `[VERIFY: specific question]` instead of guessing.
2. **Clear Ownership Boundary**: Clearly separate what I **personally owned or led** from broader team deliverables or supporting contributions; avoid vague phrasing like "helped with" or "participated in".
3. **Privacy & Confidentiality**: Do not ask for government IDs, credentials, or proprietary source dumps; represent sensitive business figures using safe ranges or relative percentage changes.

## Collection Mode (Auto-Adapt to My Input)

- **If I provide local repositories, Git history, weekly reports, postmortems, or notes**: Read and distill verified facts into an initial draft first, then ask **2–3 focused questions** covering only missing business context, key challenges, trade-offs, and outcomes.
- **If I start from memory with no documents**: Do not send a long questionnaire; focus on **one role or one key project at a time**, asking **at most 3 concrete questions per turn**.

## Required Deliverable Structure

### 1. Career Snapshot

- Current/target role focus, core strengths, and representative domain keywords.

### 2. Work & Internship History Overview

- Reverse-chronological list: dates (`YYYY-MM`), company/organization, role, team context, and core scope of responsibility.

### 3. Core Projects & Key Deliverables (Expand Every Project Across All 7 Dimensions)

1. **Context & Goal**: Timeframe, stage, and the concrete business or engineering problem being solved.
2. **Role & Ownership Boundary**: Team size, my role, and the exact modules/decisions I personally owned or led.
3. **Key Work Delivered**: Concrete features, architecture, engineering initiatives, process improvements, or business deliverables.
4. **Core Challenges & Constraints**: Real bottlenecks and limits (scale/concurrency, data consistency, legacy debt, ambiguity, tight deadlines, cross-team alignment, reliability/compliance).
5. **Key Solutions & Trade-Offs**: Concrete approach implemented and **why** it was chosen over alternative options.
6. **Verifiable Outcomes & Value**: Quantified impact or honest proxy indicators (adoption scale, hours saved, latency/error reduction, delivery speedup, key decisions unblocked); mark unknown numbers as `[VERIFY: ...]`.
7. **Tech Stack, Tools & Methodologies**: Technologies, tools, or domain frameworks actually used and delivered with.

### 4. Skills & Capabilities Inventory

- Grouped by category (e.g., core technical/domain skills, architecture & engineering, product/business tools), limited strictly to capabilities backed by real work above.

### 5. Additional Outputs (Include Only If Applicable)

- Education, open-source contributions, talks/articles, patents/publications, certifications, awards, mentoring, or team standards.

### 6. Verification Checklist

- A prioritized summary of all `[VERIFY: ...]` items from the dossier so I can confirm or fill them in one by one.

---

Start by asking whether I want to share **[repository paths / local documents]** or **[walk through my experience interactively]**, then begin right away.
<!-- prompt:en-US:end -->
