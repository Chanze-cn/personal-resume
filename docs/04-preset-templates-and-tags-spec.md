# 04. 预置岗位标签体系与 6 套精选预置模板设计蓝图

> **文档定位**：本文件规定 `seeds/tags.json` 与 `seeds/templates/*.json` 的完整设计规格。所有内容属于**系统只读初始化数据（提交至 Git 仓库，启动时一次性幂等写入 `system.db`，禁止用户直接编辑）**。
> 开发 Agent 必须严格按照本蓝图的配色、排版比例、标签多对多映射与协议参数实现这 6 套模板，确保视觉精美、风格鲜明、开箱即用。

---

## 1. 三维岗位标签体系（`seeds/tags.json`）

为了支持“一份模板同时打上多个标签，方便类似风格岗位多维度筛选”，标签分为 3 个维度（`category`）：

### 1.1 岗位方向标签（`category: "role"`）

| Tag ID            | 中文名 (`nameZh`)  | 英文名 (`nameEn`)    | 建议色值 (`color`) |
| :---------------- | :----------------- | :------------------- | :----------------- |
| `role:backend`    | 后端 / 架构研发    | Backend & Systems    | `#2563EB`          |
| `role:frontend`   | 前端 / 客户端研发  | Frontend & Mobile    | `#0EA5E9`          |
| `role:fullstack`  | 全栈工程师         | Full-Stack           | `#4F46E5`          |
| `role:ai-data`    | 算法 / AI / 数据   | AI, ML & Data        | `#7C3AED`          |
| `role:product`    | 产品 / 项目经理    | Product & PM         | `#0D9488`          |
| `role:operations` | 运营 / 市场增长    | Operations & Growth  | `#EA580C`          |
| `role:design`     | UI/UX / 视觉设计   | Design & Creative    | `#DB2777`          |
| `role:finance`    | 金融 / 咨询 / 法务 | Finance & Consulting | `#334155`          |
| `role:management` | 技术管理 / 高管    | Leadership & Exec    | `#1E293B`          |
| `role:academic`   | 科研 / 学术申请    | Research & Academic  | `#15803D`          |

### 1.2 风格调性标签（`category: "style"`）

| Tag ID               | 中文名 (`nameZh`) | 英文名 (`nameEn`)    | 建议色值 (`color`) |
| :------------------- | :---------------- | :------------------- | :----------------- |
| `style:minimal`      | 极简清朗          | Minimalist           | `#475569`          |
| `style:ats-friendly` | ATS 机筛友好      | ATS-Friendly         | `#059669`          |
| `style:two-column`   | 现代双栏          | Two-Column           | `#2563EB`          |
| `style:business`     | 商务沉稳          | Executive & Formal   | `#1E3A8A`          |
| `style:creative`     | 创意杂志风        | Editorial & Creative | `#BE185D`          |

### 1.3 求职阶段标签（`category: "stage"`）

| Tag ID              | 中文名 (`nameZh`)  | 英文名 (`nameEn`) | 建议色值 (`color`) |
| :------------------ | :----------------- | :---------------- | :----------------- |
| `stage:campus`      | 校招 / 应届 / 实习 | Campus & Intern   | `#16A34A`          |
| `stage:experienced` | 社招资深专家       | Experienced       | `#0284C7`          |
| `stage:overseas`    | 海外 / 外企投递    | Global & Overseas | `#6366F1`          |

> **筛选交互规则**：前端模板广场支持多选标签，并提供「满足任意选中标签（OR，默认）」与「同时满足全部选中标签（AND）」切换，确保岗位交叉筛选精准直观。

---

## 2. 六套精选预置模板视觉与协议蓝图

### 模板 1：`tech-modern-clean` — 极客清朗单栏（研发主力款）

- **文件路径**：`seeds/templates/tech-modern-clean.json`
- **模式**：`declarative`
- **多标签打标**：`role:backend`, `role:fullstack`, `role:ai-data`, `style:minimal`, `style:ats-friendly`, `stage:experienced`
- **视觉定位**：借鉴国内一线大厂高分程序员简历与 Open-Resume 的信息密度优势——干净利落、克制的科技靛蓝点缀、技术栈等宽芯片高亮、零视觉噪音，1 页可高密度容纳 3~4 段核心经历。
- **核心协议参数**：
  - `layout.type`: `"single-column"`，`page.marginMm`: `{ top: 11, right: 14, bottom: 11, left: 14 }`
  - `tokens.colors`: `primary: "#1D4ED8"`, `secondary: "#3B82F6"`, `accent: "#EFF6FF"`, `textPrimary: "#0F172A"`, `border: "#E2E8F0"`, `badgeBg: "#F1F5F9"`, `badgeText: "#1E40AF"`
  - `header`: `variant: "left-right-split"`, `showAvatar: true`, `avatarPosition: "right"`, `bottomBorder: true`, `contactSeparator: "|"`
  - `sectionHeading`: `variant: "left-bar"`, `accentWidthPx: 3`
  - `sections`: `work.variant: "classic-two-line"`, `projects.tagStyle: "mono-chip"`, `skills.variant: "grouped-list"`, `education.variant: "compact-inline"`, `dateFormat: "YYYY.MM"`

---

### 模板 2：`tech-sidebar-pro` — 专业深色侧栏双栏（现代工程款）

- **文件路径**：`seeds/templates/tech-sidebar-pro.json`
- **模式**：`declarative`
- **多标签打标**：`role:frontend`, `role:fullstack`, `role:ai-data`, `role:product`, `style:two-column`, `stage:experienced`
- **视觉定位**：经典深岩灰左侧信息栏（`30%` 宽，撑满整页高度）+ 右侧纯净白底主叙事区（`70%` 宽）。左侧集中呈现头像、联系方式、技能熟练度进度条、语言与证书；右侧通过精致时间轴呈现工作与项目经历，视觉层次分明、现代感十足。
- **核心协议参数**：
  - `layout.type`: `"two-column-left"`, `sidebarWidthPercent: 30`, `sidebarFullHeight: true`, `headerPlacement: "sidebar"`, `sidebarSections: ["skills", "languages", "certifications", "awards"]`, `mainSections: ["summary", "work", "projects", "education", "publications"]`
  - `page.marginMm`: `{ top: 0, right: 0, bottom: 0, left: 0 }`（由双栏内部 padding 控制呼吸感，实现侧边栏无缝全出血）
  - `tokens.colors`: `primary: "#0F766E"`, `secondary: "#14B8A6"`, `sidebarBg: "#1E293B"`, `sidebarText: "#F8FAFC"`, `sidebarMuted: "#94A3B8"`, `textPrimary: "#0F172A"`, `badgeBg: "#CCFBF1"`, `badgeText: "#115E59"`
  - `header`: `variant: "sidebar-profile"`, `showAvatar: true`, `avatarRadius: "circle"`, `contactLayout: "stacked"`
  - `sectionHeading`: `variant: "underline-accent"`
  - `sections`: `work.variant: "timeline"`, `projects.variant: "classic-two-line"`, `skills.variant: "progress-bars"`

---

### 模板 3：`product-executive` — 商务蓝调通栏横幅（产品 / 管理 / 运营款）

- **文件路径**：`seeds/templates/product-executive.json`
- **模式**：`declarative`
- **多标签打标**：`role:product`, `role:operations`, `role:management`, `style:business`, `style:two-column`, `stage:experienced`
- **视觉定位**：顶部深海军蓝实底通栏名片横幅（高管/资深产品气场），展示大号反白姓名、职业定位与证件照；下方左侧 68% 主栏突出个人核心优势卡片与商业量化业绩，右侧 32% 辅助栏归置核心能力标签、教育背景与荣誉资质。
- **核心协议参数**：
  - `layout.type`: `"top-banner-two-column"`, `sidebarWidthPercent: 32`, `headerPlacement: "top"`, `mainSections: ["summary", "work", "projects"]`, `sidebarSections: ["skills", "education", "certifications", "awards", "languages"]`
  - `page.marginMm`: `{ top: 0, right: 0, bottom: 10, left: 0 }`
  - `tokens.colors`: `primary: "#1E3A5F"`, `secondary: "#2B6CB0"`, `accent: "#EBF4FF"`, `surface: "#F8FAFC"`, `textPrimary: "#1A202C"`, `badgeBg: "#EBF4FF"`, `badgeText: "#1E3A5F"`
  - `header`: `variant: "banner-solid"`, `backgroundStyle: "primary-solid"`, `showAvatar: true`, `avatarPosition: "right"`, `avatarRadius: "rounded"`
  - `sectionHeading`: `variant: "pill-badge"`
  - `sections`: `summary.variant: "left-quote"`, `work.variant: "classic-two-line"`, `skills.variant: "tag-pills"`, `bulletStyle: "arrow"`

---

### 模板 4：`creative-editorial` — 现代杂志左标排版（设计 / 创意 / 市场款）

- **文件路径**：`seeds/templates/creative-editorial.json`
- **模式**：`declarative`
- **多标签打标**：`role:design`, `role:frontend`, `role:operations`, `style:creative`, `style:minimal`
- **视觉定位**：汲取瑞士平面排版与独立设计作品集美学——极简留白、暖灰与高级赤陶红/玫瑰红点缀；采用独特的 **`editorial-split` 左窄标右宽文网格**（左列 `22%` 放置精致的区块标题，右列 `78%` 排布完整叙事内容），极具高级审美辨识度。
- **核心协议参数**：
  - `layout.type`: `"editorial-split"`, `sidebarWidthPercent: 22`, `headerPlacement: "top"`
  - `page.marginMm`: `{ top: 14, right: 15, bottom: 14, left: 15 }`, `backgroundColor: "#FFFDFB"`
  - `tokens.colors`: `primary: "#BE123C"`, `secondary: "#FB7185"`, `accent: "#FFF1F2"`, `textPrimary: "#18181B"`, `textSecondary: "#3F3F46"`, `textMuted: "#71717A"`, `border: "#E4E4E7"`, `badgeBg: "#FFF1F2"`, `badgeText: "#9F1239"`
  - `header`: `variant: "left-right-split"`, `showAvatar: true`, `avatarRadius: "circle"`, `bottomBorder: true`
  - `sectionHeading`: `variant: "clean"`, `uppercase: true`, `letterSpacingHeading: "0.08em"`
  - `sections`: `work.variant: "classic-two-line"`, `projects.variant: "card"`, `skills.variant: "tag-pills"`, `bulletStyle: "dash"`

---

### 模板 5：`finance-classic-ats` — 华尔街经典黑白衬线（金融 / 咨询 / 海外投递款）

- **文件路径**：`seeds/templates/finance-classic-ats.json`
- **模式**：`declarative`
- **多标签打标**：`role:finance`, `role:management`, `role:product`, `role:backend`, `style:ats-friendly`, `style:business`, `stage:overseas`
- **视觉定位**：对标国际投行（WSO / Harvard Resume）与外企 ATS 黄金标准——纯黑白克制配色、优雅衬线体（Georgia / 思源宋体混排）、零头像干扰、居中大名头 + 大写宽字距通栏分隔线，在任何海外招聘系统（Workday / Greenhouse / Lever）中解析准确率 100%。
- **核心协议参数**：
  - `layout.type`: `"single-column"`, `page.marginMm`: `{ top: 12, right: 14, bottom: 12, left: 14 }`
  - `tokens.colors`: `primary: "#111111"`, `secondary: "#333333"`, `accent: "#F5F5F5"`, `textPrimary: "#111111"`, `textSecondary: "#222222"`, `textMuted: "#555555"`, `border: "#111111"`, `badgeBg: "#F3F4F6"`, `badgeText: "#111111"`
  - `tokens.typography`: `fontFamilyHeading: "\"Georgia\", \"Songti SC\", \"Noto Serif SC\", serif"`, `fontFamilyBody: "\"Georgia\", \"PingFang SC\", \"Noto Serif SC\", serif"`
  - `header`: `variant: "centered"`, `showAvatar: false`, `showBirthDate: false`, `showExpectedSalary: false`, `showIcons: false`, `contactSeparator: "•"`
  - `sectionHeading`: `variant: "uppercase-divider"`, `uppercase: true`, `letterSpacingHeading: "0.06em"`
  - `sections`: `dateFormat: "MMM YYYY"`（英文）/`"YYYY.MM"`（中文）, `work.variant: "classic-two-line"`, `work.showTags: false`, `education.variant: "classic-two-line"`, `skills.variant: "grouped-list"`

---

### 模板 6：`academic-campus-fresh` — 清雅校园与科研单栏（应届 / 实习 / 学术款）

- **文件路径**：`seeds/templates/academic-campus-fresh.json`
- **模式**：`declarative`
- **多标签打标**：`role:academic`, `role:ai-data`, `role:backend`, `role:product`, `style:minimal`, `style:ats-friendly`, `stage:campus`
- **视觉定位**：专为应届毕业生、实习生及硕博科研申请打造——清新森林绿/学院蓝主调，默认优先突出**教育背景（含 GPA 与主修课程）**、**论文与专利**、**竞赛获奖**与**科研/实习项目经历**，布局清爽稳重，避免花哨装饰。
- **核心协议参数**：
  - `layout.type`: `"single-column"`, `page.marginMm`: `{ top: 12, right: 14, bottom: 12, left: 14 }`
  - `tokens.colors`: `primary: "#166534"`, `secondary: "#15803D"`, `accent: "#F0FDF4"`, `textPrimary: "#111827"`, `textSecondary: "#374151"`, `textMuted: "#6B7280"`, `border: "#BBF7D0"`, `badgeBg: "#F0FDF4"`, `badgeText: "#166534"`
  - `header`: `variant: "left-right-split"`, `showAvatar: true`, `avatarRadius: "rounded"`, `bottomBorder: true`
  - `sectionHeading`: `variant: "underline-accent"`
  - `sections`: `education.variant: "classic-two-line"`, `education.showGpa: true`, `education.showCourses: true`, `projects.variant: "classic-two-line"`, `work.variant: "classic-two-line"`, `skills.variant: "grouped-list"`
  - 提示：在 `seeds/demo-profile.*.json` 与前端新建校招模板时，推荐用户把 `education` 置于 `sectionOrder` 首位。

---

## 3. 种子目录维护与初始化约束

1. **校验强制性**：开发 Agent 依据 [seeds/manifest.json](../seeds/manifest.json) 与 [seeds/README.md](../seeds/README.md) 生成 `seeds/templates/*.json` 后，必须使用 [template-protocol.v1.schema.json](../schemas/template-protocol.v1.schema.json) 与 [@personal-resume/protocol](../packages/protocol/README.md) 全部校验通过。
2. **禁止运行时修改**：运行期代码只能读取 `seeds/` 同步进 `data/system/system.db` 的数据；任何用户对这 6 套模板的编辑、改名、改标签、改样式操作，必须经由 Copy-on-Write 存入该用户的 `data/users/<user_id>/user.db`。
3. **内置示范数据**：`seeds/demo-profile.zh.json` 与 `seeds/demo-profile.en.json` 应符合 [02-resume-data-protocol.md](./02-resume-data-protocol.md) 与 [resume-data.v1.schema.json](../schemas/resume-data.v1.schema.json)，填充完整、真实的职场履历（涵盖全部内置模块及 1 个自定义模块），供模板广场缩略图渲染、模板编辑器实时预览及新用户一键体验使用。
