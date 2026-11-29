# PM & Architect Deliverable Templates

Load this reference during Phase 3 of `act-as-pm-architect` to generate zero-ambiguity specifications for Dev Agents or architecture upgrade RFCs.

---

## Template A: Dev-Agent-Executable Feature Spec (`docs/specs/<slug>.md`)

```markdown
# Spec: <Feature Title>

- **Status**: `draft` | `approved` | `in-progress` | `implemented`
- **Owner Role**: AI Product Manager & System Architect
- **Target Packages**: `@personal-resume/<pkg1>`, `@personal-resume/<pkg2>`
- **Related KB / L3 Specs**: [agent-kb/01-codebase-map.md](../../agent-kb/01-codebase-map.md), ...

---

## 1. Problem Statement & Product Goals

- **User Pain Point**: <1–2 crisp sentences>
- **Primary Goal (P0)**: <Exact user-visible outcome>
- **Non-Goals (Out of Scope)**:
  - <Explicitly excluded item 1>
  - <Explicitly excluded item 2>

---

## 2. User Flow, UI/UX & Bilingual Requirements

- **Entry Points & Routes**: <Exact route / page / button placement; note if `apps/server/src/web.ts` whitelist needs update>
- **Interaction Flow**:
  1. <Step 1>
  2. <Step 2>
- **Four States & Safety**:
  - Loading / Empty / Error / Success behavior
  - Destructive confirmation (`ConfirmDialog`) & unsaved guard (`useEditorGuard`) if applicable
- **Bilingual Copy (`zh-CN` / `en-US`)**: List required `MessageKey` additions for `apps/web/src/messages.zh-CN.json` (if UI changes).

---

## 3. Technical Design & Exact Contracts

### 3.1 Protocol / Schema Changes (if any)

- Exact Zod field additions (`.optional()` for backward compatibility) + `schemas/*.json` updates.

### 3.2 Database & Migration Changes (if any)

- Target DB (`system.db` / `registry.db` / `user.db`), new additive migration filename `00N-<kebab-desc>.sql`, table DDL, indexes, and `store.ts` registration.

### 3.3 REST API / MCP / AI-Native Contracts (if any)

- Method, Path (under `scoped` if user-private), Request DTO, Response `{ ok: true, data }`, Error Codes (`ApiError`).
- AI-Native 4-layer placement (MCP / Skill / Subagent / Harness) if applicable.

### 3.4 Five Hard Invariants Check

- [ ] Git boundary & zero local absolute paths
- [ ] Readonly `system.db` & CoW preset safety
- [ ] `X-User-Id` isolation & `ensurePlainPath` / asset protection
- [ ] Isomorphic renderer & zero XSS / offline PDF sandbox
- [ ] Immutable dual snapshots & zero PII in logs

---

## 4. File-by-File Implementation Plan (For Dev Agent)

| Step | Action (`Create` / `Modify`) | Exact Repo-Relative Path | Concrete Responsibility |
| :--- | :--------------------------- | :----------------------- | :---------------------- |
| 1    | Modify / Create              | `packages/...`           | ...                     |
| 2    | Modify / Create              | `apps/server/...`        | ...                     |
| 3    | Modify / Create              | `apps/web/...`           | ...                     |

---

## 5. Acceptance Criteria & Test Cases (`TC-*`)

| TC-ID           | Priority | Layer (`unit`/`int`/`e2e`) | Scenario & Expected Result |
| :-------------- | :------: | :------------------------: | :------------------------- |
| `TC-<AREA>-001` |    P0    |     unit / integration     | ...                        |
| `TC-<AREA>-002` |    P0    |       e2e / security       | ...                        |

---

## 6. Dev Agent Verification & Delivery Checklist

- [ ] Run `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm format:check` (and `pnpm test:e2e` if UI/routes/export touched).
- [ ] Sync affected `agent-kb/` anchors via `manage-project-knowledge` and update this spec's `Status` to `implemented`.
- [ ] Follow `agent-kb/playbooks/git-workflow.md §4`: stage only this session's atomic files, commit with standard template, and `git push`.
```

---

## Template B: Architecture Upgrade / Refactor RFC (`docs/specs/rfc-<slug>.md`)

```markdown
# RFC: <Architecture Upgrade Title>

- **Status**: `draft` | `approved` | `implemented`
- **Scope**: <Affected packages, storage, rendering, security, or AI-Native layers>

## 1. Context & Architectural Bottleneck

- Concrete evidence from current codebase (exact files/symbols/constraints).

## 2. Options Evaluated & Trade-Off Matrix

| Option                 | Pros | Cons / Risks | Impact on 5 Hard Invariants |
| :--------------------- | :--- | :----------- | :-------------------------- |
| Option A (Recommended) | ...  | ...          | ...                         |
| Option B               | ...  | ...          | ...                         |

## 3. Target Architecture & Compatibility Plan

- Mermaid diagram / module boundary map
- Backward compatibility for existing `user.db`, immutable `resume_versions`, and `seeds/`
- Rollback strategy

## 4. Phased Execution & Verification Plan

- Ordered atomic milestones (each independently buildable, testable, and committable)
- Mandatory KB / `docs/` synchronization list (via `manage-project-knowledge`)
```
