# `@personal-resume/renderer`

同构简历渲染引擎——供前端 [apps/web](../../apps/web/README.md) 实时 A4 预览与后端 [apps/server](../../apps/server/README.md) Playwright 高保真 PDF 导出**共同调用**，保证预览与导出像素级一致。

## 规范依据

- 渲染契约与打印分页规范：[../../docs/01-architecture-and-tech-spec.md](../../docs/01-architecture-and-tech-spec.md#6-同构渲染引擎与高保真-pdf-导出管线)
- 双模式模板协议与 Helpers 规范：[../../docs/03-template-protocol-standard.md](../../docs/03-template-protocol-standard.md)

## 规划源码模块（待 Phase 2 实现）

- `src/index.ts` — 统一入口 `renderResumeHtml(resume, template, options)`
- `src/document-shell.ts` — 自包含 HTML5 文档壳、`@page` 分页与打印规则
- `src/declarative/` — 声明式 JSON DSL 渲染管线（`css-generator.ts`, `layout-engine.ts`, `header-renderer.ts`, `section-renderers.ts`, `markdown.ts`）
- `src/custom-html/` — 高阶 Handlebars 安全渲染管线（`helpers.ts`, `compiler.ts`, `sanitizer.ts`）
