# `@personal-resume/web`

基于 React + Vite + Tailwind CSS 的简历编辑、模板定制、实时 A4 预览与版本追溯前端工作台。

## 规范依据

- 前端路由地图、页面交互、预览沙箱与双语规范：[../../docs/01-architecture-and-tech-spec.md](../../docs/01-architecture-and-tech-spec.md#5-前端信息架构与核心页面交互规范)
- 简历数据协议（基础信息表单与自定义模块）：[../../docs/02-resume-data-protocol.md](../../docs/02-resume-data-protocol.md)
- 模板双模式定制器协议标准：[../../docs/03-template-protocol-standard.md](../../docs/03-template-protocol-standard.md)
- 同构预览渲染器：[../../packages/renderer/README.md](../../packages/renderer/README.md)

## 规划源码目录（待 Phase 4 实现）

- `src/api/` — 请求客户端（自动注入 `X-User-Id`）
- `src/stores/` — Zustand 本地用户状态与编辑器状态
- `src/i18n/` — `zh-CN` / `en-US` 界面国际化词典
- `src/components/` — 通用组件、顶栏用户切换器、A4 沙箱预览画布
- `src/pages/` — `OnboardingPage` / `ProfilePage` / `TemplatesPage` / `TemplateEditorPage` / `ResumesPage` / `StudioPage` / `VersionsPage`
