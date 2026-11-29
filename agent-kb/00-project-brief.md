# 00. 项目总览：目的、业务闭环与核心能力（L1）

> **阅读目标**：用 2 分钟理解「这个项目为什么存在、解决什么痛点、具备哪些能力、如何运行」。

---

## 1. 项目目的与核心问题

`personal-resume` 解决个人求职者在多岗位投递时的四个高频痛点：

1. **一份素材多岗投递易混乱**：通过「基础信息留档（Master Profile）」作为个人唯一源数据，派生出面向不同目标岗位的简历草稿（`resume_documents`），允许针对岗位隐藏/排序/局部改写经历而不污染基础留档，并可按模块把基础留档的新更新同步回草稿。
2. **预览与导出排版错位**：前后端共享同构渲染引擎 `@personal-resume/renderer`，前端 A4 iframe 实时预览与后端 Playwright 无头浏览器 PDF 导出产出完全一致的自包含 HTML/CSS，保证 ATS 文本可选中且像素级一致。
3. **模板难定制且易改坏预置**：内置 6 套覆盖研发/产品/设计/金融/校招等场景的预置模板，并开放 **Template Protocol v1.0 双模式**（可视化声明式 JSON DSL + 受限 Handlebars/CSS）；修改预置模板自动触发 **Copy-on-Write（写时复制）** 落盘到用户库，随时可一键重置。
4. **本地隐私与多用户共用安全**：采用 **Local-first + 物理分库隔离**，每位本地用户拥有独立 `data/users/<user_id>/user.db` 与 `assets/`；所有运行期数据严格隔离在 `.gitignore` 屏蔽的 `data/` 下，绝不污染 Git 仓库；已发布版本永久冻结「内容快照 + 模板快照」，支持历史回溯、双版本 Diff、回滚与重导出。

---

## 2. 端到端业务闭环

```mermaid
flowchart LR
    U["1. 本地工作区\n免密创建/切换 X-User-Id"] --> P["2. 基础信息留档\nMaster Profile + 自定义字段/4类模块\n+ 头像上传 + 留档备份"]
    P --> D["3. 派生简历草稿\n按岗位裁剪/改写/排序\n+ 按需同步基础留档"]
    T["模板广场 & 双模式定制\n三维标签筛选 + CoW 覆写/Fork/重置\n+ JSON/Handlebars 实时 Lint"] --> D
    D --> S["4. 同构实时 A4 预览\n前端 iframe 沙箱(禁脚本)\n+ 换肤/双语/页码开关"]
    S --> V["5. 不可变版本发布\n冻结 dataSnapshot + templateSnapshot\n+ 版本 Diff / 回滚 / 派生"]
    S --> E["6. 离线高保真导出\nPlaywright PDF(头像内联+本地字体)\n/ 浏览器打印兜底 / JSON 备份"]
    V --> E
```

---

## 3. 核心能力矩阵

| 能力域                   | 已落地能力清单                                                                                                                                                                                                                   | 关键支撑模块                                                                                                 |
| :----------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------- |
| **本地多用户隔离**       | 本地创建/编辑/删除工作区（`?confirm=true`）、顶栏一键切换（清 React Query 缓存）、可选导入中/英示例档案                                                                                                                          | `apps/server/src/db/store.ts`, `apps/web/src/workspace.tsx`                                                  |
| **基础信息留档**         | 10 类内置简历模块 + 基本信息自定义键值字段 + 4 种自定义模块（`timeline`/`list`/`tags`/`richtext`）+ 头像上传（PNG/JPEG/WEBP 魔数校验 ≤5MB）+ 历史留档备份（自动保留最近 20 份）+ JSON 导入导出                                   | `packages/protocol/src/resume-schema.ts`, `apps/web/src/profile.tsx`                                         |
| **模板广场与双模式协议** | 6 套预置模板 + 18 个三维系统标签（`role`/`style`/`stage`）+ 用户自定义标签；支持多标签 `any`/`all` 筛选、关键词/模式/来源筛选；支持 `declarative` 可视化调参 & `custom-html` Handlebars/CSS 代码编辑（CodeMirror 6 实时 Lint）   | `packages/protocol/src/template-schema.ts`, `apps/web/src/templates.tsx`, `apps/web/src/template-editor.tsx` |
| **模板写时复制（CoW）**  | 编辑预置模板写入用户库 `override` 完整副本（保持 `effectiveId` 不变）、支持 Fork 克隆、对比预置原版（`includeOriginal=true`）、一键 Reset 恢复系统原版；保护被在用草稿引用的自建模板不被误删（`409 TEMPLATE_IN_USE`）            | `apps/server/src/db/resources.ts`, `apps/server/src/app.ts`                                                  |
| **简历派生与实时预览**   | 从基础留档 / 历史版本 / 现有草稿派生；支持局部编辑与 `overwrite-all`/`merge-sections` 同步；前端 150ms 防抖同构渲染、50%~150% 缩放与适合宽度、分页参考虚线、页码开关覆盖                                                         | `apps/server/src/db/resumes.ts`, `apps/web/src/resumes.tsx`, `apps/web/src/components.tsx`                   |
| **不可变版本与 Diff**    | 发布版本严格递增 `vN`，同时冻结 `data_snapshot_json`、`template_snapshot_json` 与 `content_hash`；支持递归结构化 Diff（含带 `id` 数组的顺序变化 `.$order`）；支持回滚覆写草稿或派生新草稿（通过 `draft_templates` 冻结模板快照） | `apps/server/src/db/resumes.ts`                                                                              |
| **高保真导出与双语**     | Playwright Chromium 复用实例池（并发信号量 + 空闲回收）、头像 Base64 内联、本地 `.woff2` 字体加载、零外网隔离导出 ATS 友好 PDF；浏览器直接打印兜底；界面与简历全链路支持 `zh-CN` / `en-US`                                       | `packages/renderer/src/*`, `apps/server/src/pdf.ts`, `apps/web/src/state.ts`                                 |
| **AI 辅助与审批**        | MCP Dry-run 动作、布局和 ATS 硬检查、目标 JD 与提案审批、离线文档解析、BYOK/Ollama 工作台 Copilot                                                                                                                                | `packages/mcp-server`、`apps/server/src/{ai-actions,layout-telemetry,doc-ingest}.ts`、`apps/server/src/ai/`  |

---

## 4. 三种运行形态

| 模式                 | 启动命令                                      | 架构形态与端口                                                                          | 适用场景                       |
| :------------------- | :-------------------------------------------- | :-------------------------------------------------------------------------------------- | :----------------------------- |
| **本地开发双服务**   | `pnpm dev`                                    | `server` (`127.0.0.1:3001`) + Vite `web` (`5173`, 代理 `/api` 到 `3001`)                | 日常前端/后端热更新开发        |
| **单进程生产工作台** | `pnpm build && pnpm start`                    | `node apps/server/dist/index.js --web`（默认 `127.0.0.1:5173` 同时提供 API 与静态 SPA） | 本地日常使用、E2E 与一体化交付 |
| **纯 API 进程**      | `pnpm --filter @personal-resume/server start` | `node apps/server/dist/index.js`（默认 `127.0.0.1:3001`）                               | 接口调试与集成测试             |

> 关键环境要求：`Node.js >= 20.0.0`、`pnpm >= 9.0.0`；如需后端 PDF 导出，需安装 Playwright Chromium（`pnpm --filter @personal-resume/server exec playwright install chromium`）。
