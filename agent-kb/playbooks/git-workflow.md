# Playbook: Git 管理与协作工作流规范（Git Workflow）

> **适用任务**：创建分支、暂存改动、编写 Commit Message、合并代码、处理多任务并行隔离或执行提交前安全核查。
> **真实依据**：`.gitignore`、`.env.example`、`package.json`、`git log` 提交历史
> **L3 权威规范**：[docs/06-engineering-standards.md §2](../../docs/06-engineering-standards.md#2-git-工作流与-conventional-commits-规范)

---

## 1. Git 边界与零污染红线（Hard Invariant 1）

| 分类                        | 目录 / 文件模式                                                                                                      | 规则                                                         |
| :-------------------------- | :------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------- |
| **允许提交（源码/只读）**   | `packages/`、`apps/`、`seeds/`、`schemas/`、`docs/`、`agent-kb/`、`.agents/skills/`、`tests/`、`.env.example`        | 受版本控制；跨文件引用仅允许使用仓库相对路径                 |
| **严禁提交（运行期/本地）** | `data/`、`*.db`、`*.db-shm`、`*.db-wal`、`*.sqlite*`、`.env`、`.env.local`、`.env.*.local`、`dist/`、`test-results/` | 已在 `.gitignore` 屏蔽；严禁 `git add -f` 强行追踪           |
| **隐私与路径禁令**          | 个人真实简历、真实手机号/邮箱、头像二进制、`/Users/...`、`C:\...` 等本机绝对路径                                     | 提交前必须人工与命令双重自检，严禁进入任何 commit 或文档注释 |

---

## 2. 分支策略与并行隔离

| 分支模式                 | 用途与生命周期                                                      | 示例                                        |
| :----------------------- | :------------------------------------------------------------------ | :------------------------------------------ |
| `main`                   | 受保护主干：必须始终可 `pnpm build`、可 `pnpm test`、无运行期脏数据 | `main`                                      |
| `feat/<short-topic>`     | 新功能开发（阶段交付可用 `feat/phase<N>-<short-topic>`）            | `feat/phase1-mcp-server`, `feat/pdf-margin` |
| `fix/<short-topic>`      | 缺陷修复与安全边界回归修复                                          | `fix/cow-reset-tag-cleanup`                 |
| `refactor/<short-topic>` | 无行为变化的结构重构与模块拆分                                      | `refactor/diff-engine-extract`              |
| `docs/<short-topic>`     | `docs/`、`agent-kb/`、`AGENTS.md`、`.agents/skills/` 文档与知识更新 | `docs/dev-and-git-standards`                |
| `chore/<short-topic>`    | 依赖升级、脚本调整、格式化与构建配置维护                            | `chore/prettier-format-pass`                |

- **小步快合**：单个分支聚焦单一目标，合入 `main` 后及时清理已合并的本地/远端功能分支。
- **并行开发隔离**：多任务或多 Agent 同时改动仓库时，优先使用独立分支或 `git worktree` 隔离工作区；严禁把未完成的其他任务 WIP 文件混入当前提交。

---

## 3. Conventional Commits 1.0 与规范提交模板

### 3.1 标题格式与本仓 Scope 字典

```text
<type>(<scope>): <concise imperative subject, <= 72 chars>
```

| 字段        | 允许值（结合本仓真实目录）                                                                                                   |
| :---------- | :--------------------------------------------------------------------------------------------------------------------------- |
| **`type`**  | `feat` · `fix` · `docs` · `style` · `refactor` · `perf` · `test` · `build` · `ci` · `chore` · `revert`                       |
| **`scope`** | `protocol` · `renderer` · `server` · `web` · `mcp` · `skills` · `seeds` · `kb` · `docs` · `tests` · `repo`（全局变更可省略） |

### 3.2 标准 Commit Message 模板

```text
<type>(<scope>): <concise imperative summary>

Why:
- <变更动机、解决的问题或 Bug 根因>

What:
- <核心原子改动点 1（模块/文件级概述）>
- <核心原子改动点 2（含同步更新的测试 / Schema / agent-kb）>

Verification:
- <实际执行并通过的命令与结果，如 pnpm typecheck && pnpm test (pass)>

# 可选 Footer（仅在适用时填写）：
# BREAKING CHANGE: <兼容性破坏说明与迁移步骤>
# Refs: <关联 Issue / TC-ID>
```

### 3.3 Commit Message 写什么 vs 不写什么

| 类别       | 规范细则                                                                                                                                                                                                                                      |
| :--------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **必须写** | ① 准确的 `<type>(<scope>): <subject>`（英文祈使句、首字母小写、末尾无句号）；② `Why`（为何改）；③ `What`（模块级核心改动与同步文档）；④ `Verification`（**仅写实际跑过且通过的命令**）；⑤ 破坏性变更时的 `BREAKING CHANGE:`                   |
| **严禁写** | ① 任何 PII 或凭证（姓名/手机/邮箱/简历正文/Token）；② 本机绝对路径（`/Users/...`、`C:\...`）；③ 空洞标题（`update`、`fix bug`、`wip`）；④ 逐行代码流水账、大段 Diff 或日志粘贴；⑤ **未实际执行的虚假验证项**；⑥ 工作区里未暂存的无关 WIP 内容 |

---

## 4. 按会话独立管理的原子自动 Commit + Push 纪律

1. **每个会话单独管理提交**：工作区可能存在其他会话的未提交改动；本会话**只提交本次完成的原子内容，其他会话的变更一律不动**（不顺手暂存、不回退、不一起提交）。
2. **验证完毕即自动原子提交并推送**：当且仅当本会话已完成、涉及的变更可独立构成一次自洽的原子提交，且第 5 节门禁与知识库同步校验**全部通过**后，自动执行 `git commit` + `git push`（推送至当前分支对应远端分支，严禁向 `main` 强推）。
3. **精准暂存、禁止盲目 `git add .`**：提交前必先运行 `git status -s`，显式 `git add <本会话路径>`（仅限本会话产生的源码 + 对应测试 + 同步的 Schema / `agent-kb`），再用 `git diff --cached --stat` 逐项复核，杜绝夹带其他会话改动、`data/`、`.DS_Store` 或无关 `pnpm-lock.yaml` 漂移。
4. **共享文件耦合与失败阻断**：
   - 若共享文件（如 `AGENTS.md`、`agent-kb/index.json`）混入了其他会话的未提交改动，仅在能独立分离且提交后仓库自洽（无死链/无断编译）时暂存本会话改动块；否则不越权打包对方改动，保留原状并向用户说明。
   - 只要任一类型检查、测试、格式或安全边界检查未通过，**立即中止自动提交与推送**。

---

## 5. 提交与合并前强制门禁（Pre-Commit / Pre-PR Gate）

```bash
# 1. 类型、测试、构建与格式（纯文档改动至少跑 prettier --check、KB 校验与第 3 步）
pnpm typecheck
pnpm test
pnpm build
pnpm format:check

# 2. 涉及路由 / UI / 导出链路时必跑 E2E
pnpm test:e2e

# 3. 核查知识库同步、绝对路径与 Git 安全边界
git status -s
git diff --cached --stat
```

> 若本次变更触及架构、接口、路由、Schema、命令或 Skills，提交前必须先按 [manage-project-knowledge](../../.agents/skills/manage-project-knowledge/SKILL.md) 完成知识库联动同步与校验（详细测试命令见 [verification-and-testing.md](./verification-and-testing.md)）。

---

## 6. 高危操作红线与误操作应急处置

- **严禁事项**：
  - 禁止向 `main` 执行 `git push --force` / `git push -f` 或改写已推送到远端的公共提交历史。
  - 禁止使用 `--no-verify` 绕过门禁，或在存在未解决冲突标记时强行提交。
- **应急处置**：
  - **误暂存 `data/`、`.env` 或无关文件**：执行 `git restore --staged <path>` 移出暂存区（保留工作区文件）。
  - **刚在本地误提交（尚未推送）**：执行 `git reset --soft HEAD~1` 退回暂存区，剔除敏感/无关文件后重新提交。
  - **敏感文件已推送远端**：立即通知仓库维护者清理远端历史、强制更新 `.gitignore` 并轮换受影响的密钥/Token。
