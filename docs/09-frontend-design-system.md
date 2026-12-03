# 前端设计体系规范 v2.0（Apple-Inspired Clean Aesthetic）

- **版本**：`v2.0`
- **适用范围**：`@personal-resume/web` 前端工作台全部页面、通用基础组件、编辑工具栏、弹窗、浮层与 AI Copilot 交互界面
- **配套改造规格**：[docs/specs/apple-inspired-ui-redesign.md](./specs/apple-inspired-ui-redesign.md)
- **前置工程规范**：[docs/06-engineering-standards.md](./06-engineering-standards.md)、[agent-kb/domains/frontend-workspace.md](../agent-kb/domains/frontend-workspace.md)

> **核心定位**：本规范为 `personal-resume` 工作台建立一套**简洁、清爽、克制、具物理呼吸感**的 Apple 风格浅色设计体系。所有新增页面、组件改造与样式微调均必须严格遵循本规范的 Design Tokens、空间层级、材质系统与交互细则。

---

## 1. 设计哲学与隔离红线

### 1.1 四大设计原则（Apple HIG & Apple.com 启示）

1. **克制退让，内容至上（Deference）**
   - 工作台 UI 壳层必须退居幕后，让用户的**履历内容**与**A4 实时预览纸张**成为全屏唯一视觉主角。
   - 优先使用**留白、明度层级与微妙投影**区分信息区块，拒绝密密麻麻的粗边框、重色表头与多层堆叠工具栏。
2. **极致清晰与光学精度（Clarity）**
   - 依托系统原生中英混排字族（`SF Pro` + `PingFang SC`）、收紧的标题字距、等宽数字（`tabular-nums`）与高对比度文本阶梯，让信息在 1 秒内可扫视。
   - **单视口单一主操作原则**：每个页面或弹窗在同一视口内最多出现 **1 个** Apple Blue 实心主按钮（`.button.primary`），其余操作降级为柔色胶囊、描边次按钮或安静幽灵按钮。
3. **轻盈材质与层次深度（Depth & Vibrancy）**
   - 通过三层浅色表面构建自然景深：`#F5F5F7` 柔灰画布 → `#FFFFFF` 纯白卡片 → `rgba(255, 255, 255, 0.78)` 毛玻璃导航栏与悬浮面板（`backdrop-filter: blur(20px) saturate(180%)`）。
   - 使用发丝级半透明边框（`rgba(0, 0, 0, 0.075)`）配合大范围低透明度柔光投影，消除生硬切割感。
4. **物理感微交互与零干扰（Fluid Tactile Motion）**
   - 所有状态变化采用快起慢落的 Apple 减速曲线（`cubic-bezier(0.22, 1, 0.36, 1)`），按钮点击提供细腻的物理按压反馈（`transform: scale(0.98)`），浮层与弹窗具备轻盈淡入缩放过渡。
   - 严格尊重系统无障碍偏好 `@media (prefers-reduced-motion: reduce)`，在减少动态效果模式下关闭位移与弹性过渡。

### 1.2 架构隔离红线（不可违背）

| 红线项               | 强制约束                                                                                                                                                      |
| :------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **工作台 vs 纸张**   | 本规范**仅作用于工作台壳层**（`apps/web/src/styles/*`）。A4 预览纸张内部的字体、配色、排版由模板协议与 `@personal-resume/renderer` 独占控制，严禁渗透或覆写。 |
| **预览沙箱零脚本**   | `<iframe srcDoc>` 严禁出现 `allow-scripts`，保持 `sandbox="allow-same-origin"`（打印预览为 `allow-same-origin allow-modals`）。                               |
| **本地离线零外链**   | 严禁加载 Google Fonts、CDN 图标或外部 CSS/图片资源；界面字体完全依赖本机系统字栈，图标仅使用内置 `lucide-react`。                                             |
| **色彩模式范围**     | v2.0 聚焦打磨**极简浅色模式（Light Mode）**（`color-scheme: light`），保障 A4 白纸在柔灰托盘上呈现最佳视觉反差。                                              |
| **中英双语布局弹性** | 全部文案通过 `react-i18next`（`useTranslate`）或 `useLocalizedText` 输出，按钮、胶囊导航与表格列在 `zh-CN` / `en-US` 下均不得截断或溢出。                     |

---

## 2. Design Tokens 标准（CSS Custom Properties）

全部基础变量统一定义在 `apps/web/src/styles/foundation.css` 的 `:root` 中。所有业务样式表**严禁硬编码未登记的十六进制色值、投影或圆角**，必须引用语义变量。

### 2.1 色彩系统（Apple Light Palette + WCAG AA 对比度达标）

| 分组         | CSS 变量              | 标准值                      | 用途说明                                              | 对比度说明（WCAG AA）                |
| :----------- | :-------------------- | :-------------------------- | :---------------------------------------------------- | :----------------------------------- |
| **表面层级** | `--canvas`            | `#f5f5f7`                   | 页面背景画布、柔灰底色                                | 衬托纯白卡片与 A4 纸张               |
|              | `--surface`           | `#ffffff`                   | 主卡片、表单面板、表格、弹窗主体                      | 纯白前景表面                         |
|              | `--surface-subtle`    | `#f5f5f7`                   | 卡片内二级浅灰块、行悬停轻底色                        | 与 `--surface` 形成柔和分区          |
|              | `--surface-tint`      | `#e8e8ed`                   | 分段控制器滑槽、A4 预览托盘底色、骨架屏底色           | 提供清晰但克制的托盘层次             |
| **毛玻璃**   | `--glass-bg`          | `rgba(255, 255, 255, 0.78)` | 顶部一体化导航栏背景                                  | 配合 `--glass-blur` 实现透光磨砂     |
|              | `--glass-bg-strong`   | `rgba(255, 255, 255, 0.88)` | Popover 菜单、AI Copilot 浮层、预览悬浮胶囊           | 兼顾通透感与文字可读性               |
|              | `--glass-blur`        | `blur(20px) saturate(180%)` | 统一毛玻璃滤镜（含 `-webkit-backdrop-filter`）        | 标准 Apple Vibrancy 质感             |
|              | `--backdrop`          | `rgba(15, 23, 42, 0.24)`    | Modal 弹窗背景遮罩（配 `backdrop-filter: blur(8px)`） | 柔和虚化底层工作台，避免黑压压压迫感 |
| **文字阶梯** | `--ink`               | `#1d1d1f`                   | 主标题、正文、输入框文字、核心指标                    | 白底 `16.9:1` / 画布 `15.5:1`（AAA） |
|              | `--ink-secondary`     | `#424245`                   | 次级正文、卡片副标题、辅助说明                        | 白底 `10.1:1`（AAA）                 |
|              | `--muted`             | `#6e6e73`                   | 弱提示、时间戳、导航未激活项、图标默认色              | 白底 `5.07:1` / 画布 `4.65:1`（AA）  |
|              | `--placeholder`       | `#86868b`                   | 仅用于输入框 placeholder 与装饰性占位图标             | 弱干扰占位提示                       |
| **发丝边框** | `--line`              | `rgba(0, 0, 0, 0.075)`      | 卡片外描边、列表分隔线、折叠边界                      | 极细无锯齿感                         |
|              | `--line-strong`       | `rgba(0, 0, 0, 0.14)`       | 输入框默认描边、次级按钮边框、Hover 强调边界          | 明确可交互控件边界                   |
|              | `--line-glass`        | `rgba(0, 0, 0, 0.06)`       | 毛玻璃顶栏底边与悬浮面板内描边                        | 保持通透轻盈                         |
| **品牌主色** | `--accent`            | `#0071e3`                   | Apple Blue 主按钮填充、开关激活、关键选中指示         | 配纯白文字 `4.71:1`（AA）            |
|              | `--accent-hover`      | `#0077ed`                   | 主按钮悬停态（轻微提亮，符合 Apple.com 按钮质感）     | 清晰悬停反馈                         |
|              | `--accent-active`     | `#0066cc`                   | 主按钮按下态                                          | 稳重按压反馈                         |
|              | `--accent-soft`       | `rgba(0, 113, 227, 0.09)`   | 浅蓝胶囊按钮、选中行柔底、信息提示底色                | 极克制不刺眼                         |
|              | `--accent-soft-hover` | `rgba(0, 113, 227, 0.14)`   | 浅蓝胶囊悬停态、文本选区底色                          | 细腻渐变交互                         |
|              | `--accent-text`       | `#0066cc`                   | 浅底上的链接/强调文字、图标高亮色                     | 白底 `5.57:1`（AA）                  |
|              | `--focus`             | `#0071e3`                   | 键盘聚焦轮廓与输入框激活边框                          | 醒目且与主色一致                     |
|              | `--focus-ring`        | `rgba(0, 113, 227, 0.24)`   | 输入框聚焦柔光外环（`0 0 0 3.5px var(--focus-ring)`） | Apple macOS 原生聚焦光晕             |
| **语义状态** | `--success`           | `#1b7f4b`                   | 已保存状态、新增 Diff、成功反馈文字                   | 白底 `5.03:1`（AA）                  |
|              | `--success-soft`      | `rgba(40, 205, 65, 0.12)`   | 成功胶囊与 Diff 新增块背景                            | 柔和通透                             |
|              | `--warning`           | `#a05a00`                   | 未保存提示、基础留档更新提示、警告文字                | 白底 `5.32:1`（AA）                  |
|              | `--warning-soft`      | `rgba(255, 149, 0, 0.13)`   | 警告胶囊与温和提醒背景                                | 柔和通透                             |
|              | `--danger`            | `#d70015`                   | 删除按钮、错误提示文字、Diff 删除强调                 | 白底 `5.62:1`（AA）                  |
|              | `--danger-hover`      | `#b80012`                   | 危险按钮悬停态                                        | 明确高危操作区分                     |
|              | `--danger-soft`       | `rgba(255, 59, 48, 0.09)`   | 错误横幅、删除项悬停底色、Diff 删除块背景             | 柔和不刺眼                           |

### 2.2 圆角、阴影、尺寸与动效 Token

```css
:root {
  /* Continuous Geometry */
  --radius-xs: 8px;
  --control-radius: 10px;
  --radius: 16px;
  --radius-lg: 20px;
  --radius-pill: 9999px;

  /* Control & Chrome Heights */
  --control-sm: 32px;
  --control-md: 36px;
  --control-lg: 42px;
  --bar-height: 52px;

  /* Diffused Apple Elevation */
  --shadow-xs: 0 1px 2px rgba(0, 0, 0, 0.06), 0 0.5px 1px rgba(0, 0, 0, 0.04);
  --shadow: 0 1px 2px rgba(0, 0, 0, 0.03), 0 4px 16px rgba(0, 0, 0, 0.035);
  --shadow-hover: 0 4px 12px rgba(0, 0, 0, 0.05), 0 12px 32px rgba(0, 0, 0, 0.07);
  --overlay-shadow: 0 12px 36px rgba(0, 0, 0, 0.12), 0 2px 8px rgba(0, 0, 0, 0.05);
  --paper-shadow: 0 8px 30px rgba(0, 0, 0, 0.09), 0 1px 3px rgba(0, 0, 0, 0.05);

  /* Fluid Motion Physics */
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-spring: cubic-bezier(0.34, 1.3, 0.64, 1);
  --duration-fast: 140ms;
  --duration-base: 220ms;
  --duration-slow: 320ms;
  --transition: 180ms cubic-bezier(0.22, 1, 0.36, 1);
}
```

---

## 3. 字体排版规范（Typography）

### 3.1 零外链本地字栈

- **界面正文字栈（`--font-sans`）**：
  ```css
  -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Hiragino Sans GB',
    'Segoe UI', 'Microsoft YaHei', sans-serif
  ```
- **展示标题字栈（`--font-display`）**：
  ```css
  -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'PingFang SC', 'Hiragino Sans GB',
    'Segoe UI', 'Microsoft YaHei', sans-serif
  ```
- **代码与等宽字栈（`--font-mono`）**：
  ```css
  'SF Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace
  ```
- 全局开启 `-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility;`，数值统计、日期、版本号、缩放百分比一律加 `font-variant-numeric: tabular-nums`。

### 3.2 排版阶梯（Type Scale）

| 角色           | 字号                                         | 字重  |  行高  | 字距       | 使用场景                                           |
| :------------- | :------------------------------------------- | :---: | :----: | :--------- | :------------------------------------------------- |
| **Page H1**    | `clamp(1.5rem, 2.2vw, 1.875rem)` (`24–30px`) | `650` | `1.18` | `-0.028em` | 页面主标题（基础信息、模板广场、我的简历、工作台） |
| **Section H2** | `1.125rem` (`18px`)                          | `620` | `1.28` | `-0.02em`  | 卡片标题、弹窗标题、左侧区块标题                   |
| **Card H3**    | `0.9375rem` (`15px`)                         | `600` | `1.35` | `-0.012em` | 表单分组、模板卡标题、Diff 路径标题                |
| **Body**       | `0.9375rem` (`15px`)                         | `400` | `1.55` | `-0.008em` | 说明文字、输入框文本、Copilot 对话正文             |
| **Control**    | `0.875rem` (`14px`)                          | `520` | `1.35` | `-0.006em` | 按钮、导航项、表单标签、表格正文、菜单项           |
| **Caption**    | `0.8125rem` (`13px`)                         | `450` | `1.4`  | `0`        | 辅助说明、日期时间、徽章胶囊、表头                 |
| **Micro Meta** | `0.75rem` (`12px`)                           | `520` | `1.3`  | `0.01em`   | 版本号徽章、字段计数、隐私提示                     |

---

## 4. 全局空间架构与顶部毛玻璃导航

### 4.1 顶部一体化导航壳层（Top Glass Chrome）

为彻底释放 `StudioPage`、`TemplateEditorPage` 等分屏编辑场景的横向空间，v2.0 **移除常驻左侧边栏**，采用 Apple 官网与 iCloud Web 风格的顶部一体化毛玻璃导航：

```text
+-----------------------------------------------------------------------------------+
| [●] Résumé Studio  (/ 子页面包屑)     [ 基础信息 | 模板广场 | 我的简历 ]     [EN] [👤 账户 ▾] |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|                        Full-Width Adaptive Content Canvas                         |
|                                   (#F5F5F7)                                       |
+-----------------------------------------------------------------------------------+
```

- **结构规范**：
  - 顶栏高度固定 `52px`（`--bar-height`），`position: sticky; top: 0; z-index: 30`，背景使用 `--glass-bg` + `backdrop-filter: var(--glass-blur)`，底边使用 `1px solid var(--line-glass)`。
  - **左区**：品牌图标（圆润微光角标 + `Résumé Studio`）。当处于二级子页（`/templates/:id/edit`、`/resumes/:id/studio`、`/resumes/:id/versions`）时，在品牌右侧用极淡 `/` 或 `ChevronRight` 展示紧凑面包屑返回父级列表。
  - **中区**：`<nav className="primary-nav" aria-label={t('Main navigation')}>` 居中放置，采用浅灰圆角胶囊槽（`--surface-tint`，`border-radius: var(--radius-pill)`，`padding: 3px`）；当前激活路由以纯白胶囊 + `--shadow-xs` + `--ink` 深字突出，hover 态平滑过渡。
  - **右区**：语言切换幽灵胶囊按钮 + 本地用户切换胶囊（圆形柔蓝首字母头像 + 用户名 + 向下箭头）。原侧栏底部的「Stored on this device」本地隐私提示优雅移入用户菜单 Popover 底部页脚。
- **移动端响应式（`<= 760px`）**：
  - 顶栏保持 2 行极简布局：首行显示品牌与右侧语言/账户工具，次行以等宽三段胶囊导航条居中展示，确保 `390px` 移动端视口**零横向溢出**（`document.documentElement.scrollWidth === 390`）。

### 4.2 页面容器宽度分级

| 页面类型          | 适用页面                                                  | 最大内容宽 (`max-width`)    | 布局逻辑                                    |
| :---------------- | :-------------------------------------------------------- | :-------------------------- | :------------------------------------------ |
| **欢迎/聚焦单卡** | `/onboarding`                                             | `54rem`（无用户时 `26rem`） | 垂直居中留白，突出品牌初印象                |
| **表单与列表型**  | `/profile`、`/resumes`                                    | `76rem`                     | 宽裕两侧呼吸留白，聚焦信息阅读与高效录入    |
| **画廊网格型**    | `/templates`                                              | `84rem`                     | 自适应 3~4 列画廊网格，突出微缩纸张视觉对比 |
| **双栏工作台型**  | `/resumes/:id/studio`、`/templates/:id/edit`、`/versions` | `96rem`                     | 全宽释放，最大化 A4 预览与编辑双栏舒适视野  |

---

## 5. 核心组件设计规范（Component Primitives）

### 5.1 按钮体系（Buttons）

| 变体           | 类名                    | 圆角               | 视觉定义                                                                      | 适用场景                                         |
| :------------- | :---------------------- | :----------------- | :---------------------------------------------------------------------------- | :----------------------------------------------- |
| **主操作**     | `.button.primary`       | `--radius-pill`    | `--accent` 填充 + 纯白字，Hover 提亮至 `--accent-hover`，Active `scale(0.98)` | 页面/弹窗唯一主 CTA（保存、导出 PDF、新建）      |
| **浅蓝强调**   | `.button.button-tinted` | `--radius-pill`    | `--accent-soft` 底 + `--accent-text` 字，无边框                               | 次核心强调动作（发布版本、使用模板、AI Copilot） |
| **标准次按钮** | `.button`               | `--control-radius` | `--surface` 纯白底 + `1px solid var(--line-strong)` + 极轻投影                | 常规操作（管理资料、导入、取消）                 |
| **幽灵按钮**   | `.button.button-quiet`  | `--control-radius` | 透明底无边框，Hover 显 `--surface-subtle` 或 `--accent-soft`                  | 工具栏轻操作、行内编辑、返回、清除筛选           |
| **高危操作**   | `.button.button-danger` | `--radius-pill`    | `--danger` 填充 + 纯白字，仅用于二次确认弹窗的最终确认按钮                    | 永久删除、全量覆盖                               |
| **图标按钮**   | `.icon-button`          | `--radius-pill`    | 正圆/圆角 `32px × 32px`，透明底，Hover 柔灰圆形高亮                           | 更多菜单、关闭弹窗、缩放、显隐切换               |

- 所有非禁用按钮在 `:active` 时施加 `transform: scale(0.98)`，配合 `transition: transform 120ms var(--ease-out), background-color var(--transition), border-color var(--transition), color var(--transition), box-shadow var(--transition)`。

### 5.2 输入框与表单控件（Forms）

- **Text / Select / Textarea / Search**：
  - 圆角 `--control-radius`（`10px`），搜索框 `.search-field` 采用胶囊圆角（`--radius-pill`）。
  - 默认纯白底 + `1px solid var(--line-strong)`，Hover 边框微加深，Focus 边框切至 `--focus` 并展现 `0 0 0 3.5px var(--focus-ring)` 柔光环。
  - 标签（`label`）字号 `0.8125rem` (`13px`)、字重 `560`、文字色 `--ink-secondary`，与输入控件间距 `0.38rem`，视觉清爽不喧宾夺主。
- **可折叠区（`<details>` / `.entry-editor` / `.config-group`）**：
  - 摘要行 Hover 柔灰高亮，右侧 `ChevronDown` 图标带 `transition: transform var(--duration-base) var(--ease-out)`，展开时平滑旋转 `180deg`。
- **拖拽行（`Sortable`）**：
  - 拖拽态（`[data-dragging]`）呈现轻微放大或抬升投影 `--shadow-hover` + 柔蓝边框，释放平滑回位。

### 5.3 卡片、分段控制器与标签胶囊

- **主面板（`.panel`）**：`background: var(--surface)`、`border: 1px solid var(--line)`、`border-radius: var(--radius)`（`16px`）、`box-shadow: var(--shadow)`。
- **画廊卡片（`.template-card`）**：
  - 卡片顶部微缩纸张画布采用柔和托盘底色（`--canvas`），内部纸张独立投影。
  - Hover 时整卡轻抬 `transform: translateY(-2px)` + `--shadow-hover`；右上角「预览」胶囊按钮改为毛玻璃材质（`--glass-bg-strong` + `backdrop-filter: blur(12px)`），桌面端默认低透明度静默，Hover/Focus 时清晰浮现。
- **分段控制器（`.segmented`）**：
  - 浅灰槽 `--surface-tint`，`border-radius: var(--radius-pill)`，`padding: 3px`。
  - 激活按钮（`[aria-pressed='true']`）为纯白胶囊 + `--shadow-xs` + `--ink` 字重 `600`。
- **状态胶囊（`.pill`）**：
  - 胶囊圆角 `--radius-pill`，精炼内边距 `0.18rem 0.6rem`，字号 `0.78rem`；按 `neutral` / `accent` / `warning` / `success` 严格配对对应的 `*-soft` 底色与高对比度文字色。

### 5.4 弹窗（`<dialog>`）与 Popover 浮层

- **Modal `<dialog>`**：
  - 圆角 `--radius-lg`（`20px`），阴影 `--overlay-shadow`，极淡描边 `1px solid var(--line)`。
  - `::backdrop` 使用 `background: var(--backdrop); backdrop-filter: blur(8px);`。
  - 打开动效 `@keyframes dialog-in`：`opacity: 0; transform: translateY(8px) scale(0.97)` → `opacity: 1; transform: none`（`220ms var(--ease-out)`）。
  - 底部 `.dialog-actions` 保持柔和浅灰底（`--canvas`）与发丝顶线，按钮右对齐且主按钮在最右。
- **Popover 下拉菜单**：
  - 采用 `--glass-bg-strong` + `backdrop-filter: var(--glass-blur)`、`border-radius: 14px`、`--overlay-shadow`，配合 `@keyframes popover-in`（`160ms var(--ease-out)`）轻盈展开。
  - 菜单项（`.menu-item`）圆角 `8px`，Hover 呈现柔灰或浅蓝高亮，危险项 Hover 呈现 `--danger-soft`。

### 5.5 A4 实时预览画布（`ResumePreview`）

- 外框 `.preview` 为纯白圆角容器（`16px`），顶部 `.preview-tools` 高度 `48px`，呈现轻盈单行工具条（纸张尺寸胶囊在左、缩放胶囊与数据源切换在右）。
- `.preview-viewport` 使用柔灰画廊托盘底色（`#ebebf0`），内部 `.preview-paper` 施加精致画廊级投影 `--paper-shadow` 与极细 `1px solid rgba(0, 0, 0, 0.06)` 边线，使白纸自然“悬浮”于工作台之上。
- 严禁给 `iframe` 内部注入任何工作台样式。

### 5.6 AI 协作体验组件（JD / 提案审批 / Copilot）

1. **目标岗位 JD 卡片（`TargetJdEditor`）**：
   - 使用统一 `.panel.jd-panel` 卡片体系，默认收起为单行清爽胶囊摘要（图标 + “目标岗位 JD” + 已绑定公司/岗位胶囊或“未绑定”提示 + 展开箭头）；展开后以双列网格排布「公司 / 岗位」与下方「岗位描述」多行输入框，操作按钮遵循主次分层。
2. **待审提案审批卡片（`AiProposalsDrawer` & `ProposalCard`）**：
   - 统一 `.proposal-card` 视觉容器：上方展示 AI 提案理由（柔和引用风格），下方每个变更字段使用 `.proposal-diff-entry` 卡片展示等宽路径头 + 变更类型胶囊（新增/修改/删除）+ 左右双栏对比（`.diff-before` 极淡红灰底、`.diff-after` 极淡绿蓝底），底部右对齐「拒绝」次按钮与「采纳」Apple Blue 主胶囊按钮。
3. **AI Copilot 悬浮侧栏（`CopilotSidebar`）**：
   - 采用 Apple 悬浮毛玻璃卡片形态（`border-radius: var(--radius-lg)`、`--glass-bg-strong` + `--glass-blur`、`--overlay-shadow`），呼出时从右侧平滑滑入（`@keyframes drawer-in`）。
   - 顶部展示 `Sparkles` 图标 + `AI Copilot` 标题 + 隐私模式状态胶囊（本地离线 Ollama 呈绿色 `success` 胶囊 / 云端 PII 脱敏呈蓝色 `accent` 胶囊 / 未配置呈中性胶囊）。
   - 快捷动作区展示精致胶囊按钮；空对话态展示简洁引导文案（说明隐私脱敏与 Dry-run 提案审批机制）。
   - 对话流中用户消息采用 Apple Blue 实心圆角气泡（右对齐、白字），助手消息采用柔灰圆角气泡（左对齐、深字），底部输入框采用圆角融合输入区。

---

## 6. 信息层级与减噪法则（Declutter Rules）

1. **顶部工具栏不超过 2 层**：任何工作台页面在主内容区（表格/表单/分屏画布）上方，**最多允许 2 层横向条**（主标题操作行 + 紧凑上下文/切换行）。禁止在主内容上方串联 4~5 条相互割裂的横条。
2. **状态信息就近内联**：版本修订号、保存状态（`已保存` / `有未保存修改`）优先以内联轻状态形式紧贴页面主标题或上下文栏左侧，无需独占一条高大横幅。
3. **非高频配置收进 Popover 或次级 Tab**：打印兜底、导出 JSON、归档恢复、标签管理等非核心高频入口统一收拢于「更多操作」或专用设置弹窗中。
4. **呼吸感留白节奏**：页面主标题下方留白 `1.5rem`，大区块间距 `1.25rem`，卡片内部常规 padding `1.25rem ~ 1.5rem`，表单字段行间距 `1rem`。

---

## 7. 动效与无障碍门禁

| 类别             | 规范要求                                                                                                                                       |
| :--------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| **入场微动效**   | 弹窗 `dialog-in`（`220ms`）、下拉 `popover-in`（`160ms`）、Copilot `drawer-in`（`240ms`），统一使用 `--ease-out`。                             |
| **减弱动态**     | `@media (prefers-reduced-motion: reduce)` 下所有 animation/transition 降为 `0.01ms`，禁止位移闪烁。                                            |
| **键盘焦点**     | 所有交互控件支持 `:focus-visible`（`2px solid var(--focus)` + `2px` offset），保留 `.skip-link` 跳至主内容。                                   |
| **四态完备**     | 所有异步请求视图完备呈现 **Loading（柔光骨架屏）**、**Empty（留白引导空态）**、**Error（柔红错误条 + 重试）** 与 **Success（即时保存反馈）**。 |
| **高危二次确认** | 删除简历、删除模板、删除版本、重置预置、全量覆盖草稿、未保存离开，一律经过 `ConfirmDialog` 拦截。                                              |

---

## 8. 严禁踩坑反模式清单（Anti-Patterns）

- **禁止**使用未在 `apps/web/src/styles/*` 定义的孤立类名（如历史遗留的 `.card`、`.field-stack`、`.diff-entry`、`.diff-grid`）。
- **禁止**在同一视口并排放置 2 个及以上 `.button.primary` 实心主按钮。
- **禁止**为追求视觉炫技引入重型第三方 UI 组件库或动画库（继续坚持原生 CSS + Tailwind Utilities + `lucide-react` 轻量栈，保障首屏体量与零构建膨胀）。
- **禁止**删除或改动 E2E 依赖的无障碍语义角色与关键选择器（如 `aria-label="Main navigation"`、`.user-menu summary`、`role="status"`、`.diff-before`/`.diff-after`）。
- **禁止**在任何样式表或组件中引入外网字体、外链图片或突破 `<iframe sandbox>` 限制。
