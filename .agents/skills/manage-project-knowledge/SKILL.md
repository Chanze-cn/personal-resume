---
name: manage-project-knowledge
description: >-
  Operates, organizes, curates, and synchronizes the repository's layered
  project knowledge base (AGENTS.md, agent-kb/, agent-kb/index.json, docs/,
  README.md, and .agents/skills/) so documentation stays aligned with real code
  and zero cross-file drift occurs. Use when adding, updating, splitting,
  reorganizing, or retiring project knowledge, syncing docs after code,
  architecture, or skill changes, or auditing knowledge consistency. Do not use
  for end-user resume content editing or resume coaching workflows.
compatibility: Repository engineering skill for personal-resume (filesystem and git only; no MCP required).
---

# Manage Project Knowledge

Operate, organize, and synchronize `personal-resume`'s layered knowledge base (`L0 → L1 → L2 → L3` + `.agents/skills/`) with strict reality-first accuracy and zero cross-file misalignment.

## Hard Rules

1. **Reality Over Plan**: Before writing or editing any knowledge doc, inspect the actual source code, config files, schemas, or git history. Document **current ground truth**—never copy unverified directory paths or planned behaviors from `docs/` as if they were implemented. Record intentional differences in `agent-kb/01-codebase-map.md §3`.
2. **Progressive Disclosure & Token Budget**: Place knowledge in the exact layer it belongs to and keep files compact:
   - `AGENTS.md` (**L0**): `<= 100` lines (bootstrap entry, 5 hard invariants, task routing table, standard commands, KB sync rule).
   - `agent-kb/00~02` (**L1**) & `agent-kb/{domains,playbooks}/*.md` (**L2**): target `60–150` lines per file. Prefer Markdown tables, checklists, and exact file/symbol references over narrative prose.
   - `docs/01~07`, `schemas/`, `tests/cases/` (**L3**): exhaustive normative specifications and schemas. Link to L3 instead of duplicating it into `agent-kb/`.
3. **Relative Paths Only & Zero Sensitive Data**: Every inter-document link MUST use a repository-relative path (`./...`, `../../...`). Never embed machine-specific absolute paths (`/Users/...`, `/home/...`, `C:\...`), runtime `data/` contents, or PII.
4. **Atomic Cross-File Synchronization**: Never add, rename, split, or remove a knowledge file, skill, invariant, or top-level command in isolation. Always synchronize every affected anchor file in the same change using [sync-matrix-and-checklists.md](./references/sync-matrix-and-checklists.md).

## Knowledge Layer Placement

| Knowledge Kind                                          | Target Layer & Location                           | Examples                                                      |
| :------------------------------------------------------ | :------------------------------------------------ | :------------------------------------------------------------ |
| Global entry, 5 hard invariants, top-level routing      | **L0** `AGENTS.md`                                | Task routing table, standard CLI commands                     |
| Project brief, real codebase map, Spec-vs-Code drift    | **L1** `agent-kb/00~02-*.md`                      | Package graph, file-to-symbol map, 5 invariants deep dive     |
| Subsystem architecture & real implementation slice      | **L2** `agent-kb/domains/<domain>.md`             | Protocol, renderer/PDF, backend/SQLite, frontend, seeds, AI   |
| Engineering standards, workflow SOPs, change recipes    | **L2** `agent-kb/playbooks/<topic>.md`            | Development standards, Git workflow, recipes, testing, KB SOP |
| Machine-readable routing & path manifest                | **Index** `agent-kb/index.json`                   | `progressiveDisclosure`, `hardInvariants`, `taskRoutes`       |
| Exhaustive long-form spec, JSON Schema, TC-ID matrix    | **L3** `docs/01~07`, `schemas/`, `tests/cases/`   | Full protocol spec, DDL, phase plans, acceptance cases        |
| Reusable, triggerable Agent workflow / SOP              | **Skill** `.agents/skills/<verb-object>/SKILL.md` | Resume coaching skills & repo-maintenance skills              |
| Human-facing repository overview & normative docs table | **Portal** `README.md`                            | Repo directory table, docs navigation, quickstart commands    |

## Procedure

### Phase 1: Fact Audit & Placement

1. Identify the operation type: **Add**, **Update**, **Split/Reorganize**, **Retire**, or **Eliminate Spec-vs-Code Drift**.
2. Inspect the relevant ground-truth files in the repository (e.g., `package.json`, `tsconfig.base.json`, `.prettierrc.json`, `.gitignore`, source modules, migrations, `git log`).
3. Check if an L3 spec (`docs/01~07`) already covers the topic so L2 distills actionable ground truth and links to L3 rather than duplicating it.
4. Confirm the target layer and filename using `kebab-case.md` (or `.agents/skills/<verb-object>/SKILL.md` for skills).

### Phase 2: Author or Curate Knowledge

1. Follow the standard L2 / Skill header and structure templates in [sync-matrix-and-checklists.md](./references/sync-matrix-and-checklists.md):
   - Start L2 docs with a compact metadata callout (`适用任务`, `真实依据/源码`, `L3 权威规范`).
   - Distinguish **actual implemented conventions** from **L3 planned conventions** whenever drift exists.
   - Keep formatting compliant with `.prettierrc.json` (LF, 2-space indent, clean Markdown tables).
2. If an existing knowledge file exceeds ~160 lines or mixes orthogonal topics, split it cleanly into focused sibling docs (or move bulky lookup tables into a skill's `references/`) and update all incoming links.

### Phase 3: Mandatory Cross-File Synchronization

Walk through the full **Synchronization Matrix** in [sync-matrix-and-checklists.md](./references/sync-matrix-and-checklists.md) and update every impacted anchor file in the same turn:

1. **`AGENTS.md` (L0)**: Update `§2` layer overview (if hierarchy changed), `§3` hard invariants (if invariants changed), `§4` task routing table (for every new/renamed L2 doc or core workflow), `§5` commands, and `§6` KB sync rule. Keep total length `<= 100` lines.
2. **`agent-kb/README.md`**: Update the directory tree, `docs/` division table (if needed), and recommended reading paths.
3. **`agent-kb/index.json`**: Update `progressiveDisclosure` (`L0`–`L3`), `hardInvariants`, `taskRoutes` (`readKb`, `sourceGlobs`, `normativeSpecs`), and `commands`.
4. **`agent-kb/01-codebase-map.md`**: Sync workspace package graph, file/directory tables (including `.agents/skills/` counts & categories), and `§3` Spec-vs-Code Drift table.
5. **`agent-kb/playbooks/kb-maintenance.md`**: Sync trigger matrix and checklists if new knowledge categories or sync rules were introduced.
6. **Cross-links in sibling L2 docs & `README.md` / L3 `docs/`**: Add reciprocal links where workflows naturally connect (e.g., `feature-change-recipes.md`, `verification-and-testing.md`, `ai-native-and-mcp.md`, `README.md`, `docs/06-engineering-standards.md`).

### Phase 4: Deterministic Verification Gate

Run all five checks before declaring the knowledge update complete (commands in [sync-matrix-and-checklists.md](./references/sync-matrix-and-checklists.md)):

1. **JSON & Path Integrity**: Parse `agent-kb/index.json` and confirm every path in `progressiveDisclosure`, `taskRoutes[].readKb`, and `taskRoutes[].normativeSpecs` exists on disk.
2. **Relative Link Integrity**: Verify every relative Markdown link in `AGENTS.md`, `README.md`, `agent-kb/**/*.md`, and `.agents/skills/**/*.md` resolves to an existing file or directory.
3. **Zero Absolute Path Leaks**: Scan modified/created knowledge files for `/Users/`, `/home/`, or `C:\` and confirm zero matches.
4. **Line Budget & Fact Check**: Confirm `AGENTS.md` stays `<= 100` lines, L1/L2 docs stay concise (`~60–150` lines), and every cited symbol, path, or command matches the repository.
5. **Formatting & Git Boundary**: Run Prettier check on all touched files and `git status -s` to confirm zero runtime `data/`, `*.db*`, or `.env` files are staged/polluted.

## Verification

- Every new or updated knowledge artifact sits in the right L0–L3 / Skill layer with verified ground-truth facts.
- `AGENTS.md`, `agent-kb/README.md`, `agent-kb/index.json`, `agent-kb/01-codebase-map.md`, `agent-kb/playbooks/kb-maintenance.md`, and `README.md` are 100% consistent with zero broken links or stale counts.
- All Phase 4 deterministic checks pass with zero errors.
