# Domain: 系统种子数据与 6 套预置模板 (`seeds/`)

> **适用任务**：新增/调整预置模板、修改三维岗位标签、更新示例基础信息或排查启动同步失败。
> **真实源码**：`seeds/*` + `apps/server/src/db/store.ts`（`createStore()`）
> **L3 深度规范**：[docs/04-preset-templates-and-tags-spec.md](../../docs/04-preset-templates-and-tags-spec.md)、[seeds/README.md](../../seeds/README.md)

---

## 1. 种子清单与启动幂等同步规则

`seeds/manifest.json` 是系统只读层的唯一入口清单（当前 `seedVersion: "1.0.0"`）：

- `tagsFile` → `seeds/tags.json`（18 个预置标签：10 个 `role:*` + 5 个 `style:*` + 3 个 `stage:*`）
- `demoProfiles` → `seeds/demo-profile.zh.json`、`seeds/demo-profile.en.json`
- `templates` → 6 套预置模板 JSON（数组顺序即模板广场默认 `sort_order`）

**启动强校验与幂等同步流程（`apps/server/src/db/store.ts`）**：

1. 读取并严格校验所有种子文件：`TagSchema.array().parse`、`validateRenderableTemplate` + `TemplateProtocolSchema.parse`、`ResumeDataSchema.parse`。**任意一个种子非法都会直接抛出异常中止服务启动**。
2. 临时以读写模式打开 `data/system/system.db`，在**单事务**内：
   - 清理 `manifest.json` 中已移除的过时模板与标签；
   - 按 `SHA-256(definition_json)` (`seed_hash`) 与 `sort_order` 幂等 UPSERT 预置模板、标签与关联表；
   - 写入 `demo_profiles` 与 `system_meta.seedVersion`。
3. 立即关闭读写句柄，**重新以 `{ readonly: true, fileMustExist: true }` 打开全局只读连接**。

---

## 2. 6 套预置模板速查表

| 序号 | 模板 ID（文件名）       |     模式      | 布局骨架 (`layout.type`)                      | 核心适用场景与典型标签                                                                                                                               |
| :--: | :---------------------- | :-----------: | :-------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- |
|  1   | `tech-modern-clean`     | `declarative` | `single-column`                               | 研发主力单栏、高信息密度：`role:backend`, `role:fullstack`, `role:ai-data`, `style:minimal`, `style:ats-friendly`, `stage:experienced`               |
|  2   | `tech-sidebar-pro`      | `declarative` | `two-column-left` (30% 深色全高侧栏)          | 现代工程/双栏：`role:frontend`, `role:fullstack`, `role:ai-data`, `role:product`, `style:two-column`, `stage:experienced`                            |
|  3   | `product-executive`     | `declarative` | `top-banner-two-column` (顶部通栏 + 32% 侧栏) | 产品/管理/运营：`role:product`, `role:operations`, `role:management`, `style:business`, `style:two-column`, `stage:experienced`                      |
|  4   | `creative-editorial`    | `declarative` | `editorial-split` (22% 左标 + 78% 右文)       | 设计/创意/市场：`role:design`, `role:frontend`, `role:operations`, `style:creative`, `style:minimal`                                                 |
|  5   | `finance-classic-ats`   | `declarative` | `single-column` (黑白衬线、无头像)            | 金融/咨询/海外 ATS 投递：`role:finance`, `role:management`, `role:product`, `role:backend`, `style:ats-friendly`, `style:business`, `stage:overseas` |
|  6   | `academic-campus-fresh` | `declarative` | `single-column` (突出教育/GPA/论文)           | 校招/实习/科研：`role:academic`, `role:ai-data`, `role:backend`, `role:product`, `style:minimal`, `style:ats-friendly`, `stage:campus`               |

---

## 3. 修改种子的检查清单

1. **绝不写入真实用户隐私数据**到 `seeds/`，示例档案仅使用虚构履历。
2. 新增预置模板后：
   - 必须把路径加入 `seeds/manifest.json` 的 `templates` 数组；
   - 模板内 `meta.recommendedTags` 引用的每个 `tagId` 必须存在于 `seeds/tags.json`（否则外键 `system_template_tags` 插入会失败）；
   - 建议同步递增 `manifest.json` 的 `seedVersion`。
3. 修改后运行 `pnpm test` 验证启动同步与全部渲染/协议校验通过。
