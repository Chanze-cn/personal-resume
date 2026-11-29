# AGENTS.md — 开发 Agent 执行指引

本仓库已完成**项目骨架初始化、Git 边界配置、全栈架构设计、数据与模板协议标准及 JSON Schema 规范**，待由开发 Agent 逐阶段实现全部业务代码并完成端到端验收。

---

## 1. 必读规范顺序（相对路径）

在编写任何代码之前，请依次通读以下文档：

1. [README.md](./README.md) — 仓库全局结构与快速导航
2. [docs/01-architecture-and-tech-spec.md](./docs/01-architecture-and-tech-spec.md) — **主工程技术规范**（技术栈、SQLite 三库隔离 DDL、Copy-on-Write 算法、全部 REST API、前端交互、Playwright 导出与安全要求）
3. [docs/02-resume-data-protocol.md](./docs/02-resume-data-protocol.md) + [schemas/resume-data.v1.schema.json](./schemas/resume-data.v1.schema.json) — 简历数据协议 v1.0
4. [docs/03-template-protocol-standard.md](./docs/03-template-protocol-standard.md) + [schemas/template-protocol.v1.schema.json](./schemas/template-protocol.v1.schema.json) — 双模式自定义模板协议 v1.0
5. [docs/04-preset-templates-and-tags-spec.md](./docs/04-preset-templates-and-tags-spec.md) + [seeds/manifest.json](./seeds/manifest.json) — 预置三维岗位标签体系与 6 套预置精美模板蓝图
6. [docs/05-testing-standard-and-case-spec.md](./docs/05-testing-standard-and-case-spec.md) + [tests/cases/core-acceptance-cases.md](./tests/cases/core-acceptance-cases.md) — 四层测试目录规范、用例格式（`TC-ID`）与 P0/P1 必测验收矩阵
7. [docs/06-engineering-standards.md](./docs/06-engineering-standards.md) + [.env.example](./.env.example) + [.prettierrc.json](./.prettierrc.json) — 编码与命名标准、Conventional Commits、统一错误码字典与 PII 日志脱敏规范

---

## 2. 不可违背的架构红线

1. **严禁用户数据入库 Git**：运行期数据库与用户附件必须落盘在 `data/`（已在 [.gitignore](./.gitignore) 中全局屏蔽），严禁向 `seeds/` 写入用户数据；提交前须检查 `git status` 洁净。
2. **系统层严格只读 + 模板 Copy-on-Write**：`seeds/` 仅在服务启动时幂等同步至 `data/system/system.db`，随后必须以 `readonly: true` 打开。用户编辑任何预置模板时，必须在 `data/users/<user_id>/user.db` 中生成完整覆写副本，保留原预置模板并支持一键重置。
3. **物理用户隔离**：所有用户接口强制校验 `X-User-Id` 正则与路径前缀防穿越，严禁跨用户读取数据库或 `assets/`。
4. **同构渲染零偏差**：前端预览与后端 Playwright PDF 导出必须共用 `@personal-resume/renderer`；预览 iframe 严禁 `allow-scripts`，`custom-html` 与 `customCss` 必须经过 DOMPurify 与安全 CSS 校验。
5. **不可变版本快照**：发布版本必须同时冻结完整 `data_snapshot_json` 与 `template_snapshot_json`，历史版本导出绝不受后续基础信息或模板修改影响。

---

## 3. 分阶段交付顺序与命令

执行 `pnpm install` 后，严格按照 [docs/01-architecture-and-tech-spec.md](./docs/01-architecture-and-tech-spec.md#8-开发-agent-分阶段实施与验收标准checklist) 的 Phase 1 → Phase 5 依次落地：

- **Phase 1**：实现 [packages/protocol](./packages/protocol/README.md) 并跑通 `pnpm --filter @personal-resume/protocol test`
- **Phase 2**：实现 [packages/renderer](./packages/renderer/README.md) 并跑通 `pnpm --filter @personal-resume/renderer test`
- **Phase 3**：填充 [seeds/](./seeds/README.md) 种子文件并实现 [apps/server](./apps/server/README.md)，跑通用户隔离、Copy-on-Write 与不可变版本集成测试
- **Phase 4**：实现 [apps/web](./apps/web/README.md) 全部页面与交互，确保中英双语、自定义模块、模板定制器、A4 实时预览与版本 Diff 流畅可用
- **Phase 5**：运行根目录 `pnpm typecheck && pnpm test && pnpm build`，并检查 `git status` 不含任何 `data/` 文件
