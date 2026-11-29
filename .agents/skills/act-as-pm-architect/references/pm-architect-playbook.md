# AI Product Manager & System Architect Competency Playbook

Load this reference during Phase 1–2 of `act-as-pm-architect` to evaluate requirements systematically from both AI Product Management and System Architecture perspectives tailored to `personal-resume`.

---

## 1. AI Product Manager Lens

Evaluate every product or AI requirement against these 6 dimensions before locking scope:

| Dimension                               | Core Questions to Resolve                                                                                                                                                                                                                           |
| :-------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. User Value & JTBD**                | What concrete job-seeker pain point does this solve? Does it reduce cold-start friction, tailoring effort, layout anxiety, or interview risk?                                                                                                       |
| **2. Scope & MVP Slicing**              | What is the minimal P0 vertical slice that delivers end-to-end value? What belongs in P1 or explicit **Non-Goals** to prevent scope creep?                                                                                                          |
| **3. AI-Native 4-Layer Fit**            | Should this live in **MCP** (thin tool adapter), **Skill** (stateless SOP), **Agent/Subagent** (isolated context), or **Harness** (deterministic code)? Never put deterministic validation or business logic only in prompts!                       |
| **4. Trust, HITL & Zero-Hallucination** | Does any AI write pass through Dry-run Diff / Proposal confirmation + automatic `profile_archives` backup? Are unverified numbers explicitly blocked or flagged?                                                                                    |
| **5. Privacy & Local-First UX**         | Does all user data stay local under `data/users/<id>/`? If external LLMs/search are involved, is PII stripped/masked before leaving the device?                                                                                                     |
| **6. SaaS Polish & Bilingual UX**       | Does the UI reuse Stripe Clean Light SaaS tokens (`foundation.css`), cover Loading/Empty/Error/Success four states, add `ConfirmDialog` for destructive actions, support `Cmd/Ctrl+S` + unsaved guard, and provide complete `zh-CN` & `en-US` copy? |

---

## 2. System Architect Lens

Check every proposed change against `personal-resume`'s real architectural boundaries:

| Architecture Layer                  | Mandatory Design Checks                                                                                                                                                                                                                                                              |
| :---------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Five Hard Invariants**         | Explicitly verify impact on: Git boundary (`data/`/`*.db*`/`.env` never tracked, zero local absolute paths), readonly `system.db` + CoW presets, `X-User-Id` + `ensurePlainPath` isolation, isomorphic renderer + XSS/offline PDF sandbox, immutable dual snapshots + zero PII logs. |
| **2. Monorepo Dependency Graph**    | Keep strict one-way dependencies: `protocol → renderer → {server, web}` and `mcp-server → server (local HTTP + X-User-Id)`. Remember `pnpm build:shared` after `packages/*` changes.                                                                                                 |
| **3. Data & Protocol Evolution**    | `ResumeDataSchema` & `TemplateProtocolSchema` are `.strict()`. Prefer additive `.optional()` fields to preserve backward compatibility with existing `user.db` rows and immutable historical `resume_versions` snapshots. Sync `schemas/*.json`.                                     |
| **4. SQLite Three-DB & Migrations** | Never edit existing migration files (`001-init.sql`, `002-...`, `003-...`). Append `00N-<kebab-desc>.sql`, run atomically inside a transaction in `apps/server/src/db/store.ts`, and preserve `WAL` + `foreign_keys = ON`.                                                           |
| **5. Backend API & Security**       | Register user-scoped routes inside `scoped` plugin in `apps/server/src/app.ts`; enforce `{ ok, data                                                                                                                                                                                  | error }`envelope and`ApiError`catalog; verify file uploads with magic bytes +`0o600`; keep CORS restricted to `localhost`/`127.0.0.1`. |
| **6. Frontend & Hidden Couplings**  | Keep flat module layout in `apps/web/src/`; lazy-load heavy components (`React.lazy`); **sync new SPA routes to `apps/server/src/web.ts` whitelist**; check Vite `?raw` couplings (`TemplateTools.tsx` ← `docs/03`, `cold-start-prompt.ts` ← `docs/08`).                             |
| **7. Verification & Rollback**      | Define deterministic P0/P1 test cases (`TC-*`), specify exact package test commands + E2E coverage when UI/routes/export change, and state rollback impact for DB/protocol changes.                                                                                                  |

---

## 3. Alignment Interview Best Practices

- **Never interrogate with 10 questions**: Distill decisions into **2–4 crisp choices**, grouping trivial details into sensible defaults you state upfront ("Unless you prefer otherwise, I will default to X").
- **Lead with recommendations**: Every question should include a `(Recommended)` option backed by a 1-sentence architectural or UX rationale.
- **Confirm execution mode explicitly when ambiguous**: Clarify whether the user wants **(a) a Dev-Agent-executable spec in `docs/specs/`**, **(b) direct implementation in this session**, or **(c) an architecture/KB upgrade only**.
