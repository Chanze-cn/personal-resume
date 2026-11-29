# Domain: 同构渲染引擎与高保真 PDF 导出

> **适用任务**：修改声明式排版样式、Handlebars 模板渲染、CSS 作用域、XSS 清洗、分页与页码、字体加载或 Playwright PDF 导出。
> **真实源码**：`packages/renderer/src/*` + `apps/server/src/pdf.ts`
> **L3 深度规范**：[docs/01-architecture-and-tech-spec.md §6](../../docs/01-architecture-and-tech-spec.md#6-同构渲染引擎与高保真-pdf-导出管线)、[docs/03-template-protocol-standard.md](../../docs/03-template-protocol-standard.md)

---

## 1. 同构渲染主入口（`packages/renderer/src/index.ts`）

```ts
renderResumeHtml(resume: ResumeData, template: TemplateProtocol, options: RenderOptions): RenderResult
```

- **入参 `RenderOptions`**：`locale`、`assetBaseUrl?`、`showPageBreakGuides?`（仅前端预览开启）、`includePageNumbers?`（可覆盖模板默认页码开关）、`fonts?: RenderFont[]`（离线 `.woff2` Base64 数组）。
- **执行管线**：
  1. `resolveSections(resume, locale)`：按 `sectionOrder` + 内置与自定义区块补齐顺序，自动过滤 `visible === false` 以及无可见条目的空区块（不渲染孤立标题）。
  2. 分支渲染：
     - `declarative` → `renderDeclarative(...)`（`declarative.ts`）
     - `custom-html` → `renderCustom(...)`（`custom-html.ts`），若开启 `fallbackToGenericCustomSections` 则自动把用户自定义区块经 `renderSection` 追加到尾部。
  3. 样式合成：`documentCss(template, options)`（`styles.ts`）生成 `@font-face`、`@page`（含页码计数器 `counter(page)`/`counter(pages)`）、Design Tokens CSS 变量与声明式布局样式；随后拼接经 `scopeCss()` 封装的 `customHtml.css` 与 `customCss`（校验不通过记入 `warnings` 并丢弃）。
  4. 输出自包含 HTML5 文档，内嵌严格 `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; font-src data:">`，正文包裹在 `<div class="resume-root <layoutType>">` 内。

---

## 2. 安全清洗、Handlebars Helpers 与 CSS 作用域

- **Handlebars 沙箱（`custom-html.ts`）**：
  - 每次渲染使用独立 `Handlebars.create()`，编译选项强制 `{ allowProtoPropertiesByDefault: false, allowProtoMethodsByDefault: false }`。
  - 上下文变量：`resume`, `orderedSections`, `locale`, `t`（`labels[locale]`）, `tokens`, `page`。
  - 11 个内置 Helpers：`formatDate`, `dateRange`, `md`, `join`, `eq`, `ne`, `and`, `or`, `hasVisible`, `visibleItems`, `skillPercent`。
- **DOMPurify 清洗（`content.ts` -> `sanitize()`）**：
  - 仅放行安全语义标签与属性白名单；
  - 对所有 `<img>` 额外校验 `src`：仅允许 `data:image/(png|jpeg|webp|gif);base64,...` 或与 `resume.basics.avatar` 精确匹配的合法站内路径 `/api/v1/assets/...`，其余外链图片直接移除。
- **`scopeCss(css)`（`custom-html.ts`）**：
  - 必须先通过 `isSafeCss(css)`；仅接受扁平 `selector { declarations }` 规则块（拒绝嵌套大括号和伪类函数如 `:is(...)` / `:has(...)`）；自动给未以 `.resume-root` 开头的合法选择器补齐 `.resume-root ` 前缀。
- **统一可渲染校验（`validation.ts` -> `validateRenderableTemplate`）**：
  - 串联 `validateTemplate`（Zod + `isSafeCss` + `isSafeHtmlTemplate`）+ `Handlebars.precompile` 语法检查 + `scopeCss` 可封装检查。
  - **被四处共用**：种子启动同步（`store.ts`）、模板保存 API（`resources.ts`）、在线校验接口 `/templates/validate`（`app.ts`）、前端 CodeMirror Lint（`template-lint.ts`）。

---

## 3. 后端 Playwright PDF 导出管线（`apps/server/src/pdf.ts`）

| 机制                 | 实现细节                                                                                                                                                                                                                                            |
| :------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **浏览器单例复用池** | 懒启动单个 Chromium 实例，并发上限由 `PLAYWRIGHT_MAX_CONCURRENCY` 控制（默认 `2`，上限 `16`），空闲超时由 `PLAYWRIGHT_IDLE_TIMEOUT_MS` 控制（默认 `600000ms` = 10 分钟，`timer.unref()` 不阻塞进程退出）；启动失败抛出 `503 PDF_ENGINE_UNAVAILABLE` |
| **零外网隔离执行**   | 每次导出创建独立 `BrowserContext({ javaScriptEnabled: false, offline: true })`，并 `context.route("**/*", route => route.abort())` 拦截一切外部请求                                                                                                 |
| **头像离线内联**     | `inlineAvatar(store, db, userId, data)` 仅当 `avatar` 以当前用户的 `/api/v1/assets/<userId>/` 开头时从磁盘读文件转为 `data:<mime>;base64,...`；若指向其他用户路径则直接置 `undefined`（防跨用户资产泄露）                                           |
| **本地离线字体**     | `localFonts()` 在服务启动时扫描 `apps/server/public/fonts/*.woff2`（校验 `wOF2` 魔数），通过 `RenderOptions.fonts` 内联注入 `@font-face`，同时通过 `GET /api/v1/fonts` 同步给前端预览画布保证字体 100% 一致                                         |
| **打印参数**         | `page.pdf({ format: template.page.size, printBackground: true, preferCSSPageSize: true, scale })`                                                                                                                                                   |

---

## 4. 常见改动防踩坑

- `packages/renderer` 必须是**严格纯函数**（禁止 `node:fs`、网络或修改入参），因为它会同时被浏览器 Vite 打包与 Node 后端加载。
- 修改 `documentCss()` 中与页面尺寸/边距相关样式时，需同时确认 `@media screen`（前端预览纸张与分页参考虚线）与 `@page`（打印/PDF 输出）的一致性。

## 布局遥测

声明式区块输出 `data-section` 锚点。`layout-telemetry.ts` 通过 `pdfService.withIsolatedPage` 复用 PDF 的 Chromium 池和离线安全策略，测量打印样式下的内容高度、区块占比和长条目。无锚点的自定义 HTML 返回空的区块指标以及 `NO_SECTION_ANCHORS`。
