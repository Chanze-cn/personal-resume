# Playbook: 测试验证、本地排障与提交前门禁

> **适用任务**：运行各层测试、定位环境问题、核对核心验收红线（`TC-ID`）以及交付前质量门禁检查。
> **L3 完整规范**：[docs/05-testing-standard-and-case-spec.md](../../docs/05-testing-standard-and-case-spec.md)、[tests/cases/core-acceptance-cases.md](../../tests/cases/core-acceptance-cases.md)

---

## 1. 测试分层与实际测试文件位置

| 层级             | 运行命令                                       | 实际测试文件                                                                   | 覆盖重点                                                                                    |
| :--------------- | :--------------------------------------------- | :----------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------ |
| **共享协议单测** | `pnpm --filter @personal-resume/protocol test` | `packages/protocol/src/protocol.test.ts`                                       | `ResumeData` / 双模式 `TemplateProtocol` 校验、恶意 CSS/HTML 拦截                           |
| **渲染引擎单测** | `pnpm --filter @personal-resume/renderer test` | `packages/renderer/src/renderer.test.ts`                                       | 声明式布局与 4 种自定义模块、`custom-html` Helpers、DOMPurify XSS 清洗、`scopeCss`          |
| **后端集成测试** | `pnpm --filter @personal-resume/server test`   | `apps/server/src/app.test.ts`                                                  | 种子幂等初始化、多用户物理隔离、跨用户资产拦截、CoW 覆写/重置、不可变双快照、Diff、PDF 导出 |
| **前端单测**     | `pnpm --filter @personal-resume/web test`      | `apps/web/src/api.test.ts`                                                     | API 客户端封装、错误格式化与 `X-User-Id` 注入                                               |
| **全栈 E2E**     | `pnpm test:e2e`                                | `tests/e2e/full-journey.e2e.spec.ts`<br>`tests/e2e/user-isolation.e2e.spec.ts` | 建用户→基础信息→模板筛选/定制→派生预览→发布版本/Diff→PDF 导出、多用户顶栏切换隔离           |

> **隔离铁律**：所有自动化测试必须通过临时 `DATA_DIR`（`os.tmpdir()`）运行并在测试后清理，严禁读写仓库根目录 `./data/`。

---

## 2. 交付前强制门禁清单（Pre-Flight Gate）

每次完成功能或修复后，按顺序运行并确认全部通过：

```bash
# 1. 类型检查（自动先 build:shared）
pnpm typecheck

# 2. 全部单测 + 集成测试（自动先 build:shared）
pnpm test

# 3. 全量生产构建（含 apps/web/dist 与 apps/server/dist）
pnpm build

# 4. 代码格式检查（如改了格式可先跑 pnpm format）
pnpm format:check

# 5. 按需运行端到端测试（涉及 UI/路由/导出链路改动时必跑）
pnpm test:e2e

# 6. Git 安全边界核查：确认不含 data/、*.db*、.env 与本机绝对路径
git status -s
```

---

## 3. 核心 P0 验收红线速查（对应 `tests/cases/core-acceptance-cases.md`）

修改对应领域代码时，务必确认这些高危场景未退化：

- **安全与隔离**：`TC-SEC-UNIT-001`（非法 `X-User-Id` 与保留字）、`TC-SEC-UNIT-002`（恶意 CSS）、`TC-SEC-UNIT-003`（`custom-html` XSS 与原型注入）、`TC-USR-INT-001`（双用户物理分库隔离）、`TC-USR-INT-002`（跨用户头像读取阻断）、`TC-SEC-INT-001`（种子幂等启动）。
- **模板与 CoW**：`TC-TPL-UNIT-001/002`（双模式协议与 4 种自定义模块）、`TC-TPL-INT-001/002/003`（CoW 覆写不影响系统库、Reset 还原原版、删系统模板/标签返回 `403`）。
- **草稿、不可变版本与导出**：`TC-RSM-INT-001`（派生微调不污染基础留档）、`TC-VER-INT-001`（双快照冻结永不变）、`TC-EXP-INT-001`（Playwright 输出合法 `%PDF-` 且文本可选中）、`TC-E2E-001/002`（端到端全链路与多用户切换）。

---

## 4. 常见本地排障速查

| 现象                                                                                 | 原因与解决办法                                                                                                                       |
| :----------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| `apps/server` 或 `apps/web` 类型报错找不到 `protocol`/`renderer` 新导出              | 先运行 `pnpm build:shared` 重建共享包 `dist/`                                                                                        |
| PDF 导出返回 `503 PDF_ENGINE_UNAVAILABLE` 或 `/health` 返回 `playwrightReady: false` | 本机尚未安装 Chromium，执行 `pnpm --filter @personal-resume/server exec playwright install chromium`；前端同时提供浏览器直接打印兜底 |
| `pnpm start` 打开新页面或刷新子路由返回 `404`                                        | 检查 `apps/web/dist/index.html` 是否已构建（`pnpm build`），以及该路由是否已登记到 `apps/server/src/web.ts`                          |
| 服务启动直接崩溃并报 `Invalid seed template`                                         | 某个 `seeds/templates/*.json` 未通过 `validateRenderableTemplate` 或引用的标签不在 `seeds/tags.json` 中                              |
