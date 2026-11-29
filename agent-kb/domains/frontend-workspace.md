# Domain: 前端工作台架构 (`@personal-resume/web`)

> **适用任务**：修改页面交互、表单编辑、A4 预览画布、模板广场与 CodeMirror 编辑器、版本 Diff 视图或全局状态/双语。
> **真实源码**：`apps/web/src/*`（React 18 + Vite + TanStack Query + Zustand + CodeMirror 6 + Tailwind CSS）
> **L3 深度规范**：[docs/01-architecture-and-tech-spec.md §5](../../docs/01-architecture-and-tech-spec.md#5-前端信息架构与核心页面交互规范)、[docs/06-engineering-standards.md §7](../../docs/06-engineering-standards.md#7-前端-uiux-设计与交互准则)

---

## 1. 路由表与页面文件映射

| 路由路径                | 渲染组件                              | 真实源码文件                                            | 核心职责                                                                                                                |
| :---------------------- | :------------------------------------ | :------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------- |
| `/onboarding`           | `Onboarding`                          | `apps/web/src/workspace.tsx`                            | 本机无用户或点击「新建本地用户」时进入；创建隔离工作区并可选载入中/英示例档案                                           |
| `/profile`              | `ProfilePage`                         | `apps/web/src/profile.tsx`                              | 基础信息表单（含自定义键值字段、4 种自定义模块、头像上传、JSON 导入导出、历史留档备份/恢复）                            |
| `/templates`            | `TemplatesPage`                       | `apps/web/src/templates.tsx`                            | 模板广场（三维标签 `any`/`all` 多选、搜索、模式/来源筛选、微缩预览、导入/Fork/重置/删除、用户标签管理）                 |
| `/templates/:id/edit`   | `TemplateEditorPage`（`lazy` 懒加载） | `apps/web/src/template-editor.tsx` + `template-lint.ts` | 双模式定制器：可视化参数面板 + CodeMirror 6 JSON/Handlebars/CSS 编辑与实时诊断 + 右侧真实/示例 A4 预览                  |
| `/resumes`              | `ResumesPage`                         | `apps/web/src/resumes.tsx` + `CreateResumeDialog.tsx`   | 我的简历工作副本列表（含基础信息落后提示、新建/复制/删除入口）                                                          |
| `/resumes/:id/studio`   | `StudioPage`                          | `apps/web/src/StudioPage.tsx`                           | 派生微调工作台（内容裁剪/改写/排序、局部或全量同步基础信息、实时换模板、语言与页码开关、发布版本、PDF 导出/浏览器打印） |
| `/resumes/:id/versions` | `VersionsPage`                        | `apps/web/src/VersionsPage.tsx`                         | 不可变版本时间轴、冻结快照精确预览、双版本 Diff 对比、回滚/派生新草稿、历史版本 PDF/JSON 导出                           |

> **关键约束**：以上 7 个业务路由 + `/` 均在 `apps/server/src/web.ts` 中显式白名单注册；新增前端路由时必须两边同步更新！

---

## 2. 全局状态、请求、未保存拦截与双语约定

- **工作区状态（`apps/web/src/state.ts` -> `useWorkspace`）**：
  - 使用 Zustand 持有 `id`（当前激活用户 ID，持久化在 `localStorage.activeUserId`）、`language`（`"zh-CN" | "en-US"`，持久化在 `localStorage.interfaceLocale`）与 `dirty`（当前编辑器是否存在未保存改动）。
  - 顶栏切换用户（`switchUser` in `workspace.tsx`）时**必须先 `queryClient.clear()`**，再 `select(user.id, user.preferredLocale)` 并以 `<main key={id}>` 强制卸载重建页面状态，彻底防止跨用户状态残留。
- **未保存提醒与保存快捷键（`use-editor-guard.ts` + `workspace.tsx`）**：
  - 表单/编辑器页面通过 `useEditorGuard(dirty, save)` 统一绑定 `Cmd/Ctrl + S`（弹窗打开时跳过）与浏览器 `beforeunload`；`workspace.tsx` 通过 React Router `useBlocker` 拦截站内路由跳转并弹出二次确认。
- **数据请求（`apps/web/src/api.ts` & `state.ts`）**：
  - 所有 `/api/v1/*` 请求经 `api()` / `binary()` 发出，自动附带 `X-User-Id` Header；后端校验错误自动展开 `error.details` 路径消息，常见错误码经 `i18n.ts` 的 `errorMessages` 映射为本地化提示。
  - `useResource<T>(path)` 将 `[userId, path]` 作为 TanStack Query Key，天然按用户隔离缓存。
  - `useAction()` 封装异步提交的 `pending` / `error` 状态并带并发防重入锁（`busy` ref）。
- **双语切换（`i18n.ts` + `messages.zh-CN.json`）**：
  - 界面静态文案通过 `useTranslate()`（底层 `i18next` + `react-i18next`，英文作 `MessageKey`，中文维护在 `messages.zh-CN.json`）；数据层的双语字段（如模板名/标签名）使用 `useLocalizedText()`。

---

## 3. A4 同构预览画布与沙箱机制（`apps/web/src/ResumePreview.tsx`）

`Preview` 组件是模板广场微缩卡片、模板定制器、简历工作台与版本预览的**统一渲染画布**：

1. **离线字体对齐**：通过 `useResource<RenderFont[]>("/fonts")` 拉取服务端本地 `.woff2` 字体传入 `renderResumeHtml`，与后端 Playwright 导出字体一致。
2. **头像安全加载**：若 `data.basics.avatar` 为 `/api/v1/assets/<activeUserId>/...`，先用带 `X-User-Id` 的 `binary()` 拉取并转为 DataURL 再交给渲染器（避免 `<iframe srcDoc>` 缺失 Header 或越权）。
3. **150ms 防抖渲染**：非微缩模式下延迟 `150ms` 调用 `renderResumeHtml`，防止表单高频输入卡顿。
4. **缩放与纸张适配**：用 `ResizeObserver` 监听容器宽度，支持「适合宽度」与 `50% ~ 150%` 缩放；纸张基准尺寸 `A4: 793.7 × 1122.5px`、`Letter: 816 × 1056px`。
5. **沙箱边界**：`<iframe srcDoc={result.html} sandbox={printRef ? "allow-same-origin allow-modals" : "allow-same-origin"} />` — **严禁添加 `allow-scripts`**；仅当需要调用 `iframe.contentWindow.print()`（浏览器打印兜底）时额外开启 `allow-modals`。

---

## 4. 模板编辑器与 CodeMirror 实时诊断（`template-lint.ts`）

- `TemplateEditorPage` 通过 `React.lazy` 懒加载，避免把 CodeMirror 6 打包进首屏主包。
- `templateJsonLint` 将 `validateRenderableTemplate` 返回的 `ValidationIssue.path` 精确映射到 JSON Lezer AST 节点区间，在编辑器内实时高亮错误（同时覆盖 Zod 协议错误、安全 CSS/HTML 违规与 Handlebars 编译语法错误）。
- `templateFieldLint` 用于在 `custom-html` 模式下对独立的 Handlebars 模板框与 CSS 框做定点诊断。
- **隐藏耦合提醒（`TemplateTools.tsx` & `ColdStartPrompt.tsx`）**：
  - `ProtocolHelp` 通过 Vite `?raw` 直接读取 `docs/03-template-protocol-standard.md`，用正则提取其中的 ` ```json ` 示例和「请严格按照 Personal Resume」开头的 AI Prompt 引用块。修改 `docs/03-template-protocol-standard.md` 格式时必须验证模板广场的「协议帮助/导入范例」解析未受破坏。
  - `cold-start-prompt.ts`（供 `ColdStartPrompt.tsx` 调用）通过 Vite `?raw` 读取 `docs/08-cold-start-material-prompt.md`，按 `<!-- prompt:zh-CN:start -->` / `<!-- prompt:en-US:start -->` 注释标记提取中英双语冷启动通用提示词供基础信息页一键复制。修改 `docs/08-cold-start-material-prompt.md` 时务必保留注释标记并运行 `cold-start-prompt.test.ts`。

## Studio 提案与目标岗位

`StudioPage.tsx` 使用按工作区隔离的待审查询展示计数。 `AiProposalsDrawer.tsx` 按需加载并展示持久化提案 Diff，采纳或拒绝后刷新当前工作区查询。草稿存在本地未保存编辑时，采纳按钮禁用。`TargetJdEditor.tsx` 在工作台内编辑、保存和移除绑定 JD。

## Copilot 侧栏

`ProfilePage` 与 `StudioPage` 通过 `React.lazy` 加载 `CopilotSidebar.tsx`。侧栏使用 `api.ts` / `ai-chat-stream.ts` 消费 SSE，内联提案卡片复用 M2 审批操作。工作区 `<main key={id}>` 切换时卸载侧栏并取消请求，重新进入时建立空对话。
