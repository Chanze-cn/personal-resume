# 02. 简历数据协议标准说明书（Resume Data Protocol v1.0）

> **协议定位**：本文档定义 `personal-resume` 中「基础信息留档（Master Profile）」「简历工作副本（Resume Draft）」及「不可变版本快照（Version Snapshot）」所共同遵循的标准数据结构（`schemaVersion: "1.0"`）。
> 机器可执行校验文件见 [schemas/resume-data.v1.schema.json](../schemas/resume-data.v1.schema.json)。

---

## 1. 设计理念

1. **借鉴并超集化 JSON Resume**：保留国际通用的清晰语义（`basics`、`work`、`education`、`projects`、`skills` 等），同时原生补齐国内求职高频字段（证件照头像、求职意向、期望城市、期望薪资、工作年限、独立项目经历与角色）。
2. **数据与表现完全解耦**：协议只承载语义化内容、显隐开关（`visible`）与逻辑排序（`sectionOrder`），不含任何颜色、字号或排版坐标信息；同一份数据可无缝切换任意预置或自定义模板。
3. **全面支持用户自定义扩展**：
   - 基本信息支持任意键值对扩展字段（`basics.customFields`）。
   - 顶层支持任意数量自定义模块（`customSections`），通过 4 种标准结构形态（`timeline` / `list` / `tags` / `richtext`）确保所有模板都能自动优雅排版。
4. **安全富文本**：经历描述与亮点支持轻量 Markdown（加粗 `**text**`、斜体 `*text*`、行内代码 `` `code` ``、超链接 `[text](url)`），渲染时统一清洗防 XSS。

---

## 2. 顶层数据结构总览

```ts
export interface ResumeData {
  schemaVersion: '1.0';
  locale: 'zh-CN' | 'en-US'; // 当前内容默认语言
  sectionOrder: SectionKey[]; // 决定主流程中各模块逻辑排序（含 custom:<id>）
  sectionMeta: Record<
    string,
    {
      // 可覆盖任意内置模块的显示标题与全局开关
      visible: boolean;
      title?: string; // 若为空则使用系统按 locale 提供的默认标题
    }
  >;

  basics: BasicsInfo; // 基本信息与联系方式
  summary: SummarySection; // 个人优势 / 职业摘要
  work: WorkItem[]; // 工作 / 实习经历
  projects: ProjectItem[]; // 项目经历
  education: EducationItem[]; // 教育背景
  skills: SkillGroup[]; // 专业技能（按组分类）
  certifications: CertificationItem[]; // 资格证书
  awards: AwardItem[]; // 荣誉奖项 / 竞赛
  languages: LanguageItem[]; // 语言能力
  publications: PublicationItem[]; // 论文 / 专利 / 著作
  customSections: CustomSection[]; // 用户自定义模块数组
}
```

### 2.1 内置区块键名（`SectionKey`）与中英默认标题

| `SectionKey`     | 中文默认标题（`zh-CN`）    | 英文默认标题（`en-US`）    |
| :--------------- | :------------------------- | :------------------------- |
| `summary`        | 个人优势                   | Professional Summary       |
| `work`           | 工作经历                   | Work Experience            |
| `projects`       | 项目经历                   | Projects                   |
| `education`      | 教育背景                   | Education                  |
| `skills`         | 专业技能                   | Skills                     |
| `certifications` | 证书资质                   | Certifications             |
| `awards`         | 荣誉奖项                   | Honors & Awards            |
| `languages`      | 语言能力                   | Languages                  |
| `publications`   | 论文与专利                 | Publications & Patents     |
| `custom:<id>`    | 使用 `CustomSection.title` | 使用 `CustomSection.title` |

> **防御性渲染铁律**：任意数组为空，或某区块 `sectionMeta[key].visible === false`，或某区块内所有条目 `visible === false` 时，渲染引擎**必须自动隐藏该整个区块及其标题**，严禁渲染空标题或空白占位块。

---

## 3. 各区块详细字段定义

### 3.1 `basics`（基本信息与联系方式）

| 字段                | 类型                | 必填 | 说明                                                                                                                                                    |
| :------------------ | :------------------ | :--: | :------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `name`              | `string`            |  是  | 姓名（中英文皆可）                                                                                                                                      |
| `headline`          | `string`            |  否  | 职业头衔 / 求职意向岗位，如 `高级后端开发工程师`                                                                                                        |
| `avatar`            | `string`            |  否  | 头像地址（系统上传路径 `/api/v1/assets/...` 或 `data:image/...`；模板可独立决定是否展示）                                                               |
| `email`             | `string`            |  否  | 电子邮箱                                                                                                                                                |
| `phone`             | `string`            |  否  | 手机号 / 联系电话                                                                                                                                       |
| `location`          | `string`            |  否  | 现居地 / 期望工作城市，如 `上海 · 可远程`                                                                                                               |
| `website`           | `string`            |  否  | 个人主页 / 作品集 URL                                                                                                                                   |
| `yearsOfExperience` | `string`            |  否  | 工作年限，如 `5年经验` / `应届生`                                                                                                                       |
| `birthDate`         | `string`            |  否  | 出生年月或年龄（可选，国内常用，海外 ATS 模板可配置隐藏）                                                                                               |
| `jobStatus`         | `string`            |  否  | 求职状态，如 `离职-随时到岗` / `在职-看机会`                                                                                                            |
| `expectedSalary`    | `string`            |  否  | 期望薪资（可选）                                                                                                                                        |
| `links`             | `SocialLink[]`      |  否  | 社交/技术主页链接列表：`{ id, platform, label, url, visible }`（`platform`: `github \| linkedin \| blog \| portfolio \| behance \| dribbble \| other`） |
| `customFields`      | `CustomMetaField[]` |  否  | 用户自定义基本信息键值对：`{ id, label, value, icon?, visible }`（如 `政治面貌: 中共党员`、`GitHub Stars: 3.2k`）                                       |

### 3.2 `summary`（个人优势 / 职业摘要）

```ts
export interface SummarySection {
  content: string; // 支持轻量 Markdown 段落或要点（- 开头）
  highlights: string[]; // 可选：核心标签亮点（如 ["高并发架构", "0-1 团队搭建", "中英双语"]）
}
```

### 3.3 `work`（工作 / 实习经历）

每个条目 `WorkItem` 包含：

- `id: string`（UUID，用于拖拽排序、派生微调与版本 Diff 精准追踪）
- `visible: boolean`（默认 `true`，派生微调时可一键隐藏不相关经历）
- `company: string`（公司名称）
- `position: string`（职位名称）
- `department?: string`（部门，如 `基础架构部`）
- `employmentType?: 'full-time' | 'internship' | 'part-time' | 'freelance' | 'contract'`（工作性质）
- `location?: string`（工作地点）
- `startDate: string`（标准日期字符串：`YYYY-MM` 或 `YYYY`，如 `"2023-03"`）
- `endDate?: string`（为空且 `isCurrent: true` 时自动渲染为 `至今` / `Present`）
- `isCurrent: boolean`
- `summary?: string`（一句话职责概述，支持行内 Markdown）
- `highlights: string[]`（核心业绩要点列表，每条支持行内 Markdown，推荐 STAR 法则量化产出）
- `tags?: string[]`（可选：该段经历涉及的技术栈或关键词标签）

### 3.4 `projects`（项目经历）

每个条目 `ProjectItem` 包含：

- `id: string`、`visible: boolean`
- `name: string`（项目名称）
- `role?: string`（担任角色，如 `核心架构师 / 负责人`）
- `organization?: string`（所属公司 / 开源组织 / 个人项目）
- `startDate?: string`、`endDate?: string`、`isCurrent?: boolean`
- `url?: string`（项目演示链接 / GitHub 仓库）
- `summary?: string`（项目背景与定位简述）
- `highlights: string[]`（技术难点、方案设计与量化成果，支持行内 Markdown）
- `techStack?: string[]`（技术栈/工具标签数组）

### 3.5 `education`（教育背景）

每个条目 `EducationItem` 包含：

- `id: string`、`visible: boolean`
- `institution: string`（院校名称）
- `degree: string`（学历/学位，如 `硕士` / `本科` / `B.S.`）
- `major: string`（专业名称）
- `location?: string`
- `startDate: string`、`endDate?: string`、`isCurrent?: boolean`
- `gpa?: string`（如 `3.85/4.0 (Top 5%)`）
- `courses?: string[]`（主修核心课程）
- `highlights?: string[]`（奖学金、研究方向、社团任职等）

### 3.6 `skills`（专业技能）

每个条目 `SkillGroup` 包含：

- `id: string`、`visible: boolean`
- `category: string`（分组名称，如 `编程语言`、`后端框架与中间件`、`产品与设计工具`）
- `items: SkillItem[]`：
  - `name: string`（技能名，如 `TypeScript`）
  - `level?: 'expert' | 'proficient' | 'familiar' | 'beginner'`（熟练度等级，用于 `progress-bars` 或文字标注）
  - `score?: number`（0-100 可选数值，若未填则按 `level` 自动映射：95 / 80 / 60 / 35）
  - `detail?: string`（可选补充描述）

### 3.7 `certifications` / `awards` / `languages` / `publications`

- **CertificationItem**：`{ id, visible, name, issuer?, date?, credentialId?, url? }`
- **AwardItem**：`{ id, visible, title, issuer?, date?, summary? }`
- **LanguageItem**：`{ id, visible, language, fluency, certification? }`（如 `英语`、`流利（可作为工作语言）`、`IELTS 7.5`）
- **PublicationItem**：`{ id, visible, title, publisher?, date?, authors?, url?, summary? }`

### 3.8 `customSections`（用户自定义模块 — 核心扩展能力）

为了保证用户自由新增的任何模块都能被**所有模板（预置 + 自定义）精美渲染**，自定义模块采用判别联合（Discriminated Union）定义 4 种通用形态：

```ts
export interface CustomSection {
  id: string; // 对应 sectionOrder 中的 "custom:<id>"
  title: string; // 模块展示标题，如 "开源社区贡献" / "作品集" / "专利成果"
  visible: boolean;
  type: 'timeline' | 'list' | 'tags' | 'richtext';

  // 当 type === 'timeline'（经历型，与工作/项目同等级排版）
  timelineItems?: Array<{
    id: string;
    visible: boolean;
    title: string; // 主标题（如项目/活动/职务名）
    subtitle?: string; // 副标题（如组织/角色）
    location?: string;
    startDate?: string;
    endDate?: string;
    isCurrent?: boolean;
    url?: string;
    summary?: string;
    highlights?: string[];
    tags?: string[];
  }>;

  // 当 type === 'list'（简洁条目列表型，如荣誉/演讲/开源仓库）
  listItems?: Array<{
    id: string;
    visible: boolean;
    label: string; // 左侧或加粗主项
    value?: string; // 右侧或冒号后描述（支持行内 Markdown）
    date?: string;
    url?: string;
  }>;

  // 当 type === 'tags'（标签云/关键词分组型，如兴趣爱好/领域专长）
  tagGroups?: Array<{
    id: string;
    visible: boolean;
    groupName?: string;
    tags: string[];
  }>;

  // 当 type === 'richtext'（纯 Markdown 文本型，如自荐信/科研陈述）
  markdownContent?: string;
}
```

---

## 4. 日期格式化规范

- 存储层统一使用标准 ISO 年月格式：`YYYY-MM`（推荐）或 `YYYY`（如 `"2022-07"`、`"2021"`），也可兼容自由文本兜底。
- 渲染层由 `packages/renderer` 根据模板的 `dateFormat` 配置与当前 `locale` 统一格式化：
  - `YYYY.MM`（中文最常用：`2022.07 – 至今`）
  - `YYYY/MM`（`2022/07 – 至今`）
  - `YYYY-MM`（`2022-07 – 至今`）
  - `MMM YYYY`（英文推荐：`Jul 2022 – Present`）
  - `YYYY年M月`（正式中文：`2022年7月 – 至今`）

---

## 5. 完整数据协议示例（JSON）

```json
{
  "schemaVersion": "1.0",
  "locale": "zh-CN",
  "sectionOrder": ["summary", "work", "projects", "skills", "education", "custom:oss"],
  "sectionMeta": {
    "summary": { "visible": true },
    "work": { "visible": true },
    "projects": { "visible": true },
    "skills": { "visible": true },
    "education": { "visible": true },
    "certifications": { "visible": false },
    "awards": { "visible": false },
    "languages": { "visible": false },
    "publications": { "visible": false }
  },
  "basics": {
    "name": "林知远",
    "headline": "高级全栈与架构工程师",
    "email": "linzhiyuan@example.com",
    "phone": "138-0000-8888",
    "location": "上海 · 期望 Base 上海/杭州",
    "yearsOfExperience": "6年经验",
    "jobStatus": "在职-看机会",
    "links": [
      {
        "id": "lnk-1",
        "platform": "github",
        "label": "github.com/linzhiyuan",
        "url": "https://github.com/linzhiyuan",
        "visible": true
      }
    ],
    "customFields": [
      { "id": "cf-1", "label": "英语能力", "value": "CET-6 / 技术文档无障碍读写", "visible": true }
    ]
  },
  "summary": {
    "content": "6 年大型 Web 平台与高并发服务研发经验，主导过 **日均千万级请求** 的核心交易网关重构，擅长 TypeScript / Go 全栈架构与工程效能建设。",
    "highlights": ["高并发架构", "TypeScript / Go", "工程效能"]
  },
  "work": [
    {
      "id": "work-1",
      "visible": true,
      "company": "星云数科科技有限公司",
      "position": "高级研发工程师（核心平台组）",
      "location": "上海",
      "startDate": "2022-06",
      "isCurrent": true,
      "summary": "负责企业级低代码渲染引擎与后端多租户 API 网关架构演进。",
      "highlights": [
        "主导渲染内核从客户端迁移至同构 SSR，首屏 LCP 由 **2.8s 降至 0.9s**，PDF 导出失真率降至 0。",
        "重构多租户数据隔离层与连接池治理，峰值 QPS 提升 **3.2 倍**，单机内存占用降低 42%。"
      ],
      "tags": ["TypeScript", "Node.js", "React", "PostgreSQL", "Playwright"]
    }
  ],
  "projects": [
    {
      "id": "proj-1",
      "visible": true,
      "name": "多租户可视化文档与排版平台",
      "role": "核心负责人",
      "startDate": "2023-04",
      "endDate": "2024-08",
      "highlights": [
        "设计声明式 JSON 模板协议与安全沙箱渲染器，支撑业务方零发版上线 **30+ 套** 定制文档模板。"
      ],
      "techStack": ["React", "Fastify", "Zod", "Handlebars"]
    }
  ],
  "education": [
    {
      "id": "edu-1",
      "visible": true,
      "institution": "华东理工大学",
      "degree": "本科",
      "major": "软件工程",
      "startDate": "2016-09",
      "endDate": "2020-06",
      "gpa": "3.78 / 4.0"
    }
  ],
  "skills": [
    {
      "id": "sk-1",
      "visible": true,
      "category": "核心开发语言",
      "items": [
        { "name": "TypeScript", "level": "expert", "score": 95 },
        { "name": "Go", "level": "proficient", "score": 82 },
        { "name": "SQL / SQLite", "level": "proficient", "score": 85 }
      ]
    }
  ],
  "certifications": [],
  "awards": [],
  "languages": [],
  "publications": [],
  "customSections": [
    {
      "id": "oss",
      "title": "开源贡献",
      "visible": true,
      "type": "list",
      "listItems": [
        {
          "id": "oss-1",
          "visible": true,
          "label": "Fastify / Zod 生态插件维护者",
          "value": "累计合并 **18 个 PR**，维护轻量级 Schema 校验工具，GitHub 获星 1.4k+。",
          "date": "2023 – 至今",
          "url": "https://github.com/linzhiyuan"
        }
      ]
    }
  ]
}
```
