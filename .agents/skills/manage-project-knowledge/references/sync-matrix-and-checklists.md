# Project Knowledge Synchronization Matrix & Templates

Load this reference during Phase 2–4 of `manage-project-knowledge` to guarantee zero cross-file drift across `AGENTS.md`, `agent-kb/`, `README.md`, `docs/`, and `.agents/skills/`.

---

## 1. Mandatory Cross-File Synchronization Matrix

Whenever any event in column 1 occurs, **every** checked anchor file in columns 2–3 must be reviewed and synchronized in the same change:

| Change Event                                                             | Must Synchronize (Primary Anchors)                                                                                                                                                       | Must Check & Sync (Secondary / Sibling Anchors)                                                                     |
| :----------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------ |
| **Add / rename / split / remove an L2 doc** (`domains/` or `playbooks/`) | `AGENTS.md` (`§4` routing table), `agent-kb/README.md` (tree & reading paths), `agent-kb/index.json` (`progressiveDisclosure.L2` + `taskRoutes`), `agent-kb/playbooks/kb-maintenance.md` | Related L2 playbooks/domains (cross-links), `README.md` (if major capability), corresponding L3 `docs/` header link |
| **Add / rename / remove a Skill** (`.agents/skills/<name>/`)             | `agent-kb/01-codebase-map.md` (`§2E` skill count & role), `agent-kb/domains/ai-native-and-mcp.md` (skills table), `agent-kb/index.json` (`taskRoutes`), `README.md` (`§二`)              | `AGENTS.md` (`§4` / `§6` if engineering skill), `agent-kb/playbooks/kb-maintenance.md`                              |
| **Change code architecture, files, or workspace packages**               | `agent-kb/01-codebase-map.md` (`§1`–`§3`), `agent-kb/index.json` (`project.stack` / `sourceGlobs`), corresponding `agent-kb/domains/*.md`                                                | `AGENTS.md` (`§1` / `§4`), `README.md` (`§二`), `agent-kb/playbooks/feature-change-recipes.md`                      |
| **Change any of the 5 Hard Invariants or security guardrails**           | `AGENTS.md` (`§3`), `agent-kb/02-architecture-invariants.md`, `agent-kb/index.json` (`hardInvariants`)                                                                                   | Corresponding `agent-kb/domains/*.md`, `agent-kb/playbooks/verification-and-testing.md`                             |
| **Change API endpoints, error codes, DB tables, or migrations**          | `agent-kb/domains/backend-and-storage.md`, `agent-kb/playbooks/feature-change-recipes.md`                                                                                                | `agent-kb/01-codebase-map.md`, `agent-kb/playbooks/development-standards.md`, `docs/06`                             |
| **Change frontend routes, i18n, or SPA whitelist (`web.ts`)**            | `agent-kb/domains/frontend-workspace.md`, `agent-kb/domains/backend-and-storage.md`                                                                                                      | `agent-kb/01-codebase-map.md`, `agent-kb/playbooks/feature-change-recipes.md`                                       |
| **Change root scripts, TS/Prettier config, or test layout**              | `AGENTS.md` (`§5`), `agent-kb/index.json` (`commands`), `agent-kb/playbooks/development-standards.md`, `agent-kb/playbooks/verification-and-testing.md`                                  | `README.md` (`§四`), `docs/06-engineering-standards.md`                                                             |
| **Change Git workflow, `.gitignore`, or commit/branch policy**           | `agent-kb/playbooks/git-workflow.md`, `agent-kb/02-architecture-invariants.md` (if Git boundary changed)                                                                                 | `AGENTS.md` (`§3` / `§4`), `agent-kb/playbooks/verification-and-testing.md`, `docs/06`                              |
| **Add / update L3 `docs/01~07` or `schemas/*.json`**                     | `agent-kb/index.json` (`progressiveDisclosure.L3` + `normativeSpecs`), `README.md` (`§三`)                                                                                               | `AGENTS.md` (`§2`), corresponding L2 `domains/` or `playbooks/` (`L3 权威规范` link)                                |
| **Eliminate a Spec-vs-Code Drift item**                                  | `agent-kb/01-codebase-map.md` (`§3` drift table)                                                                                                                                         | Affected `agent-kb/domains/*.md` or `agent-kb/playbooks/*.md`                                                       |

---

## 2. `agent-kb/index.json` Contract Checklist

When editing `agent-kb/index.json`, keep all top-level keys valid and aligned:

- `progressiveDisclosure.L0` / `L1` / `L2` / `L3`: Exact repo-relative file paths (no globs, no missing files).
- `hardInvariants`: Concise 1-sentence summaries matching `AGENTS.md §3` and `agent-kb/02-architecture-invariants.md`.
- `taskRoutes[]`: Each entry requires:
  - `taskType`: Unique `kebab-case` identifier.
  - `description`: Clear trigger description in English.
  - `readKb`: Array of existing repo-relative KB paths (1–3 files max to protect context budget).
  - `sourceGlobs`: Real source/config globs touched by this task.
  - `normativeSpecs`: Existing L3 spec paths (e.g. `docs/06-engineering-standards.md`).
- `commands`: Exact keys matching scripts in root `package.json`.

---

## 3. Standard Document Templates

### A. L2 Playbook / Domain Header Skeleton

```markdown
# Playbook: <Concise Chinese Title> (<Short English Tag>)

> **适用任务**：<When an Agent should load this file.>
> **真实依据**：<Exact repo-relative config/source files verified against.>
> **L3 权威规范**：[docs/06-engineering-standards.md](../../docs/06-engineering-standards.md)
```

### B. Standard Skill Frontmatter Skeleton (`.agents/skills/<verb-object>/SKILL.md`)

```yaml
---
name: <verb-object-kebab-case>
description: >-
  <What the skill does>. Use when <concrete trigger conditions>. Do not use for
  <explicit boundary exclusions>.
compatibility: <Runtime/tooling requirements>
---
```

---

## 4. Deterministic Verification Commands

Run these checks from the repository root after any knowledge update:

````bash
# 1. Validate agent-kb/index.json syntax & verify all declared paths exist
node -e '
const fs = require("fs");
const idx = JSON.parse(fs.readFileSync("agent-kb/index.json", "utf8"));
const paths = [
  ...Object.values(idx.progressiveDisclosure).flat(),
  ...idx.taskRoutes.flatMap((r) => [...r.readKb, ...r.normativeSpecs]),
];
const missing = [...new Set(paths)].filter((p) => !fs.existsSync(p));
if (missing.length) { console.error("Missing paths:", missing); process.exit(1); }
console.log("index.json OK:", paths.length, "references verified");
'

# 2. Verify relative Markdown links across AGENTS.md, README.md, agent-kb/, and .agents/skills/
node -e '
const fs = require("fs"), path = require("path");
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : p.endsWith(".md") ? [p] : [];
  });
}
const files = ["AGENTS.md", "README.md", ...walk("agent-kb"), ...walk(".agents/skills")];
const broken = [];
for (const f of files) {
  const txt = fs.readFileSync(f, "utf8").replace(/```[\s\S]*?```/g, "");
  for (const m of txt.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const raw = m[1].split("#")[0].trim();
    if (!raw || /^(https?:|mailto:|file:|#)/.test(raw)) continue;
    const target = path.resolve(path.dirname(f), raw);
    if (!fs.existsSync(target)) broken.push(`${f} -> ${m[1]}`);
  }
}
if (broken.length) { console.error("Broken links:\n" + broken.join("\n")); process.exit(1); }
console.log("Markdown links OK across", files.length, "files");
'

# 3. Check line budgets (AGENTS.md <= 100) and scan for local absolute path leaks
wc -l AGENTS.md agent-kb/*.md agent-kb/domains/*.md agent-kb/playbooks/*.md
rg -n '(/Users/|/home/|[A-Za-z]:\\)' AGENTS.md README.md agent-kb .agents/skills || true

# 4. Check Prettier formatting on modified knowledge files
pnpm exec prettier --check AGENTS.md README.md "agent-kb/**/*.{md,json}" ".agents/skills/**/*.md"
````
