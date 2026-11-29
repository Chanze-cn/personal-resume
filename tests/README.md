# `tests/` — 端到端测试、共享夹具与标准测试用例中心

本目录存放跨包共享的标准化测试用例文档、测试数据夹具以及 Playwright 端到端测试套件。各子包的单元测试、集成测试与组件测试位于对应包的 `tests/` 目录下。

## 目录结构

- [cases/core-acceptance-cases.md](./cases/core-acceptance-cases.md) — 核心 P0/P1 验收测试用例矩阵（带 `TC-ID` 编号）
- `fixtures/` — 跨包复用的标准测试夹具（合法中/英基础信息、双模式自定义模板、恶意 XSS 载荷样本）
- `e2e/` — Playwright 全栈端到端测试（`*.e2e.spec.ts`）

## 规范依据

- 测试分层策略、用例编写格式、覆盖率与隔离铁律：[../docs/05-testing-standard-and-case-spec.md](../docs/05-testing-standard-and-case-spec.md)
- 代码规范与提交前门禁：[../docs/06-engineering-standards.md](../docs/06-engineering-standards.md)

运行 `pnpm test:e2e` 会先构建应用，再用临时 SQLite 目录与自动分配的本地端口启动服务。首次运行前执行 `pnpm exec playwright install chromium`。
