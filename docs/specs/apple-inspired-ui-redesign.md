# Spec: Apple 风格极简前端视觉重构与交互层级升级

- **Status**: `approved`
- **Owner Role**: AI Product Manager & System Architect
- **Target Packages**: `@personal-resume/web`（仅前端工作台，不修改后端 API、SQLite 与 `@personal-resume/renderer`）
- **Normative Design System**: [docs/09-frontend-design-system.md](../09-frontend-design-system.md)
- **Related KB / L3 Specs**: [agent-kb/01-codebase-map.md](../../agent-kb/01-codebase-map.md), [agent-kb/02-architecture-invariants.md](../../agent-kb/02-architecture-invariants.md), [agent-kb/domains/frontend-workspace.md](../../agent-kb/domains/frontend-workspace.md), [docs/06-engineering-standards.md](../06-engineering-standards.md)

---

## 1. Problem Statement & Product Goals

### 1.1 现状痛点与代码体检结论

基于对当前 `apps/web/src/` 真实代码的全面体检，现有前端工作台存在以下四类体验瓶颈：

1. **视觉气质偏传统 SaaS，缺少 Apple 式通透呼吸感**：
   - 当前 [foundation.css](../../apps/web/src/styles/foundation.css) 采用冷灰蓝底 `#F7F9FC`、靛紫主色 `#4F46C7`、硬实线边框 `#E3E8EE`、偏方正 `6px` 控件与不透明顶栏/侧栏，整体略显生硬且缺乏材质深度与柔和微动效。
2. **固定左侧边栏挤占分屏视野**：
   - [workspace.tsx](../../apps/web/src/workspace.tsx) 与 [workspace.css](../../apps/web/src/styles/workspace.css) 始终固定 `12rem`（`192px`）左侧导航栏，仅承载 3 个一级导航链接，却在 `StudioPage` 和 `TemplateEditorPage` 等高密度左右分屏编辑场景中长期吞噬宝贵的横向空间。
3. **简历工作台顶部工具条多层堆叠（视觉噪音重）**：
   - [StudioPage.tsx](../../apps/web/src/StudioPage.tsx) 顶部依次堆叠了：① 标题与操作栏（4 个按钮）、② 状态与版本/提案栏、③ `TargetJdEditor` 折叠行、④ 模式 Tab 栏、⑤ 同步提示行——在表单与 A4 预览开始前已堆叠 4~5 层横向条。
4. **近期新增的 AI 组件存在未样式化断层**：
   - [TargetJdEditor.tsx](../../apps/web/src/TargetJdEditor.tsx) 使用了未在任何样式表定义的 `.card`、`.field-stack` 类名，导致渲染为原生无样式 `<details>`。
   - [AiProposalsDrawer.tsx](../../apps/web/src/AiProposalsDrawer.tsx) 使用了未定义的 `.card`、`.diff-entry`、`.diff-grid` 类名，与 `VersionsPage` 的 `.diff-panel` 样式完全脱节。
   - [CopilotSidebar.tsx](../../apps/web/src/CopilotSidebar.tsx) 与 [copilot.css](../../apps/web/src/styles/copilot.css) 悬浮层视觉粗糙、缺少空态引导与柔和材质过渡，且 `ProfilePage` / `StudioPage` 的 `AI Copilot` 按钮缺少图标与视觉层级区分。

### 1.2 核心目标（P0）

1. **全面落地 Apple 风格浅色设计体系**：按 [docs/09-frontend-design-system.md](../09-frontend-design-system.md) 升级全站色彩（`#F5F5F7` 画布 + `#FFFFFF` 卡片 + `#0071E3` Apple Blue）、系统排版、发丝边框、柔和阴影、连续圆角、毛玻璃材质与微动效。
2. **重构全局导航为顶部毛玻璃一体化导航栏**：移除常驻左侧栏，将 3 个一级导航收敛为顶栏居中胶囊分段控件，最大化释放全站尤其是 `StudioPage` 与 `TemplateEditorPage` 的横向视野。
3. **精简核心页面信息层级**：将 `StudioPage` 顶部 4~5 层工具条收敛为最多 2 层清爽结构，优化 `ProfilePage`、`TemplatesPage`、`ResumesPage`、`VersionsPage`、`Onboarding` 的视觉节奏与呼吸感。
4. **补齐并统一 AI 协作组件样式**：彻底修复 `TargetJdEditor`、`AiProposalsDrawer` 的样式断层，升级 `CopilotSidebar` 为毛玻璃滑入侧栏与 Apple 风格气泡对话流。
5. **100% 零回归**：全部既有 Vitest 单测、TypeScript 类型检查、Prettier 格式门禁与 4 个 Playwright E2E 套件零修改直接通过（含 390px 移动端零横向溢出校验）。

### 1.3 Non-Goals（明确不做）

- 不修改任何后端路由（`apps/server`）、SQLite 表结构或 REST API 契约。
- 不修改 `@personal-resume/protocol` 数据/模板协议，不修改 `@personal-resume/renderer` 输出的 A4 简历内部排版与配色。
- 不引入深色模式（Dark Mode）或第三方 UI 组件库 / 外部字体 CDN。
- 不修改任何前端路由路径（保持 `/onboarding`、`/profile`、`/templates`、`/templates/:id/edit`、`/resumes`、`/resumes/:id/studio`、`/resumes/:id/versions` 不变，无需改动 `apps/server/src/web.ts` 白名单）。

---

## 2. 逐模块改造蓝图（Zero-Ambiguity Redesign Blueprint）

开发 Agent 按以下 8 个模块顺序实施改造，每个模块均对照 [docs/09-frontend-design-system.md](../09-frontend-design-system.md) 执行。

### 模块 1：Design Tokens 与基础控件体系（`apps/web/src/styles/foundation.css`）

1. **`:root` 变量全面升级**（严格保持原有变量名向后兼容，同时新增语义变量）：
   - 完整替换 `:root` 为 `docs/09-frontend-design-system.md §2.1 & §2.2` 定义的 Apple Light Tokens：
     - `--canvas: #f5f5f7`、`--surface: #ffffff`、`--surface-subtle: #f5f5f7`、`--surface-tint: #e8e8ed`
     - `--glass-bg: rgba(255, 255, 255, 0.78)`、`--glass-bg-strong: rgba(255, 255, 255, 0.88)`、`--glass-blur: blur(20px) saturate(180%)`、`--backdrop: rgba(15, 23, 42, 0.24)`
     - `--ink: #1d1d1f`、`--ink-secondary: #424245`、`--muted: #6e6e73`、`--placeholder: #86868b`
     - `--line: rgba(0, 0, 0, 0.075)`、`--line-strong: rgba(0, 0, 0, 0.14)`、`--line-glass: rgba(0, 0, 0, 0.06)`
     - `--accent: #0071e3`、`--accent-hover: #0077ed`、`--accent-active: #0066cc`、`--accent-soft: rgba(0, 113, 227, 0.09)`、`--accent-soft-hover: rgba(0, 113, 227, 0.14)`、`--accent-text: #0066cc`、`--focus: #0071e3`、`--focus-ring: rgba(0, 113, 227, 0.24)`
     - `--success: #1b7f4b`、`--success-soft: rgba(40, 205, 65, 0.12)`、`--warning: #a05a00`、`--warning-soft: rgba(255, 149, 0, 0.13)`、`--danger: #d70015`、`--danger-hover: #b80012`、`--danger-soft: rgba(255, 59, 48, 0.09)`
     - `--radius-xs: 8px`、`--control-radius: 10px`、`--radius: 16px`、`--radius-lg: 20px`、`--radius-pill: 9999px`
     - `--shadow-xs` / `--shadow` / `--shadow-hover` / `--overlay-shadow` / `--paper-shadow`
     - `--ease-out` / `--ease-spring` / `--duration-fast` / `--duration-base` / `--duration-slow` / `--transition`
2. **排版与渲染平滑**：
   - `:root` 应用 `--font-sans` 与 `-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility;`。
   - `h1`/`h2`/`h3` 应用 `--font-display` 及 `docs/09 §3.2` 字号、字重与字距。
3. **按钮微交互与胶囊变体**：
   - `.button.primary`、`.button.button-tinted`、`.button.button-danger`、`.icon-button` 采用 `border-radius: var(--radius-pill)`；`.button.primary` 补齐 `:active:not(:disabled)` 切至 `--accent-active`。
   - 所有 `.button:active:not(:disabled)` / `.icon-button:active:not(:disabled)` 添加 `transform: scale(0.98)` 轻按压反馈。
   - `.button-quiet:hover:not(:disabled)`、`.icon-button:hover:not(:disabled)` 改为柔和浅灰底 `rgba(0, 0, 0, 0.05)` + `--ink`（避免满屏蓝块刺眼）。
4. **表单、Alert、Pill、Popover、Dialog 升级**：
   - 输入控件 `border-radius: var(--control-radius)`，焦点柔光环 `box-shadow: 0 0 0 3.5px var(--focus-ring)`，`label` 字号 `0.8125rem`、颜色 `--ink-secondary`。
   - `.pill` 改用 `border-radius: var(--radius-pill)` 与 `*-soft` 语义底色。
   - `.alert` 改用 `border-radius: 12px`，`.alert-error` 使用 `--danger-soft` / `--danger` / `rgba(215, 0, 21, 0.16)` 细边；`.alert-info` 使用 `--accent-soft` / `--accent-text` / `rgba(0, 113, 227, 0.16)`。
   - `.popover-panel` 采用 `background: var(--glass-bg-strong); backdrop-filter: var(--glass-blur); -webkit-backdrop-filter: var(--glass-blur); border-radius: 14px; animation: popover-in 160ms var(--ease-out);`。
   - `.dialog` 采用 `border-radius: var(--radius-lg)`，`::backdrop` 使用 `background: var(--backdrop); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);`，打开态应用 `@keyframes dialog-in`（`220ms var(--ease-out)`）。
   - `.disclosure > summary svg` / `.config-group > summary > svg` / `.entry-editor > summary > svg` 添加 `transition: transform var(--duration-base) var(--ease-out)` 使展开旋转平滑。
   - 保留 `@media (prefers-reduced-motion: reduce)` 降级规则。

---

### 模块 2：顶部毛玻璃一体化导航壳层与欢迎页（`apps/web/src/workspace.tsx` + `apps/web/src/styles/workspace.css`）

1. **移除左侧常驻边栏，重构为单列顶部毛玻璃导航布局**：
   - `.app-layout` 改为单列纵向网格：`grid-template-areas: 'top' 'content'; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto 1fr;`。
   - 删除 `<aside className="app-sidebar">`（原左侧栏）。
   - `.workspace-bar` 设为 `position: sticky; top: 0; z-index: 30; min-height: var(--bar-height); background: var(--glass-bg); backdrop-filter: var(--glass-blur); -webkit-backdrop-filter: var(--glass-blur); border-bottom: 1px solid var(--line-glass);`。
   - `.workspace-bar` 内部容器 `.workspace-bar-inner`（居中 `max-width: 96rem; margin-inline: auto; padding-inline: var(--page-pad)`）采用三栏网格 `grid-template-columns: 1fr auto 1fr; align-items: center; gap: 0.75rem;`：
     - **左区（`.bar-start`）**：`<Brand />`（圆润苹果风格微渐变深蓝/Apple Blue 角标 `border-radius: 9px`）；当存在子页面包屑（`!onboarding && current && child`）时，在 Brand 右侧紧跟紧凑 `<nav className="breadcrumbs">`（仅在宽屏显示，点击父级链接快速返回）。
     - **中区（`.bar-center`）**：当 `!onboarding` 时直接渲染 `<nav className="primary-nav" aria-label={t('Main navigation')}>`，样式为 Apple 浅灰胶囊槽（`background: rgba(0, 0, 0, 0.045); padding: 3px; border-radius: var(--radius-pill); display: inline-flex; gap: 2px;`）。每个 `<NavLink>` 为紧凑胶囊（`min-height: 30px; padding: 0 0.85rem; border-radius: var(--radius-pill)`），激活态 `.active` 为 `background: var(--surface); color: var(--ink); font-weight: 600; box-shadow: var(--shadow-xs);`。
     - **右区（`.account-tools`）**：`justify-self: end`，包含语言切换按钮（`.language-button`，胶囊幽灵态）与本地用户切换 `<Popover className="user-menu">`。
   - **本地存储隐私提示迁移**：将原 `.sidebar-foot`（`<HardDrive size={13} /> <span>{t('Stored on this device')}</span>`）优雅移入用户菜单 Popover 最底部（带顶部分割线 `.menu-divider` 与 `.menu-footnote` 样式），既保留本地隐私信任心智，又不占用主画布空间。
   - `.user-avatar` 改为正圆形（`border-radius: 50%`）。
2. **移动端响应式（`<= 760px`）**：
   - `.workspace-bar-inner` 自动切换为 2 行网格：首行 `.bar-start`（品牌） + `.account-tools`（语言与用户菜单），次行 `.bar-center` 跨全宽居中展示等宽 3 段胶囊导航条（`width: 100%; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr))`）。
   - 隐藏 `.breadcrumbs`，确保 `390px` 视口下**无任何横向溢出**（`document.documentElement.scrollWidth === 390`）。
3. **Onboarding 欢迎页升级**：
   - 在 `.onboarding` 顶部增加轻盈的品牌欢迎引导区（圆润主色应用图标 + 简短标题副文案，可复用现有 `Résumé Studio` 与 `Stored on this device` 词条，不强行新增冗余英文键）。
   - `.existing-users` 与 `.onboarding-form` 使用 `1.75rem` 舒适内边距、`var(--radius-lg)` 圆角、柔光投影；已有工作区列表项改为圆角卡片行悬停效果。

---

### 模块 3：基础信息页与表单编辑体验（`apps/web/src/profile.tsx` + `apps/web/src/ResumeFields.tsx` + `apps/web/src/ColdStartPrompt.tsx` + `apps/web/src/styles/editor.css`）

1. **`ProfilePage` 顶部操作与状态精简**：
   - `.profile-page` 外层包裹居中容器 `max-width: 76rem; margin-inline: auto;`。
   - `Title` 区域右侧动作组视觉层级清晰化：
     - `ColdStartPromptButton`（幽灵按钮 `.button.button-quiet`）
     - `Manage profile`（标准次按钮 `.button`）
     - `AI Copilot`（浅蓝胶囊 `.button.button-tinted`，增加 `<Sparkles size={16} aria-hidden="true" />` 图标；保持按钮文本为 `AI Copilot`，满足 `getByRole('button', { name: 'AI Copilot', exact: true })`）
     - `Save profile`（唯一 Apple Blue 实心主胶囊 `.button.primary`，置于最右侧作为最终落点）
   - `.editor-meta` 精简为轻盈单行内联状态条（修订号中性胶囊 + 带小圆点/对勾的保存状态提示）。
   - `.cold-start-banner` 升级为极淡 Apple 蓝渐变卡片（`background: linear-gradient(135deg, rgba(0, 113, 227, 0.06), rgba(0, 113, 227, 0.02))`、`border-color: rgba(0, 113, 227, 0.16)`、`border-radius: var(--radius)`），按钮改为 `.button.button-tinted`。
2. **表单双栏编辑区精修（`ResumeFields` & `editor.css`）**：
   - `.section-rail` 设为 `position: sticky; top: calc(var(--bar-height) + 1.25rem);`（宽屏下跟随滚动），圆角 `var(--radius)`，内边距 `0.85rem`，激活态 `.section-row.is-current` 使用 `--accent-soft` + 无生硬边框 + 圆角 `10px`。
   - `.section-editor` 增大呼吸感内边距（标题区 `1.35rem 1.75rem`，正文区 `1.5rem 1.75rem 1.75rem`），`.section-emblem` 改用圆角 `12px` + `--canvas` 底色 + `--accent-text` 图标。
   - `.avatar-preview` 升级为正圆或 Apple 连续大圆角（`border-radius: 14px`）+ 极细内描边。
   - `.entry-editor`（经历/项目折叠卡片）使用 `border-radius: 12px`，展开后头底色极淡 `--canvas`，移除多余嵌套重边框感。

---

### 模块 4：模板广场与模板定制器（`apps/web/src/templates.tsx` + `apps/web/src/TemplateTools.tsx` + `apps/web/src/template-editor.tsx` + `apps/web/src/styles/collections.css` + `apps/web/src/styles/editor.css`）

1. **模板广场（`TemplatesPage`）**：
   - 外层容器 `max-width: 84rem; margin-inline: auto;`。
   - 工具条 `.gallery-toolbar` 升级为干净的纯白圆角容器条（或清爽单行 Flex：左侧胶囊搜索框 `.search-field` + 右侧三维标签 `TagFilter` 胶囊触发器 + `More filters` 筛选按钮），下方 `.gallery-meta` 呈现精致计数与「管理标签 / 协议指南」轻入口。
   - **画廊卡片 `.template-card` 升级**：
     - 圆角 `var(--radius)`（`16px`），过渡 `transition: transform var(--duration-base) var(--ease-out), box-shadow var(--duration-base) var(--ease-out), border-color var(--duration-base) var(--ease-out);`。
     - 桌面端（`@media (hover: hover)`）Hover 时轻抬 `transform: translateY(-2px); box-shadow: var(--shadow-hover); border-color: var(--line-strong);`。
     - `.mini-preview` 托盘底色使用 `linear-gradient(180deg, #f2f2f7 0%, #e9e9ef 100%)`，微缩纸张施加独立柔和投影；右上角 `.preview-template-trigger > span` 升级为毛玻璃胶囊按钮（`--glass-bg-strong` + `backdrop-filter: blur(12px)` + `--radius-pill`），桌面默认 `opacity: 0.72`、悬停/聚焦 `opacity: 1`。
     - 卡片底部 `.template-card-footer`：「使用模板」升级为 `.button.button-tinted.button-small`（柔和 Apple Blue 胶囊），「自定义」保持 `.button.button-quiet.button-small`，更多菜单在最右。
   - `TemplateTools.tsx` 中 `TagManager` 的颜色选择器默认值从 `#5744d2` 更新为 `#0071e3`。
2. **模板定制器（`TemplateEditorPage`）**：
   - 移除左侧常驻侧边栏后，`.editor-split.template-editor` 充分享受全宽空间（`grid-template-columns: minmax(24rem, 0.92fr) minmax(0, 1.08fr); gap: 1.25rem;`）。
   - 顶部的「可视化设置 / 代码」切换（`.template-editor-tabs`）从旧下划线式升级为 Apple 分段胶囊控件（`.segmented`）；代码子标签（JSON / Handlebars / CSS）同步改为精致紧凑胶囊。
   - `.quick-styles` 改为柔和 `--canvas` 圆角卡片（`12px`），`.cm-editor` 边框对齐 `--line`、圆角 `12px`、等宽字栈 `--font-mono`。

---

### 模块 5：我的简历列表（`apps/web/src/resumes.tsx` + `apps/web/src/CreateResumeDialog.tsx` + `apps/web/src/styles/collections.css`）

1. `.resumes-page` 保持居中聚焦 `max-width: 76rem; margin-inline: auto;`。
2. `.resume-list` 顶部 `.resume-list-toolbar` 内边距提升至 `0.95rem 1.25rem`，搜索框采用胶囊圆角（`--radius-pill`）。
3. `.resume-table` 视觉净化：
   - `thead th` 取消厚重灰条，改为极淡底色 `rgba(0, 0, 0, 0.018)` + `0.75rem` 字号 + `font-weight: 550` + `--muted` 颜色，单元格左右内边距增至 `1rem`，行高更舒展（`padding-block: 0.95rem`）。
   - `.resume-document-icon` 升级为精致柔蓝/浅灰纸张角标（`border-radius: 8px; background: var(--canvas); border-color: var(--line);`），Hover 切至 `--accent-soft` + `--accent-text`。
   - `.resume-update-notice`（基础信息已更新）改为精致琥珀色软胶囊（`background: var(--warning-soft); color: var(--warning); padding: 0.08rem 0.5rem; border-radius: var(--radius-pill); font-weight: 550;`）。

---

### 模块 6：简历工作台核心减噪重构（`apps/web/src/StudioPage.tsx` + `apps/web/src/ResumePreview.tsx` + `apps/web/src/styles/editor.css`）

这是本次交互改造的**核心体验跃升点**：将原先主内容上方 4~5 层堆叠横条收敛为 **2 层极简条**：

```text
[第 1 层: 精炼标题与主操作栏]
  左侧: H1 简历标题 (+ 副标题目标岗位) + 紧贴下方的轻内联状态行 [模板胶囊] · [✓ 草稿已保存]
  右侧: [保存草稿]  [发布版本(浅蓝)]  [导出 PDF(主蓝)]  [✦ AI Copilot]  [⋯ 更多(打印/JSON)]

[第 2 层: 紧凑上下文与工作模式条 (.studio-context-bar)]
  左侧: [ 内容微调 | 更换模板 | 语言与页面 ]  (Apple 分段胶囊控制器)
  右侧: [待审提案 (N)]  [版本历史]
-----------------------------------------------------------------------------------
[左栏 46%: 编辑控制区]                          | [右栏 54%: 粘性 A4 实时预览]
  ▸ 目标岗位 JD 折叠卡 (精装 .jd-panel，放左栏内)  |   [页面预览 | A4]   [- 100% + ⤢]
  ▸ (仅内容微调态) 精简同步提示行                  |   ┌───────────────────────────┐
  ▸ ResumeFields / 选模板卡片 / 文档设置面板        |   │      高保真 A4 纸张投影    │
                                                  |   └───────────────────────────┘
```

具体实施细则：

1. **第 1 层（Header）**：
   - 将原 `.studio-status` 的 `.editor-meta`（当前模板 `<Pill tone="accent">` + `<span className={draft ? 'unsaved-text' : 'saved-text'}>` 带 `role="status"`）精简内联在标题下方，消除独立厚状态行。
   - 右侧 `.page-actions` 仅保留核心主链路动作：
     - `Save draft`（`.button`）
     - `Publish version`（`.button.button-tinted`，**必须保持直接可见且按钮文本精确为 `Publish version` / `发布版本`**）
     - `Export PDF`（唯一 `.button.primary` 主蓝胶囊）
     - `AI Copilot`（`.button`，带 `<Sparkles size={16} aria-hidden="true" />`，**保持按钮可访问名称精确为 `AI Copilot`**）
     - `More actions`（`<Popover iconOnly>` 收纳打印与导出 JSON）
2. **第 2 层（`.studio-context-bar`）**：
   - 左侧将「内容微调 / 更换模板 / 语言与页面」升级为 `.segmented` Apple 胶囊分段控件（替代原左栏内嵌的 `.studio-panel-bar` + 下划线 Tab，**节省一层面板嵌套与高度**）。
   - 右侧放置轻量化幽灵按钮：`Pending proposals`（保持文本 `${localized('待审提案', 'Pending proposals')} (${proposals.data?.length ?? 0})`；有待审数 `> 0` 时施加 `.has-pending` 浅蓝高亮）与 `Version history` 链接（`to={`${path}/versions`}`）。
3. **左侧控制区净化**：
   - 将 `<TargetJdEditor key={value.id} resumeId={value.id} />` 移入左侧控制栏顶部（不再横跨整页压在分屏上方），默认折叠为精致单行圆角卡。
   - 当 `tab === 'content'` 时，同步提示条改为轻量内联条 `.studio-sync-bar`；仅当 `value.isProfileOutdated` 为真时呈现琥珀色软提醒背景（`--warning-soft`），常规态为低干扰透明轻条 + 「同步基础信息」按钮。
4. **A4 实时预览画布（`ResumePreview.tsx` + `editor.css`）**：
   - `.preview-tools` 高度精简为 `48px`，底部加发丝分隔线 `1px solid var(--line)`。
   - `.zoom-controls` 改为胶囊槽（`border-radius: var(--radius-pill)`、`background: var(--canvas)`、`border: 1px solid var(--line)`）。
   - `.preview-viewport` 使用画廊柔灰底色 `#ebebf0`，`.paper-tray` 增加舒适四周留白 `1.5rem`，`.preview-paper` 使用 `--paper-shadow` + `1px solid rgba(0, 0, 0, 0.06)`。

---

### 模块 7：版本历史与结构化 Diff（`apps/web/src/VersionsPage.tsx` + `apps/web/src/styles/collections.css`）

1. `.version-grid` 放宽为 `grid-template-columns: minmax(14rem, 17rem) minmax(0, 1fr); gap: 1.25rem;`。
2. `.versions-rail` 设为粘性悬浮卡片（宽屏 `position: sticky; top: calc(var(--bar-height) + 1.25rem)`），时间轴项圆角 `10px`，选中态使用 `--accent-soft` + 无硬边框；`.version-number` 改为胶囊圆角 + `tabular-nums`。
3. `.version-overview` 增加呼吸留白（`1.25rem 1.4rem`），版本对比选择器 `.compare-picker` 更加清爽。
4. **Diff 语义色彩升级（保留 `.diff-before` 与 `.diff-after` 类名）**：
   - `.diff-value.previous` 使用极淡红灰语义底 `rgba(215, 0, 21, 0.045)` + `1px solid rgba(215, 0, 21, 0.14)`，标题标签配 `--danger` 弱化色。
   - `.diff-value.current` 使用极淡绿蓝语义底 `rgba(27, 127, 75, 0.055)` + `1px solid rgba(27, 127, 75, 0.16)`，标题标签配 `--success`。

---

### 模块 8：AI 协作组件样式补齐与质感统一（`TargetJdEditor.tsx` + `AiProposalsDrawer.tsx` + `CopilotSidebar.tsx` + `apps/web/src/styles/copilot.css`）

1. **修复 `TargetJdEditor.tsx`（消除裸 `.card` / `.field-stack`）**：
   - 将 `<details className="card">` 替换为 `<details className="panel jd-panel">`。
   - `<summary>` 内呈现精致单行布局：`<BriefcaseBusiness size={16} aria-hidden="true" />` + `<span>{t('目标岗位 JD', 'Target job description')}</span>` + 若已保存 `jd` 则展示状态胶囊 `<Pill tone="accent">{[jd.companyName, jd.roleTitle].filter(Boolean).join(' · ') || t('已绑定', 'Linked')}</Pill>` + 右侧 `<ChevronDown size={16} aria-hidden="true" />`（展开旋转 `180deg`）。
   - 表单 `<form className="form-stack jd-form">`：公司与岗位放入 `.field-grid` 双列并排，岗位描述为下方宽多行文本域，按钮区「保存 JD」使用 `.button.primary.button-small`、「移除 JD」使用 `.button.button-quiet.danger-text.button-small`。
   - 样式写入 `apps/web/src/styles/copilot.css`（或在 `editor.css` 统一引入，确保 `StudioPage` 无需加载 Copilot 也能立即渲染 `TargetJdEditor` 与 `AiProposalsDrawer` 样式！**重要**：将 `.jd-panel` 与 `.proposal-card` 样式放入 `apps/web/src/styles/editor.css` 或在 `style.css` 中统一 `@import './styles/ai.css'`，避免懒加载 `CopilotSidebar` 前样式缺失）。
2. **修复 `AiProposalsDrawer.tsx`（消除裸 `.card` / `.diff-entry` / `.diff-grid`）**：
   - `Dialog` 内部用 `<div className="dialog-body proposal-list">` 包裹（修复当前直接裸放 `<Dialog>` 导致缺内边距的问题！）。
   - `ProposalCard` 的 `<article className="card">` 升级为 `<article className="proposal-card">`：
     - 提案理由 `<p className="proposal-rationale">` 呈现柔和引述样式。
     - 每条变更 `<section className="proposal-diff-entry" data-kind={change.kind}>`：顶部展示等宽路径 `<h3>` + 语义状态 `<Pill>`，内部 `<div className="proposal-diff-grid">` 并排展示 `<pre className="diff-before">` 与 `<pre className="diff-after">`（**严格保留 `.diff-before` / `.diff-after` 类名及文本内容**，分别赋予红/绿淡语义底色与 `border-radius: 8px`）。
     - 底部 `.actions`：「采纳」使用 `.button.primary.button-small`，「拒绝」使用 `.button.button-small`。
3. **升级 `CopilotSidebar.tsx` & `apps/web/src/styles/copilot.css`**：
   - `.copilot-sidebar` 升级为悬浮毛玻璃抽屉：
     - `background: var(--glass-bg-strong); backdrop-filter: var(--glass-blur); -webkit-backdrop-filter: var(--glass-blur); border: 1px solid var(--line); border-radius: var(--radius-lg); box-shadow: var(--overlay-shadow); animation: drawer-in 240ms var(--ease-out);`
     - `inset: calc(var(--bar-height) + 0.85rem) 0.85rem 0.85rem auto; width: min(27.5rem, 100vw - 1.7rem); padding: 1.15rem;`
   - 顶部 Header 展示 `<Sparkles size={17} aria-hidden="true" />` + `<h2>AI Copilot</h2>` + 语义化隐私胶囊（`localOffline` 用 `tone="success"`、云端脱敏用 `tone="accent"`、未配置用 `tone="neutral"`）。
   - 快捷动作 `.copilot-shortcuts` 渲染为精致圆角小胶囊（`border-radius: var(--radius-pill)`）。
   - 当 `messages.length === 0 && proposals.length === 0` 时，在 `.copilot-history` 内展示清爽的居中空态引导（说明本对话支持隐私保护与 Dry-run 提案审批，不直接覆写简历）。
   - 消息气泡：`.copilot-history > p` 升级为 `border-radius: 14px; padding: 0.65rem 0.85rem; max-width: 90%; font-size: 0.9rem; line-height: 1.55;`，用户消息 `[data-role='user']` 使用 Apple Blue `background: var(--accent); color: #ffffff; border-bottom-right-radius: 5px;`，助手消息使用 `background: var(--canvas); color: var(--ink); border: 1px solid var(--line); border-bottom-left-radius: 5px;`。
   - 底部输入表单升级为清爽圆角输入区，支持按 `Cmd/Ctrl + Enter` 快捷发送（可选增强，不破坏原表单提交）。

---

## 3. 关键兼容性与红线契约

### 3.1 不可破坏的 E2E 选择器契约（必须逐条核对）

现有 4 个 Playwright E2E 文件（`tests/e2e/{full-journey,user-isolation,ai-copilot,ai-proposals}.e2e.spec.ts`）依赖以下 DOM / ARIA 契约，改造期间**严禁破坏**：

| 序号 | E2E 依赖选择器 / 角色                                                   | 所在文件                                           | 保留约束                                                                        |
| :--- | :---------------------------------------------------------------------- | :------------------------------------------------- | :------------------------------------------------------------------------------ |
| 1    | `getByRole('navigation', { name: '主导航' })`                           | `workspace.tsx`                                    | 顶栏居中 `<nav className="primary-nav" aria-label={t('Main navigation')}>` 保留 |
| 2    | `locator('.user-menu summary')`                                         | `workspace.tsx`                                    | 用户切换继续使用 `<Popover className="user-menu">`                              |
| 3    | `getByRole('button', { name: '切换到英文界面' })`                       | `workspace.tsx`                                    | 语言切换按钮保留原 `aria-label`                                                 |
| 4    | `locator('.template-card')`、`locator('.tag-filter summary')`           | `templates.tsx`                                    | 保留类名与 `<Popover>` 结构                                                     |
| 5    | `getByRole('button', { name: '发布版本', exact: true })`                | `StudioPage.tsx`                                   | 保持在 Studio 顶栏直接可见，不可折叠进 Popover                                  |
| 6    | `getByRole('link', { name: '版本历史' })`                               | `StudioPage.tsx`                                   | 保持在 Studio 上下文栏直接可见，不可折叠进 Popover                              |
| 7    | `getByRole('status').filter({ hasText: '草稿已保存' })`                 | `StudioPage.tsx`                                   | 保存状态容器保留 `role="status"`                                                |
| 8    | `getByRole('button', { name: 'AI Copilot', exact: true })`              | `StudioPage.tsx`/`profile.tsx`                     | 图标加 `aria-hidden="true"`，按钮文本精确为 `AI Copilot`                        |
| 9    | `getByRole('button', { name: '待审提案 (1)' })`                         | `StudioPage.tsx`                                   | 按钮文案保持 `${localized('待审提案', 'Pending proposals')} (${count})`         |
| 10   | `locator('.diff-before')`、`locator('.diff-after')`、`sandbox`、`390px` | `VersionsPage`/`AiProposalsDrawer`/`ResumePreview` | 保留 `.diff-before`/`.diff-after`、iframe `sandbox` 及 390px 零溢出             |

### 3.2 双语词条约束（`zh-CN` / `en-US`）

- 本次改造以现有 `messages.zh-CN.json` 词条与 `useLocalizedText()` 为主；若新增任何经 `t(...)` 调用的英文键，必须在 `apps/web/src/messages.zh-CN.json` 中同步补齐中文翻译，确保 `MessageKey` 类型检查零报错。
- 推荐 `CopilotSidebar` 空态引导与 `TargetJdEditor` 状态文案沿用组件既有的 `useLocalizedText()` 双语内联方式（与文件现行写法保持一致）。

### 3.3 五大架构不变量检查（Five Hard Invariants）

- [x] **Git 边界与零绝对路径**：仅改动 `apps/web/src/**` 与文档/KB，零 `data/` 写入、零本机绝对路径。
- [x] **系统库只读 & CoW 安全**：不触碰 `system.db` 或模板 CoW 写逻辑。
- [x] **物理用户隔离与路径守卫**：保留 `switchUser` 中 `queryClient.clear()` + `<main key={id}>` 重建语义，不改变 `X-User-Id` 机制。
- [x] **同构渲染与零 XSS/外网泄露**：不改 `@personal-resume/renderer`、不改 `<iframe sandbox>`、不引入外部字体 CDN。
- [x] **不可变双快照与零 PII 日志**：不改版本快照与服务端日志策略。

---

## 4. File-by-File Implementation Plan（开发 Agent 逐文件清单）

| Step | Action | Exact Repo-Relative Path                   | Concrete Responsibility                                                                                                           |
| :--- | :----- | :----------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Modify | `apps/web/src/styles/foundation.css`       | 全面升级 `:root` Apple Light Tokens、系统字体、胶囊按钮与按压微动效、柔光输入环、毛玻璃 Popover/Dialog 动画                       |
| 2    | Modify | `apps/web/src/workspace.tsx`               | 移除左侧 `<aside className="app-sidebar">`，迁移 `<nav className="primary-nav">` 至顶栏居中，隐私提示入用户菜单底部               |
| 3    | Modify | `apps/web/src/styles/workspace.css`        | 实现 52px 毛玻璃一体化顶栏、居中胶囊分段导航、Onboarding 欢迎页精修及 760px/390px 移动端零溢出响应                                |
| 4    | Modify | `apps/web/src/profile.tsx`                 | 优化 `ProfilePage` 顶部按钮层级（`AI Copilot` 加 Sparkles 图标、唯一主蓝 CTA）、外层宽度聚焦与状态行精简                          |
| 5    | Modify | `apps/web/src/StudioPage.tsx`              | 收敛 4~5 层顶条为 2 层（Header + `.studio-context-bar` 分段模式切换/提案/版本入口），将 `TargetJdEditor` 移入左栏顶部             |
| 6    | Modify | `apps/web/src/ResumePreview.tsx`           | 配合画廊托盘与胶囊缩放条微调预览工具栏结构（严禁改动 `sandbox` 与同构渲染逻辑）                                                   |
| 7    | Modify | `apps/web/src/styles/editor.css`           | 升级分屏比例、粘性目录、表单留白、Apple 分段控制器、A4 纸张托盘投影，并补齐 `.jd-panel` / `.proposal-*` 样式                      |
| 8    | Modify | `apps/web/src/templates.tsx`               | 模板卡底部「使用模板」改浅蓝胶囊，优化工具栏节奏与画廊容器宽度                                                                    |
| 9    | Modify | `apps/web/src/TemplateTools.tsx`           | `TagManager` 默认色值更新为 `#0071e3`                                                                                             |
| 10   | Modify | `apps/web/src/template-editor.tsx`         | 模式切换升级为 Apple 分段胶囊，充分享受移除侧栏后的宽屏编辑体验                                                                   |
| 11   | Modify | `apps/web/src/resumes.tsx`                 | 配合极简表格与状态胶囊微调结构（保留全部 E2E 表格角色与列语义）                                                                   |
| 12   | Modify | `apps/web/src/VersionsPage.tsx`            | 配合粘性时间轴与语义化 Diff 样式微调结构（保留 `.diff-before` / `.diff-after`）                                                   |
| 13   | Modify | `apps/web/src/styles/collections.css`      | 升级模板画廊微抬动效与毛玻璃预览徽章、简历列表极简表格、版本时间轴与语义 Diff 色彩                                                |
| 14   | Modify | `apps/web/src/TargetJdEditor.tsx`          | 替换裸 `.card` / `.field-stack` 为 `.panel.jd-panel` + `.form-stack` + `.field-grid` + 状态胶囊与图标                             |
| 15   | Modify | `apps/web/src/AiProposalsDrawer.tsx`       | 补齐 `.dialog-body`，替换裸 `.card` / `.diff-entry` / `.diff-grid` 为规范 `.proposal-*` 样式（保留 `.diff-before`/`.diff-after`） |
| 16   | Modify | `apps/web/src/CopilotSidebar.tsx`          | 顶部加 Sparkles 图标与语义隐私胶囊、补充空对话态极简引导语、保留全部 E2E 角色与文本契约                                           |
| 17   | Modify | `apps/web/src/styles/copilot.css`          | 升级毛玻璃滑入侧栏、Apple Blue 用户气泡与柔灰助手气泡、圆角快捷胶囊与输入区质感                                                   |
| 18   | Modify | `apps/web/src/messages.zh-CN.json`（按需） | 仅当新增 `t(...)` 键时同步补充中文翻译                                                                                            |

---

## 5. Acceptance Criteria & Test Cases (`TC-*`)

| TC-ID       | Priority | Layer          | Scenario & Expected Result                                                                                                                                                                        |
| :---------- | :------: | :------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `TC-UI-001` |    P0    | e2e / visual   | 桌面端（`1440×900`）打开应用：顶部毛玻璃导航栏高度约 `52px`，无左侧常驻边栏，3 个主导航居中胶囊展示且激活项有纯白底+阴影，语言/用户菜单右对齐；切换用户时隐私提示在菜单底部可见。                 |
| `TC-UI-002` |    P0    | e2e / visual   | 进入 `/resumes/:id/studio`：主内容分屏上方仅有 2 层横条（标题主操作行 + 模式/提案/版本上下文栏），`TargetJdEditor` 位于左栏顶部且为圆角卡片样式（无裸 `<details>`）；展开/保存/移除 JD 样式完整。 |
| `TC-UI-003` |    P0    | e2e / visual   | 在 Studio 打开「待审提案」弹窗与「AI Copilot」侧栏：提案卡片具备完整卡片间距、左右语义 Diff 背景（`.diff-before`/`.diff-after` 可见）；Copilot 呈现毛玻璃侧栏、空态引导与蓝/灰区分气泡。          |
| `TC-UI-004` |    P0    | e2e / visual   | 模板广场（`/templates`）6 套模板卡片悬停轻抬且预览毛玻璃胶囊浮现；进入模板定制器（`/templates/:id/edit`）为全宽分屏，A4 预览纸张在柔灰托盘上立体呈现且 `<iframe sandbox>` 不含 `allow-scripts`。  |
| `TC-UI-005` |    P0    | e2e / mobile   | 移动端视口（`390×844`）遍历 `/onboarding`、`/profile`、`/templates`、`/resumes`、`/resumes/:id/studio`：顶栏胶囊导航折行整齐、`document.documentElement.scrollWidth === 390` 零横向溢出。         |
| `TC-UI-006` |    P0    | regression e2e | 既有全部 4 套 E2E（`TC-E2E-001`、`TC-E2E-002`、`TC-TPL-E2E-001`、`TC-RSM-E2E-001`、`TC-AI-009/010`、`TC-AI-012/015`）无需降级断言即可全量通过。                                                   |
| `TC-UI-007` |    P1    | a11y / i18n    | 中英文切换后导航胶囊、按钮、弹窗与表格均无重叠或溢出；`prefers-reduced-motion: reduce` 生效；所有主文字/次文字/主按钮配色满足 WCAG AA 对比度。                                                    |

---

## 6. Dev Agent Verification & Delivery Checklist

开发 Agent 完成全部代码改造后，按以下顺序完成自检与交付：

1. **构建与自动化门禁**：
   - [ ] `pnpm typecheck`（全仓零类型错误，含 `MessageKey` 双语检查）
   - [ ] `pnpm test`（全仓 Vitest 单测与集成测试通过）
   - [ ] `pnpm build`（前后端生产构建通过）
   - [ ] `pnpm format:check`（Prettier 格式零告警）
   - [ ] `pnpm test:e2e`（全部 4 套 Playwright E2E 通过，含 390px 移动端与 AI Copilot/提案验收）
2. **人工/浏览器快速视觉巡检（如具备浏览器工具）**：
   - [ ] 检查桌面 `1440×900` 与移动 `390×844` 下 7 个路由页及 `Dialog`、`Popover`、`TargetJdEditor`、`AiProposalsDrawer`、`CopilotSidebar` 均无样式错位或外网字体请求。
3. **知识库与文档联动同步（遵循 `manage-project-knowledge`）**：
   - [ ] 将 `docs/06-engineering-standards.md §7.1` 更新为引用 [docs/09-frontend-design-system.md](../09-frontend-design-system.md) 的 Apple 风格浅色 Token 摘要（消除旧 Stripe 变量描述漂移）。
   - [ ] 更新 `agent-kb/domains/frontend-workspace.md`、`agent-kb/index.json`（在 `L3` 与 `frontend-workspace.normativeSpecs` 注册 `docs/09-frontend-design-system.md`）与 `README.md` 规范文档导航表。
   - [ ] 将本规格书顶部 `Status` 更新为 `implemented`，并在 `docs/specs/README.md` 索引表同步状态。
4. **原子提交与推送（遵循 `agent-kb/playbooks/git-workflow.md §4`）**：
   - [ ] 运行 `git status -s` 核对仅暂存本次改动文件，不含 `data/`、`*.db*`、`.env` 或其他会话未提交改动。
   - [ ] 按 Conventional Commits 模板（如 `feat(web): adopt Apple-inspired clean design system and top glass navigation`）原子提交并 `git push`。
