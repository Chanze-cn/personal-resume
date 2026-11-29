# 核心验收测试用例矩阵（P0 / P1）

> 本文件遵循 [05-testing-standard-and-case-spec.md](../../docs/05-testing-standard-and-case-spec.md) 编写，涵盖 `personal-resume` 必须 100% 自动化通过的核心验收测试用例。开发 Agent 在实现对应模块时，必须在测试标题中引用下表中的 `TC-ID`。

---

## 一、测试用例总览矩阵

| TC-ID             | 优先级 | 层级 | 用例标题                                                                                                 | 目标自动化文件                                                       |
| :---------------- | :----: | :--: | :------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------- |
| `TC-SEC-UNIT-001` |   P0   | UNIT | 非法 `X-User-Id`（路径穿越 `../`、保留字 `system`）被严格拦截                                            | `apps/server/tests/unit/paths-security.unit.test.ts`                 |
| `TC-SEC-UNIT-002` |   P0   | UNIT | 模板 `customCss` 含 `@import` / `expression()` / 外网 `url(http://)` 校验失败                            | `packages/protocol/tests/security-validator.unit.test.ts`            |
| `TC-SEC-UNIT-003` |   P0   | UNIT | `custom-html` 模板注入 `<script>` / `onerror=` / `javascript:` 被 DOMPurify 彻底清除                     | `packages/renderer/tests/sanitizer-xss.unit.test.ts`                 |
| `TC-TPL-UNIT-001` |   P0   | UNIT | `declarative` 与 `custom-html` 双模式合法模板通过 Zod 协议校验，缺必填项精准报错                         | `packages/protocol/tests/template-schema.unit.test.ts`               |
| `TC-TPL-UNIT-002` |   P0   | UNIT | 声明式渲染器支持 5 种布局骨架与 4 种自定义模块（`timeline/list/tags/richtext`）无报错输出                | `packages/renderer/tests/declarative-renderer.unit.test.ts`          |
| `TC-TPL-UNIT-003` |   P1   | UNIT | 空数组或 `visible: false` 的区块在双模式渲染中均自动隐藏，不渲染孤立标题                                 | `packages/renderer/tests/declarative-renderer.unit.test.ts`          |
| `TC-TPL-UNIT-004` |   P1   | UNIT | `custom-html` 内置全部 Handlebars Helpers（`formatDate`/`dateRange`/`md`/`join`/`visibleItems`）正常生效 | `packages/renderer/tests/custom-html-renderer.unit.test.ts`          |
| `TC-USR-INT-001`  |   P0   | INT  | 用户 A 与用户 B 物理分库隔离：基础信息、自定义模板、简历与版本互不可见                                   | `apps/server/tests/integration/user-isolation.integration.test.ts`   |
| `TC-USR-INT-002`  |   P0   | INT  | 用户 A 无法读取用户 B 的上传头像路径（跨用户访问 `/assets/:userId/:assetId` 受控隔离）                   | `apps/server/tests/integration/user-isolation.integration.test.ts`   |
| `TC-TPL-INT-001`  |   P0   | INT  | 编辑预置模板触发 Copy-on-Write 写入当前用户库，原 `system.db` 与其他用户不受影响                         | `apps/server/tests/integration/template-cow.integration.test.ts`     |
| `TC-TPL-INT-002`  |   P0   | INT  | 重置已覆写的预置模板后，删除用户覆写行并立即还原为系统预置原版                                           | `apps/server/tests/integration/template-cow.integration.test.ts`     |
| `TC-TPL-INT-003`  |   P0   | INT  | 尝试 `DELETE` 系统预置模板或系统预置标签返回 `403 SYSTEM_RESOURCE_READONLY`                              | `apps/server/tests/integration/template-cow.integration.test.ts`     |
| `TC-TAG-INT-001`  |   P1   | INT  | 模板广场多标签筛选支持 `match=any`（并集）与 `match=all`（交集），兼容用户自定义标签                     | `apps/server/tests/integration/template-cow.integration.test.ts`     |
| `TC-PRF-INT-001`  |   P1   | INT  | 基础信息留档、历史留档备份、JSON 导入与指定留档恢复全链路一致                                            | `apps/server/tests/integration/user-isolation.integration.test.ts`   |
| `TC-RSM-INT-001`  |   P0   | INT  | 从基础信息派生简历草稿并局部改写/隐藏经历，原 `master_profiles` 保持零污染                               | `apps/server/tests/integration/version-snapshot.integration.test.ts` |
| `TC-VER-INT-001`  |   P0   | INT  | 不可变版本快照：发布 `v1` 后修改基础信息与模板，`v1` 快照详情与导出内容完全不变                          | `apps/server/tests/integration/version-snapshot.integration.test.ts` |
| `TC-VER-INT-002`  |   P1   | INT  | 双版本 Diff 接口准确识别文案变更、模块增删与模板变更，且支持从 `v1` 回滚或派生新草稿                     | `apps/server/tests/integration/version-snapshot.integration.test.ts` |
| `TC-EXP-INT-001`  |   P0   | INT  | Playwright 导出高保真 PDF 返回合法 `%PDF-` 二进制流，含内联头像且正文文本可被提取（ATS 友好）            | `apps/server/tests/integration/pdf-export.integration.test.ts`       |
| `TC-SEC-INT-001`  |   P0   | INT  | 种子启动初始化幂等执行：重复启动两次不产生重复记录，且 `seeds/` 全部 6 套模板校验通过                    | `apps/server/tests/integration/seed-init.integration.test.ts`        |
| `TC-E2E-001`      |   P0   | E2E  | 端到端完整求职旅程：建用户 → 填基础信息 → 选标签筛模板 → 微调预览 → 发布 v1/v2 → Diff → 导出 PDF         | `tests/e2e/full-journey.e2e.spec.ts`                                 |
| `TC-E2E-002`      |   P0   | E2E  | 端到端多用户切换隔离：顶栏从用户 A 切换至用户 B，界面缓存清空且不泄露用户 A 任何数据                     | `tests/e2e/user-isolation.e2e.spec.ts`                               |

---

## 二、重点 P0 用例详述（示范规范）

### TC-USR-INT-001：多用户物理 SQLite 分库严格隔离

- **优先级**：`P0`
- **测试层级**：`INT`
- **关联需求**：[01-architecture-and-tech-spec.md §3](../../docs/01-architecture-and-tech-spec.md#3-用户隔离sqlite-分库与-copy-on-write-核心设计)
- **前置条件**：测试服务使用独立临时 `DATA_DIR` 启动完成。
- **执行步骤**：
  1. 调用 `POST /api/v1/users` 分别创建 `alice` 与 `bob`。
  2. 检查磁盘文件：验证 `DATA_DIR/users/alice/user.db` 与 `DATA_DIR/users/bob/user.db` 分别独立存在。
  3. 以 `X-User-Id: alice` 写入基础信息（姓名 `Alice Chen`）、新建自定义模板与简历草稿并发布版本 `v1`。
  4. 以 `X-User-Id: bob` 分别请求 `GET /api/v1/profile`、`GET /api/v1/templates`、`GET /api/v1/resumes`，并尝试用 `alice` 的 `resumeId` / `versionId` 请求详情接口。
- **预期结果**：
  1. `bob` 查询到的基础信息为空默认结构，模板列表仅含 6 套系统预置模板，简历列表为空数组。
  2. `bob` 使用 `alice` 的 `resumeId` / `versionId` 请求返回 HTTP `404`。

### TC-VER-INT-001：不可变版本双快照冻结验证

- **优先级**：`P0`
- **测试层级**：`INT`
- **关联需求**：[01-architecture-and-tech-spec.md §1.1](../../docs/01-architecture-and-tech-spec.md#11-系统设计目标与原则)
- **前置条件**：用户 `alice` 已存在基础信息与一份绑定 `tech-modern-clean` 的简历草稿。
- **执行步骤**：
  1. 发布版本 `v1`（`POST /api/v1/resumes/:id/versions`），记录 `v1` 的 `dataSnapshot`、`templateSnapshot` 与 `contentHash`。
  2. 修改 `alice` 的 `master_profiles` 姓名与经历，同时修改草稿内容，并通过 CoW 修改 `tech-modern-clean` 的主色与布局。
  3. 再次读取 `GET /api/v1/versions/:v1Id` 与 `GET /api/v1/versions/:v1Id/export/json`。
- **预期结果**：
  1. `v1` 返回的简历姓名、经历内容、模板配色与步骤 1 完全一致，`contentHash` 零变化。
  2. 以 `v1` 快照重新渲染 HTML，与后续修改后的草稿/模板完全隔离。

### TC-SEC-UNIT-003：高阶 `custom-html` 模板 XSS 防御

- **优先级**：`P0`
- **测试层级**：`UNIT`
- **关联需求**：[03-template-protocol-standard.md §4.3](../../docs/03-template-protocol-standard.md#43-安全约束与-scoped-css-规范强校验)
- **测试数据**：`tests/fixtures/xss-payload-template.json`（模板与简历数据中故意注入 `<script>alert(1)</script>`、`<img src=x onerror=alert(2)>`、`[click](javascript:alert(3))`、`{{constructor.constructor('return process')()}}`）。
- **执行步骤**：调用 `renderResumeHtml(maliciousResume, maliciousTemplate, { locale: 'zh-CN' })`。
- **预期结果**：
  1. 输出 HTML 字符串中不包含 `<script`、`onerror=`、`javascript:`，且不执行任何原型链属性访问。
  2. 正常文本内容（如姓名、公司名）依然完整保留渲染。
