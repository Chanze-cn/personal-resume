# 03. 自定义简历模板协议标准与编写指南（Template Protocol v1.0）

> **文档受众**：本标准同时面向 **开发者**、**想定制专属简历风格的求职者** 以及 **AI 编程/写作助手**。
> 只要严格遵循本协议编写出一份合法 JSON，导入 `personal-resume` 系统后即可立即可视化预览、切换数据、生成版本并导出像素级一致的高保真 A4 PDF。
> 机器可执行 JSON Schema 见：[schemas/template-protocol.v1.schema.json](../schemas/template-protocol.v1.schema.json)。

---

## 1. 协议总览：双模式架构

`TemplateProtocol v1.0` 支持两种互补的模板渲染模式，通过顶层 `mode` 字段区分：

| 模式                                 | `mode` 值       | 适用人群与场景                                                           | 优势                                                                                                                                                                   |
| :----------------------------------- | :-------------- | :----------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **声明式 JSON DSL 模式（默认推荐）** | `"declarative"` | 90% 用户、可视化编辑器微调、AI 稳定生成                                  | **零代码、零 XSS 风险**；通过详尽的页面、网格、设计令牌（Design Tokens）、区块变体与可选 Scoped CSS 覆盖，即可组合出上百种精致简历风格；且天然适配系统可视化面板调节。 |
| **高阶自定义 HTML/CSS 模式**         | `"custom-html"` | 前端开发者、设计师或需要极致非标创意排版（如斜切色块、特殊信息图）的用户 | 提供 **Handlebars HTML 模板 + Scoped CSS**，类似 JSON Resume 主题，享受 100% 自由 DOM 结构控制，同时自动受 DOMPurify 安全清洗与打印沙箱保护。                          |

### 1.1 通用顶层结构

无论哪种模式，一份合法的模板协议 JSON 均包含以下顶层字段：

```ts
export interface TemplateProtocol {
  protocolVersion: '1.0'; // 必填，固定 "1.0"
  id: string; // 模板唯一标识符，正则 ^[a-z0-9][a-z0-9-_]{2,63}$
  mode: 'declarative' | 'custom-html'; // 渲染模式

  meta: {
    nameZh: string; // 中文名称，如 "极客清朗单栏"
    nameEn: string; // 英文名称，如 "Tech Modern Clean"
    descriptionZh: string; // 中文风格与适用场景简介
    descriptionEn: string; // 英文简介
    author: string; // 作者名（系统预置为 "Personal Resume Official"）
    version: string; // 模板语义版本，如 "1.0.0"
    supportedLocales: ('zh-CN' | 'en-US')[];
    recommendedTags: string[]; // 推荐岗位/风格标签 ID 数组，如 ["role:backend", "style:ats-friendly"]
    capabilities: {
      supportsAvatar: boolean; // 是否支持显示证件照头像
      supportsTwoColumn: boolean; // 是否包含多栏布局
      atsFriendly: boolean; // 是否针对 ATS 解析做纯线性结构优化
      supportsCustomSections: boolean; // 是否支持渲染用户自定义模块（强烈建议 true）
    };
  };

  page: PageConfig; // 页面尺寸、边距、分页与页眉页脚规范（双模式共用）
  tokens: DesignTokens; // 设计令牌：配色、字体、字号、间距、圆角、边框（双模式共用，自动注入为 CSS Variables）

  declarative?: DeclarativeConfig; // 当 mode === 'declarative' 时必填
  customHtml?: CustomHtmlConfig; // 当 mode === 'custom-html' 时必填
  customCss?: string; // 可选：附加 Scoped CSS 覆写（双模式均可用，受安全校验约束）
}
```

---

## 2. 公共配置规范：`page` 与 `tokens`

### 2.1 `page`（页面盒模型与打印分页控制）

```json
"page": {
  "size": "A4",
  "orientation": "portrait",
  "marginMm": { "top": 12, "right": 14, "bottom": 12, "left": 14 },
  "backgroundColor": "#FFFFFF",
  "pagination": {
    "avoidBreakInsideItems": true,
    "keepHeadingWithNext": true,
    "showPageNumbers": false,
    "pageNumberPosition": "bottom-right",
    "pageNumberFormat": "{page} / {total}"
  }
}
```

| 字段                               | 允许值 / 单位                                            | 说明                                                                                                 |
| :--------------------------------- | :------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| `size`                             | `"A4"` \| `"Letter"`                                     | 纸张规格。A4 为 `210mm × 297mm`（国内标准），Letter 为 `8.5in × 11in`（北美标准）                    |
| `orientation`                      | `"portrait"`                                             | 固定纵向（预留枚举）                                                                                 |
| `marginMm`                         | `{ top, right, bottom, left }` (`0` ~ `35`)              | 页面打印安全边距（毫米）。若采用全出血顶部横幅或侧边栏，可将对应方向设为 `0`，由内部容器控制 padding |
| `backgroundColor`                  | Hex 颜色                                                 | 纸张底色，通常 `#FFFFFF` 或极浅米白 `#FCFBF9`                                                        |
| `pagination.avoidBreakInsideItems` | `boolean`                                                | 为 `true` 时对单条经历卡片施加 `break-inside: avoid`，防止同一段工作经历被硬生生从中间劈成两页       |
| `pagination.keepHeadingWithNext`   | `boolean`                                                | 为 `true` 时对区块标题施加 `break-after: avoid`，防止出现“页尾孤立标题”                              |
| `pagination.showPageNumbers`       | `boolean`                                                | 是否在页脚打印页码                                                                                   |
| `pagination.pageNumberPosition`    | `"bottom-left"` \| `"bottom-center"` \| `"bottom-right"` | 页码位置                                                                                             |

### 2.2 `tokens`（设计令牌 Design Tokens）

渲染器会自动把 `tokens` 中的所有键值映射为 `.resume-root` 下的 CSS 变量（如 `--color-primary`、`--font-sans`、`--text-body`、`--space-section`），**因此即使在 `custom-html` 模式下，模板 CSS 也可以直接引用这些变量以支持一键换肤！**

```json
"tokens": {
  "colors": {
    "primary": "#1E3A8A",
    "secondary": "#3B82F6",
    "accent": "#EFF6FF",
    "textPrimary": "#0F172A",
    "textSecondary": "#334155",
    "textMuted": "#64748B",
    "border": "#E2E8F0",
    "surface": "#F8FAFC",
    "sidebarBg": "#0F172A",
    "sidebarText": "#F8FAFC",
    "sidebarMuted": "#94A3B8",
    "badgeBg": "#EFF6FF",
    "badgeText": "#1D4ED8"
  },
  "typography": {
    "fontFamilyHeading": "\"Inter\", \"PingFang SC\", \"Noto Sans SC\", sans-serif",
    "fontFamilyBody": "\"Inter\", \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", sans-serif",
    "fontFamilyMono": "\"JetBrains Mono\", \"SFMono-Regular\", monospace",
    "nameSizePt": 20,
    "headlineSizePt": 11,
    "sectionTitleSizePt": 11.5,
    "itemTitleSizePt": 10.2,
    "bodySizePt": 9.4,
    "metaSizePt": 8.5,
    "lineHeight": 1.5,
    "headingWeight": 700,
    "letterSpacingHeading": "0.02em"
  },
  "spacing": {
    "sectionGapPx": 16,
    "itemGapPx": 10,
    "paragraphGapPx": 4,
    "bulletGapPx": 3,
    "columnGapPx": 20,
    "containerPaddingPx": 0
  },
  "shape": {
    "borderRadiusPx": 4,
    "avatarRadius": "rounded",
    "avatarSizePx": 72,
    "dividerStyle": "solid",
    "dividerWidthPx": 1
  }
}
```

- `shape.avatarRadius` 允许值：`"circle"`（圆形） | `"rounded"`（圆角矩形 `8px`） | `"square"`（直角证件照）
- `shape.dividerStyle` 允许值：`"solid"` | `"dashed"` | `"dotted"` | `"none"`

---

## 3. 模式一：`declarative`（声明式 JSON DSL 全字段参考）

当 `mode === "declarative"` 时，必须提供 `declarative` 对象，它由 5 个核心模块构成：

### 3.1 `declarative.layout`（布局骨架与栏位分配）

```json
"layout": {
  "type": "two-column-left",
  "sidebarWidthPercent": 31,
  "sidebarFullHeight": true,
  "headerPlacement": "main",
  "sidebarSections": ["skills", "languages", "certifications", "awards"],
  "mainSections": ["summary", "work", "projects", "education", "publications"],
  "unassignedSectionTarget": "main"
}
```

| 字段                      | 允许值                                                                                                               | 说明                                                                                                                                                                                                                                                                                                              |
| :------------------------ | :------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`                    | `"single-column"` \| `"two-column-left"` \| `"two-column-right"` \| `"top-banner-two-column"` \| `"editorial-split"` | 5 种标准简历布局骨架：<br>• `single-column`：经典单栏（ATS 最友好）<br>• `two-column-left`：左侧边栏 + 右侧主内容<br>• `two-column-right`：左侧主内容 + 右侧边栏<br>• `top-banner-two-column`：顶部通栏深色/浅色名片横幅 + 下方双栏<br>• `editorial-split`：左侧窄标（区块标题在左列）+ 右侧宽内容（杂志/设计风） |
| `sidebarWidthPercent`     | `22` ~ `42`（数字）                                                                                                  | 双栏或 `editorial-split` 模式下侧栏占比百分比                                                                                                                                                                                                                                                                     |
| `sidebarFullHeight`       | `boolean`                                                                                                            | 侧边栏背景色是否撑满整页高度                                                                                                                                                                                                                                                                                      |
| `headerPlacement`         | `"top"` \| `"sidebar"` \| `"main"`                                                                                   | 个人信息头部放置区域（`top`=通栏顶部，`sidebar`=侧栏顶端，`main`=主栏顶端）                                                                                                                                                                                                                                       |
| `sidebarSections`         | `SectionKey[]`                                                                                                       | 指定落入侧边栏的区块键名（双栏模式有效）                                                                                                                                                                                                                                                                          |
| `mainSections`            | `SectionKey[]`                                                                                                       | 指定落入主栏的区块键名                                                                                                                                                                                                                                                                                            |
| `unassignedSectionTarget` | `"main"` \| `"sidebar"`                                                                                              | 用户新增的任意 `custom:<id>` 模块若未显式出现在上面列表时，自动落入的目标栏位（默认 `"main"`），同时尊重用户在 `ResumeData.sectionOrder` 中的先后顺序                                                                                                                                                             |

### 3.2 `declarative.header`（个人信息页眉配置）

```json
"header": {
  "variant": "left-right-split",
  "showAvatar": true,
  "avatarPosition": "right",
  "showHeadline": true,
  "showBirthDate": true,
  "showJobStatus": true,
  "showExpectedSalary": false,
  "showIcons": true,
  "contactLayout": "inline-wrap",
  "contactSeparator": "·",
  "backgroundStyle": "none",
  "bottomBorder": true,
  "paddingPx": { "top": 0, "right": 0, "bottom": 12, "left": 0 }
}
```

- `variant`（5 种内置页眉排版变体）：
  1. `"centered"`：姓名居中、求职意向居中、联系方式一行居中（经典商务/华尔街/学术风）
  2. `"left-right-split"`：左姓名/意向/联系方式，右证件照头像或辅助联系信息（国内研发/产品最流行）
  3. `"banner-solid"`：主色实底横幅（白色反白文字，强烈视觉冲击，适合设计/高管/产品）
  4. `"sidebar-profile"`：垂直居中头像 + 姓名 + 纵向图标联系方式列表（专为左侧栏双栏定制）
  5. `"minimal-ats"`：无背景、无头像、极简左对齐大标题 + 紧凑单行联系信息（极致海外/ATS 规范）
- `contactLayout`：`"inline-wrap"`（水平流式带分隔符） | `"grid-2col"`（两列整齐对齐） | `"stacked"`（纵向逐行，适合侧栏）
- `backgroundStyle`：`"none"` | `"surface"`（浅灰底） | `"primary-solid"`（主色实底反白） | `"accent-tint"`（主色极浅底）

### 3.3 `declarative.sectionHeading`（区块标题视觉样式）

```json
"sectionHeading": {
  "variant": "left-bar",
  "uppercase": false,
  "showIcon": false,
  "iconStyle": "lucide-outline",
  "accentWidthPx": 3,
  "paddingBottomPx": 4,
  "marginBottomPx": 8
}
```

- `variant`（6 种精致标题样式）：
  1. `"underline"`：底部通栏细线 + 标题文字主色加粗
  2. `"underline-accent"`：底部灰色细线，文字正下方叠加主色短粗强调线
  3. `"left-bar"`：左侧主色竖条（如 3px 宽）+ 可选极浅底色条
  4. `"pill-badge"`：圆角主色胶囊徽章标题 + 右侧水平延伸细线
  5. `"uppercase-divider"`：大写宽字距（Classic ATS / 华尔街金融风）+ 底部深色实线
  6. `"clean"`：纯文字排布（配合 `editorial-split` 左列标题极佳）

### 3.4 `declarative.sections`（各类型区块渲染变体与字段格式化）

```json
"sections": {
  "dateFormat": "YYYY.MM",
  "bulletStyle": "disc",
  "work": {
    "variant": "classic-two-line",
    "datePosition": "right",
    "showLocation": true,
    "showDepartment": true,
    "showTags": true,
    "tagStyle": "subtle-pill",
    "boldPrimaryField": "company"
  },
  "projects": {
    "variant": "classic-two-line",
    "datePosition": "right",
    "showRole": true,
    "showUrl": true,
    "showTechStack": true,
    "tagStyle": "mono-chip"
  },
  "education": {
    "variant": "compact-inline",
    "datePosition": "right",
    "showGpa": true,
    "showCourses": true
  },
  "skills": {
    "variant": "grouped-list",
    "columns": 1,
    "showProficiency": false
  },
  "summary": {
    "variant": "plain",
    "showHighlights": true
  },
  "genericCustom": {
    "timelineVariant": "classic-two-line",
    "listVariant": "key-value-inline",
    "tagsVariant": "tag-pills"
  }
}
```

#### 各变体枚举一览：

- **`bulletStyle`**：`"disc"`（实心圆点） | `"dash"`（短横 `–`） | `"arrow"`（小三角 `▸`） | `"square"`（小方块） | `"none"`
- **`work.variant` / `projects.variant` / `education.variant`**：
  - `"classic-two-line"`：第一行（左：公司/学校，右：时间），第二行（左：职位/专业，右：地点/GPA），下方要点
  - `"compact-inline"`：单行紧凑排列（公司 · 职位 | 地点 右对齐时间），大幅节省纵向空间，适合 1 页高密度简历
  - `"timeline"`：左侧垂直时间轴连线与主色圆点，右侧经历内容（现代科技/设计风）
  - `"card"`：每段经历带微弱浅底色与圆角边框包裹
  - `"left-date-column"`：左侧固定宽度时间列（如 `88px`），右侧主内容列（杂志/学术风）
- **`skills.variant`**：
  - `"grouped-list"`：**分组名**：技能1、技能2、技能3（最省空间、研发最爱）
  - `"tag-pills"`：分组小标题 + 圆角徽章标签云
  - `"progress-bars"`：技能名 + 精致进度条（适合双栏侧边栏）
  - `"grid-2col"`：两列紧凑矩阵展示
- **`summary.variant`**：`"plain"` | `"left-quote"`（左侧主色引用线 + 浅色底） | `"highlight-box"`（圆角卡片块）
- **`tagStyle`**：`"subtle-pill"` | `"outlined"` | `"mono-chip"`（等宽字体技术栈风） | `"plain-text"`

---

## 4. 模式二：`custom-html`（高阶 Handlebars + Scoped CSS 规范）

当 `mode === "custom-html"` 时，必须提供 `customHtml` 对象：

```json
"customHtml": {
  "engine": "handlebars",
  "htmlTemplate": "<div class=\"my-resume\">...</div>",
  "css": ".my-resume { font-family: var(--font-body); color: var(--color-text-primary); }",
  "fallbackToGenericCustomSections": true
}
```

### 4.1 模板内可直接访问的根上下文（Root Context）

渲染器会将以下标准对象注入 Handlebars 模板：

| 变量名            | 类型                     | 说明                                                                                                                                             |
| :---------------- | :----------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| `resume`          | `ResumeData`             | 完整的标准化简历数据（`resume.basics.name`, `resume.work`, ...）                                                                                 |
| `orderedSections` | `ResolvedSection[]`      | **强烈推荐遍历此数组**：已按 `sectionOrder` 排好序、已过滤隐藏/空区块、已自动解析中英标题（每项含 `{ key, title, isCustom, customType, data }`） |
| `locale`          | `'zh-CN' \| 'en-US'`     | 当前渲染语言                                                                                                                                     |
| `t`               | `Record<string, string>` | 按 `locale` 解析好的默认系统标签字典（如 `t.present`、`t.email`、`t.phone`、`t.gpa`）                                                            |
| `tokens`          | `DesignTokens`           | 当前模板的设计令牌对象                                                                                                                           |
| `page`            | `PageConfig`             | 页面参数                                                                                                                                         |

### 4.2 内置标准 Handlebars Helpers（开箱即用）

| Helper                     | 用法示例                                              | 作用                                                            |
| :------------------------- | :---------------------------------------------------- | :-------------------------------------------------------------- |
| `formatDate`               | `{{formatDate startDate "YYYY.MM"}}`                  | 按格式渲染标准日期                                              |
| `dateRange`                | `{{dateRange startDate endDate isCurrent "YYYY.MM"}}` | 自动拼接起止时间并处理 `至今 / Present`                         |
| `md`                       | `{{{md summary}}}`                                    | 安全渲染行内 Markdown（加粗/斜体/代码/链接），经 DOMPurify 清洗 |
| `join`                     | `{{join techStack " · "}}`                            | 用指定分隔符拼接字符串数组                                      |
| `eq` / `ne` / `and` / `or` | `{{#if (eq locale "zh-CN")}}...{{/if}}`               | 常用逻辑判断                                                    |
| `hasVisible`               | `{{#if (hasVisible resume.work)}}...{{/if}}`          | 判断数组中是否存在至少一条 `visible === true` 的条目            |
| `visibleItems`             | `{{#each (visibleItems resume.work)}}...{{/each}}`    | 仅迭代 `visible === true` 的条目                                |
| `skillPercent`             | `{{skillPercent level score}}`                        | 返回 `0`~`100` 的技能熟练度数值                                 |

### 4.3 安全约束与 Scoped CSS 规范（强校验）

1. **禁止脚本与危险标签**：`htmlTemplate` 渲染结果必经 `DOMPurify` 清洗，严格移除 `<script>`、`<iframe>`、`<object>`、`<embed>`、`<form>` 及一切 `on*` 事件属性与 `javascript:` 协议。
2. **禁止原型逃逸**：Handlebars 编译时关闭 `allowProtoPropertiesByDefault` 与 `allowProtoMethodsByDefault`。
3. **CSS 作用域与防外泄**：
   - `css` 与 `customCss` 禁止包含 `@import`、`expression(`、`behavior:` 以及指向外网的 `url(http://...)` / `url(https://...)`（仅允许 `data:image/`）。
   - 渲染器自动将模板 CSS 挂载于 `.resume-root` 作用域下，并附加标准 `@page` 打印规则。

---

## 5. 完整模板范例（可直接复制校验并导入）

### 5.1 范例 A：`declarative` 声明式模板（完整可运行）

```json
{
  "protocolVersion": "1.0",
  "id": "custom-emerald-tech",
  "mode": "declarative",
  "meta": {
    "nameZh": "翡翠青极简研发模板",
    "nameEn": "Emerald Minimal Tech",
    "descriptionZh": "清爽的青绿色强调色搭配紧凑单栏排版，突出技术栈与量化成果，完全兼容 ATS 系统。",
    "descriptionEn": "Clean emerald accent single-column layout tailored for engineers and ATS parsing.",
    "author": "User Custom",
    "version": "1.0.0",
    "supportedLocales": ["zh-CN", "en-US"],
    "recommendedTags": ["role:backend", "role:fullstack", "style:minimal", "style:ats-friendly"],
    "capabilities": {
      "supportsAvatar": true,
      "supportsTwoColumn": false,
      "atsFriendly": true,
      "supportsCustomSections": true
    }
  },
  "page": {
    "size": "A4",
    "orientation": "portrait",
    "marginMm": { "top": 12, "right": 14, "bottom": 12, "left": 14 },
    "backgroundColor": "#FFFFFF",
    "pagination": {
      "avoidBreakInsideItems": true,
      "keepHeadingWithNext": true,
      "showPageNumbers": false,
      "pageNumberPosition": "bottom-right",
      "pageNumberFormat": "{page} / {total}"
    }
  },
  "tokens": {
    "colors": {
      "primary": "#047857",
      "secondary": "#10B981",
      "accent": "#ECFDF5",
      "textPrimary": "#111827",
      "textSecondary": "#374151",
      "textMuted": "#6B7280",
      "border": "#D1FAE5",
      "surface": "#F9FAFB",
      "sidebarBg": "#F9FAFB",
      "sidebarText": "#111827",
      "sidebarMuted": "#6B7280",
      "badgeBg": "#ECFDF5",
      "badgeText": "#065F46"
    },
    "typography": {
      "fontFamilyHeading": "\"Inter\", \"PingFang SC\", \"Noto Sans SC\", sans-serif",
      "fontFamilyBody": "\"Inter\", \"PingFang SC\", \"Microsoft YaHei\", sans-serif",
      "fontFamilyMono": "\"JetBrains Mono\", monospace",
      "nameSizePt": 20,
      "headlineSizePt": 10.8,
      "sectionTitleSizePt": 11.2,
      "itemTitleSizePt": 10,
      "bodySizePt": 9.3,
      "metaSizePt": 8.5,
      "lineHeight": 1.5,
      "headingWeight": 700,
      "letterSpacingHeading": "0.02em"
    },
    "spacing": {
      "sectionGapPx": 15,
      "itemGapPx": 10,
      "paragraphGapPx": 4,
      "bulletGapPx": 3,
      "columnGapPx": 18,
      "containerPaddingPx": 0
    },
    "shape": {
      "borderRadiusPx": 4,
      "avatarRadius": "rounded",
      "avatarSizePx": 68,
      "dividerStyle": "solid",
      "dividerWidthPx": 1
    }
  },
  "declarative": {
    "layout": {
      "type": "single-column",
      "sidebarWidthPercent": 30,
      "sidebarFullHeight": false,
      "headerPlacement": "top",
      "sidebarSections": [],
      "mainSections": [
        "summary",
        "work",
        "projects",
        "skills",
        "education",
        "certifications",
        "awards",
        "languages",
        "publications"
      ],
      "unassignedSectionTarget": "main"
    },
    "header": {
      "variant": "left-right-split",
      "showAvatar": true,
      "avatarPosition": "right",
      "showHeadline": true,
      "showBirthDate": true,
      "showJobStatus": true,
      "showExpectedSalary": false,
      "showIcons": true,
      "contactLayout": "inline-wrap",
      "contactSeparator": "|",
      "backgroundStyle": "none",
      "bottomBorder": true,
      "paddingPx": { "top": 0, "right": 0, "bottom": 12, "left": 0 }
    },
    "sectionHeading": {
      "variant": "left-bar",
      "uppercase": false,
      "showIcon": false,
      "accentWidthPx": 3,
      "paddingBottomPx": 3,
      "marginBottomPx": 8
    },
    "sections": {
      "dateFormat": "YYYY.MM",
      "bulletStyle": "disc",
      "work": {
        "variant": "classic-two-line",
        "datePosition": "right",
        "showLocation": true,
        "showDepartment": true,
        "showTags": true,
        "tagStyle": "mono-chip",
        "boldPrimaryField": "company"
      },
      "projects": {
        "variant": "classic-two-line",
        "datePosition": "right",
        "showRole": true,
        "showUrl": true,
        "showTechStack": true,
        "tagStyle": "mono-chip"
      },
      "education": {
        "variant": "compact-inline",
        "datePosition": "right",
        "showGpa": true,
        "showCourses": true
      },
      "skills": {
        "variant": "grouped-list",
        "columns": 1,
        "showProficiency": false
      },
      "summary": {
        "variant": "left-quote",
        "showHighlights": true
      },
      "genericCustom": {
        "timelineVariant": "classic-two-line",
        "listVariant": "key-value-inline",
        "tagsVariant": "tag-pills"
      }
    }
  },
  "customCss": ".resume-section-heading { background: linear-gradient(90deg, var(--color-accent) 0%, transparent 100%); padding: 3px 8px; }"
}
```

### 5.2 范例 B：`custom-html` 自由排版模板（精简骨架示例）

```json
{
  "protocolVersion": "1.0",
  "id": "custom-html-swiss-grid",
  "mode": "custom-html",
  "meta": {
    "nameZh": "瑞士国际主义网格风（HTML自定义）",
    "nameEn": "Swiss Typographic Grid (Custom HTML)",
    "descriptionZh": "使用 Handlebars + CSS Grid 打造的瑞士平面设计风格简历模板。",
    "descriptionEn": "Swiss international typographic grid resume built with Handlebars and CSS Grid.",
    "author": "User Custom",
    "version": "1.0.0",
    "supportedLocales": ["zh-CN", "en-US"],
    "recommendedTags": ["role:design", "role:frontend", "style:creative"],
    "capabilities": {
      "supportsAvatar": false,
      "supportsTwoColumn": true,
      "atsFriendly": true,
      "supportsCustomSections": true
    }
  },
  "page": {
    "size": "A4",
    "orientation": "portrait",
    "marginMm": { "top": 14, "right": 14, "bottom": 14, "left": 14 },
    "backgroundColor": "#FFFFFF",
    "pagination": {
      "avoidBreakInsideItems": true,
      "keepHeadingWithNext": true,
      "showPageNumbers": false,
      "pageNumberPosition": "bottom-right",
      "pageNumberFormat": "{page} / {total}"
    }
  },
  "tokens": {
    "colors": {
      "primary": "#DC2626",
      "secondary": "#111111",
      "accent": "#FEF2F2",
      "textPrimary": "#111111",
      "textSecondary": "#333333",
      "textMuted": "#666666",
      "border": "#111111",
      "surface": "#FAFAFA",
      "sidebarBg": "#FFFFFF",
      "sidebarText": "#111111",
      "sidebarMuted": "#666666",
      "badgeBg": "#F3F4F6",
      "badgeText": "#111111"
    },
    "typography": {
      "fontFamilyHeading": "\"Helvetica Neue\", \"Inter\", \"PingFang SC\", sans-serif",
      "fontFamilyBody": "\"Helvetica Neue\", \"Inter\", \"PingFang SC\", sans-serif",
      "fontFamilyMono": "\"JetBrains Mono\", monospace",
      "nameSizePt": 24,
      "headlineSizePt": 11,
      "sectionTitleSizePt": 10,
      "itemTitleSizePt": 10,
      "bodySizePt": 9.2,
      "metaSizePt": 8.5,
      "lineHeight": 1.48,
      "headingWeight": 700,
      "letterSpacingHeading": "0.08em"
    },
    "spacing": {
      "sectionGapPx": 18,
      "itemGapPx": 10,
      "paragraphGapPx": 4,
      "bulletGapPx": 3,
      "columnGapPx": 20,
      "containerPaddingPx": 0
    },
    "shape": {
      "borderRadiusPx": 0,
      "avatarRadius": "square",
      "avatarSizePx": 64,
      "dividerStyle": "solid",
      "dividerWidthPx": 2
    }
  },
  "customHtml": {
    "engine": "handlebars",
    "fallbackToGenericCustomSections": true,
    "htmlTemplate": "<header class=\"swiss-header\"><div class=\"swiss-bar\"></div><h1>{{resume.basics.name}}</h1>{{#if resume.basics.headline}}<p class=\"swiss-role\">{{resume.basics.headline}}</p>{{/if}}<div class=\"swiss-meta\">{{#if resume.basics.email}}<span>{{resume.basics.email}}</span>{{/if}}{{#if resume.basics.phone}}<span>{{resume.basics.phone}}</span>{{/if}}{{#if resume.basics.location}}<span>{{resume.basics.location}}</span>{{/if}}</div></header>{{#each orderedSections}}<section class=\"swiss-row\"><div class=\"swiss-col-left\"><h2>{{title}}</h2></div><div class=\"swiss-col-right\">{{#if (eq key 'summary')}}<div class=\"swiss-text\">{{{md data.content}}}</div>{{/if}}{{#if (eq key 'work')}}{{#each (visibleItems data)}}<article class=\"swiss-item\"><div class=\"swiss-item-head\"><strong>{{company}}</strong><span>{{dateRange startDate endDate isCurrent 'YYYY.MM'}}</span></div><div class=\"swiss-sub\">{{position}}</div><ul>{{#each highlights}}<li>{{{md this}}}</li>{{/each}}</ul></article>{{/each}}{{/if}}{{#if (eq key 'education')}}{{#each (visibleItems data)}}<article class=\"swiss-item\"><div class=\"swiss-item-head\"><strong>{{institution}}</strong><span>{{dateRange startDate endDate isCurrent 'YYYY.MM'}}</span></div><div class=\"swiss-sub\">{{degree}} · {{major}}</div></article>{{/each}}{{/if}}</div></section>{{/each}}",
    "css": ".swiss-header{border-bottom:2px solid var(--color-border);padding-bottom:12px;margin-bottom:16px}.swiss-bar{width:40px;height:5px;background:var(--color-primary);margin-bottom:8px}.swiss-header h1{margin:0;font-size:var(--text-name);letter-spacing:-0.02em}.swiss-role{margin:4px 0 8px;font-size:var(--text-headline);color:var(--color-primary);font-weight:600}.swiss-meta{display:flex;gap:14px;flex-wrap:wrap;font-size:var(--text-meta);color:var(--color-text-muted)}.swiss-row{display:grid;grid-template-columns:22% 1fr;gap:16px;padding:10px 0;border-bottom:1px solid #E5E7EB}.swiss-col-left h2{margin:0;font-size:var(--text-section-title);text-transform:uppercase;letter-spacing:0.08em;color:var(--color-primary)}.swiss-item{margin-bottom:10px;break-inside:avoid}.swiss-item-head{display:flex;justify-content:space-between;font-size:var(--text-item-title)}.swiss-sub{font-size:var(--text-meta);color:var(--color-text-muted);margin-bottom:4px}.swiss-item ul{margin:0;padding-left:16px;font-size:var(--text-body);line-height:var(--line-height)}"
  }
}
```

---

## 6. 自定义模板开发校验清单与 AI 辅助编写提示词

### 6.1 提交前自检清单

1. 调用系统接口 `POST /api/v1/templates/validate` 或在「模板定制器」粘贴 JSON，确保返回 `{ valid: true }` 且 0 项错误。
2. 切换中/英文示例数据，检查长姓名、多达 6 项联系方式、空模块（如无证书/无奖项）时均无布局错位或孤立空标题。
3. 开启 2 页长内容测试：确认单段工作经历未被劈裂跨页，且每个区块标题紧跟首条内容。
4. 导出 PDF 实测：用鼠标划选 PDF 中的文字确认文字可选中（ATS 友好），背景色与分隔线完整保留。

### 6.2 给用户的一键 AI 生成模板 Prompt（系统前端可内置“一键复制”）

> ```text
> 请严格按照 Personal Resume 的 Template Protocol v1.0 规范（mode 使用 "declarative"），为我生成一份可直接导入的简历模板 JSON。
> - 目标求职岗位：【例如：高级产品经理 / AI 算法工程师】
> - 期望风格与配色：【例如：深靛蓝主色 + 极简双栏左侧边栏 + 时间轴经历样式】
> - 必须满足：
>   1. 严格符合 TemplateProtocol v1.0 全部必填字段（protocolVersion="1.0", id, mode, meta, page, tokens, declarative）。
>   2. 必须确保 capabilities.supportsCustomSections=true 且 unassignedSectionTarget="main"。
>   3. 不得在 customCss 中使用 @import 或外部 http URL。
>   4. 只输出合法纯 JSON 代码块，无需多余解释。
> ```
