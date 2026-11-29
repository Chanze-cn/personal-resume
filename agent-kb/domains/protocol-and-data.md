# Domain: 共享协议与数据校验 (`@personal-resume/protocol`)

> **适用任务**：修改简历字段、自定义模块、模板协议、标签字典、中英默认标题或安全 CSS/HTML 规则。
> **真实源码**：`packages/protocol/src/`（共 6 个源码文件 + `protocol.test.ts`）
> **L3 深度规范**：[docs/02-resume-data-protocol.md](../../docs/02-resume-data-protocol.md)、[docs/03-template-protocol-standard.md](../../docs/03-template-protocol-standard.md)、[schemas/resume-data.v1.schema.json](../../schemas/resume-data.v1.schema.json)、[schemas/template-protocol.v1.schema.json](../../schemas/template-protocol.v1.schema.json)

---

## 1. 核心 Schema 与导出清单

| 文件                 | 核心导出                                                                                       | 关键约束                                                                                                    |
| :------------------- | :--------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------- |
| `resume-schema.ts`   | `ResumeDataSchema`, `ResumeData`, `Locale`, `builtInSections`                                  | 所有对象均 `.strict()`（拒绝未知字段）；字符串长度按 Unicode 码点（`[...value].length`）校验                |
| `template-schema.ts` | `TemplateProtocolSchema`, `TemplateProtocol`                                                   | `mode: "declarative" \| "custom-html"`；全量 `.strict()`；颜色强十六进制正则；数字 `.finite()` + 范围上下限 |
| `tag-schema.ts`      | `TagCategorySchema`, `TagSchema`, `Tag`                                                        | `category`: `role \| style \| stage`；`id` 正则 `/^(role\|style\|stage\|user):[a-z0-9_-]+$/`                |
| `i18n-labels.ts`     | `labels`                                                                                       | `zh-CN` / `en-US` 下全部内置区块默认标题、日期词（如「至今」/`Present`）及标签文案                          |
| `validators.ts`      | `isSafeCss`, `isSafeHtmlTemplate`, `validateResumeData`, `validateTemplate`, `ValidationIssue` | 统一校验与静态安全门禁入口                                                                                  |

---

## 2. ResumeData v1.0 结构要点

- **顶层元数据**：`schemaVersion: "1.0"`、`locale: "zh-CN" | "en-US"`、`sectionOrder`（控制渲染顺序）、`sectionMeta`（按区块键覆盖 `visible` 与自定义 `title`）。
- **10 个内置区块（`builtInSections`）**：`summary`、`work`、`projects`、`education`、`skills`、`certifications`、`awards`、`languages`、`publications`（加上独立必填项 `basics`）。
- **`basics` 扩展能力**：除常规字段（`name`/`headline`/`avatar`/`email`/`phone`/`location`/`website` 等）外，支持 `links[]` 与 `customFields[]`（任意键值对，每项含 `visible`）。
- **4 种自定义模块（`customSections[]`，区块键 `custom:<id>`）**：
  - `timeline` → `timelineItems[]`（经历型：标题/副标题/起止时间/亮点/标签）
  - `list` → `listItems[]`（要点列表型：`label`/`value`/`date`/`url`）
  - `tags` → `tagGroups[]`（标签分组型：`groupName`/`tags[]`）
  - `richtext` → `markdownContent`（Markdown 富文本，最大 5000 字符）

---

## 3. TemplateProtocol v1.0 双模式要点

- **公共段**：`protocolVersion: "1.0"`、`id`、**`mode`**、`meta`（双语名称/描述/版本/支持语言/推荐标签/`capabilities`）、`page`（`A4`/`Letter`、边距 `0~35mm`、背景色、分页/页码格式）、`tokens`（`colors`/`typography`/`spacing`/`shape`）、可选 `customCss`。
- **模式 A（`declarative`）**：
  - `layout`：5 种骨架（`single-column`, `two-column-left`, `two-column-right`, `top-banner-two-column`, `editorial-split`）+ 侧栏占比与分区分配（`sidebarSections` / `mainSections` / `unassignedSectionTarget`）。
  - `header`：5 种页眉变体（`centered`, `left-right-split`, `banner-solid`, `sidebar-profile`, `minimal-ats`）。
  - `sectionHeading`：6 种标题样式；`sections`：日期格式、项目符号、工作/项目/教育 5 种条目变体、技能 4 种样式。
- **模式 B（`custom-html`）**：
  - `customHtml`: `{ htmlTemplate, css, fallbackToGenericCustomSections }`。

---

## 4. 静态安全规则（`validators.ts`）

- **`isSafeCss(css)`**：
  - 先剥离注释，再临时放行 `url(data:image/(png|jpeg|webp|gif);base64,...)`；
  - 随后严格拒绝任何 `<`, `>`, `\`, `@`（禁止 `@import`、`@media`、`@font-face` 等 at-rule）及控制字符；
  - 拒绝任何残留 `url(`, `expression(`, `image-set(`, `image(`, `src(` 以及 `behavior:` / `-moz-binding:`。
- **`isSafeHtmlTemplate(html)`**：
  - 拒绝 `<script>`, `<iframe>`, `<object>`, `<embed>`, `<form>`, `<style>`, `<link>`, `<meta>`, `<base>`, `<svg>`, `<math>` 标签；
  - 拒绝任何 `on*=`、`srcdoc=`、`style=` 内联属性以及 `javascript:` 伪协议。

> **修改协议的黄金法则**：① 更新 `packages/protocol/src/*` 的 Zod Schema 时，同步更新 `schemas/*.schema.json` 保持语义一致；② 改动后必须运行 `pnpm build:shared` 让 `renderer`/`server`/`web` 读取最新类型与产物。
