# 05. 测试体系、测试用例格式与目录规范

> **文档定位**：本文件定义 `personal-resume` 的测试分层策略、测试目录布局、测试用例编号与文档格式、测试代码编写模板、隔离夹具规范以及各阶段验收门禁。开发 Agent 必须按本规范同步产出自动化测试。

---

## 1. 测试金字塔与目录规划

本项目采用 **四层测试金字塔**，测试代码与被测包就近放置（单测/集成/组件测试），跨端端到端测试与标准化用例文档统一放在仓库根目录 `tests/`：

```text
personal-resume/
├── tests/                                # 跨包端到端测试、用例文档与共享夹具
│   ├── cases/                            # 标准化测试用例文档（与代码 TC-ID 一一对应）
│   │   └── core-acceptance-cases.md      # P0/P1 核心验收用例矩阵
│   ├── fixtures/                         # 跨包共享测试数据夹具（JSON / 恶意 XSS 样本 / 最小 PNG）
│   │   ├── valid-profile.zh.json
│   │   ├── valid-profile.en.json
│   │   ├── custom-template-declarative.json
│   │   ├── custom-template-html.json
│   │   └── xss-payload-template.json
│   └── e2e/                              # Playwright 全栈端到端测试
│       ├── full-journey.e2e.spec.ts      # 完整求职链路 + 版本追溯 + 导出
│       └── user-isolation.e2e.spec.ts    # 多用户隔离与 Copy-on-Write 验证
├── packages/
│   ├── protocol/
│   │   └── tests/                        # 单元测试：Schema 校验、CSS/HTML 安全预检
│   │       ├── resume-schema.unit.test.ts
│   │       ├── template-schema.unit.test.ts
│   │       └── security-validator.unit.test.ts
│   └── renderer/
│       └── tests/                        # 单元测试 & HTML 快照测试
│           ├── declarative-renderer.unit.test.ts
│           ├── custom-html-renderer.unit.test.ts
│           └── sanitizer-xss.unit.test.ts
└── apps/
    ├── server/
    │   └── tests/
    │       ├── unit/                     # 纯逻辑单测（路径防穿越、Diff 算法、CoW 合并）
    │       │   ├── paths-security.unit.test.ts
    │       │   └── version-diff.unit.test.ts
    │       └── integration/              # Fastify inject + 临时隔离 SQLite 集成测试
    │           ├── seed-init.integration.test.ts
    │           ├── user-isolation.integration.test.ts
    │           ├── template-cow.integration.test.ts
    │           ├── version-snapshot.integration.test.ts
    │           └── pdf-export.integration.test.ts
    └── web/
        └── tests/
            ├── unit/                     # Store / Hook / 工具函数单测
            └── components/               # React 组件交互测试（Vitest + Testing Library）
```

---

## 2. 测试用例编号体系（TC-ID）

所有文档用例与自动化测试必须使用全局唯一编号，便于需求追踪与回归定位：

```text
TC-<MODULE>-<LAYER>-<SEQ>
```

| 片段       | 允许值                                                               | 说明                                                                                                                                                              |
| :--------- | :------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<MODULE>` | `USR` \| `PRF` \| `TAG` \| `TPL` \| `RSM` \| `VER` \| `EXP` \| `SEC` | `USR`=多用户隔离、`PRF`=基础信息留档、`TAG`=岗位标签、`TPL`=模板与协议、`RSM`=简历草稿与预览、`VER`=不可变版本与 Diff、`EXP`=PDF/JSON 导出、`SEC`=安全与 Git 边界 |
| `<LAYER>`  | `UNIT` \| `INT` \| `COMP` \| `E2E`                                   | 单元测试 / 服务端集成测试 / 前端组件测试 / 端到端测试                                                                                                             |
| `<SEQ>`    | `001` ~ `999`                                                        | 同模块同层级内 3 位零填充递增编号                                                                                                                                 |

**示例**：`TC-TPL-INT-001` 表示「模板模块 · 集成测试 · 第 1 号用例（修改预置模板触发 Copy-on-Write）」。

---

## 3. 文档级测试用例标准格式

编写在 [tests/cases/](../tests/cases/core-acceptance-cases.md) 中的每条测试用例，必须遵循以下标准 Markdown 格式（缺项不合规范）：

```markdown
### TC-TPL-INT-001：修改预置模板触发 Copy-on-Write 且系统库保持只读

- **优先级**：`P0`（阻断发布）
- **测试层级**：`INT`（服务端集成测试）
- **关联需求**：[01-architecture-and-tech-spec.md §3.4](../../docs/01-architecture-and-tech-spec.md#34-启动初始化与-copy-on-write-模板合并算法核心规范)
- **前置条件**：
  1. 系统启动完成，`system.db` 已幂等载入 6 套预置模板并以 `readonly: true` 打开。
  2. 已创建两个隔离用户 `alice` 与 `bob`。
- **测试数据**：修改 `tech-modern-clean` 的 `tokens.colors.primary` 为 `#DC2626`。
- **执行步骤**：
  1. 以 `X-User-Id: alice` 调用 `PUT /api/v1/templates/tech-modern-clean`。
  2. 分别以 `X-User-Id: alice` 和 `X-User-Id: bob` 调用 `GET /api/v1/templates/tech-modern-clean`。
  3. 以 `X-User-Id: alice` 调用 `POST /api/v1/templates/tech-modern-clean/reset`。
- **预期结果**：
  1. 步骤 1 返回 HTTP `200`，响应中 `source === "user-override"`、`canResetToPreset === true`。
  2. `alice` 查询到主色为 `#DC2626`；`bob` 查询到的仍为系统原主色 `#1D4ED8` 且 `source === "system"`。
  3. 直接查询 `system.db`，原模板记录与哈希值未被修改。
  4. 步骤 3 执行后，`alice` 恢复看到 `source === "system"` 与原主色 `#1D4ED8`。
- **自动化用例路径**：`apps/server/tests/integration/template-cow.integration.test.ts`
```

### 优先级分级定义

| 优先级 | 定义                                                                                           | 门禁要求                                    |
| :----: | :--------------------------------------------------------------------------------------------- | :------------------------------------------ |
| **P0** | 核心架构红线与主链路（用户物理隔离、Copy-on-Write、不可变版本、协议校验、XSS 防护、PDF 导出）  | **100% 必须通过**，任何失败均阻断合并与验收 |
| **P1** | 重要功能分支（多标签 AND/OR 筛选、自定义 4 种模块渲染、基础信息同步策略、版本 Diff、中英切换） | **100% 必须通过**                           |
| **P2** | 边界与体验细节（超长文本分页、空模块隐藏、浏览器打印兜底提示、极端参数校验）                   | 随版本补齐，不允许已知回归                  |

---

## 4. 代码级测试文件编写规范

### 4.1 文件命名规则

- 单元测试：`<domain>.unit.test.ts`
- 服务端集成测试：`<domain>.integration.test.ts`
- 前端组件测试：`<ComponentName>.comp.test.tsx`
- 端到端测试：`<journey>.e2e.spec.ts`

### 4.2 标准代码结构（强制 AAA 模式 + TC-ID 标注）

所有测试块必须采用 **Arrange（准备）/ Act（执行）/ Assert（断言）** 三段式结构，并在 `it` / `test` 标题开头以 `[TC-XXX-YYY-NNN]` 关联用例编号：

```ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';

describe('Template Copy-on-Write Isolation', () => {
  let ctx: TestServerContext;

  beforeEach(async () => {
    // 强制使用独立临时目录，严禁写入仓库根目录 data/
    ctx = await createIsolatedTestServer();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it('[TC-TPL-INT-001] overrides preset template only in current user DB without mutating system DB', async () => {
    // Arrange
    await ctx.createUser('alice', 'Alice');
    await ctx.createUser('bob', 'Bob');
    const original = await ctx.getTemplate('alice', 'tech-modern-clean');
    const modified = structuredClone(original.definition);
    modified.tokens.colors.primary = '#DC2626';

    // Act
    const updateRes = await ctx.app.inject({
      method: 'PUT',
      url: '/api/v1/templates/tech-modern-clean',
      headers: { 'x-user-id': 'alice' },
      payload: { definition: modified },
    });

    // Assert
    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.json().data.source).toBe('user-override');

    const bobTpl = await ctx.getTemplate('bob', 'tech-modern-clean');
    expect(bobTpl.source).toBe('system');
    expect(bobTpl.definition.tokens.colors.primary).toBe('#1D4ED8');
  });
});
```

---

## 5. 测试环境隔离与数据清洁铁律

1. **禁止污染仓库根目录 `data/`**：所有集成测试与 E2E 测试必须通过 `DATA_DIR=$(mktemp -d)`（Node 中使用 `fs.mkdtempSync(path.join(os.tmpdir(), 'pr-test-'))`）创建独立临时数据目录，并在 `afterEach` / `afterAll` 中先关闭全部 SQLite 连接再彻底删除临时目录。
2. **严禁测试依赖外网**：PDF 导出与渲染测试必须离线可跑（不请求外网字体或外部图片 URL）。
3. **时间与随机性可控**：涉及时间戳排序或版本哈希对比的测试，应校验结构语义或注入确定性时钟，避免脆弱的毫秒竞态（Flaky Test）。
4. **单测严禁启动真实 HTTP 端口或 Chromium**：只有 `*.integration.test.ts` 与 `*.e2e.spec.ts` 允许操作 SQLite 文件或调用 Playwright。

---

## 6. 覆盖率与质量门禁要求

| 模块                        | 最低行覆盖率（Line Coverage） | 核心必测红线                                                                |
| :-------------------------- | :---------------------------: | :-------------------------------------------------------------------------- |
| `@personal-resume/protocol` |           `>= 85%`            | 100% 覆盖 Schema 正反例、安全 CSS 禁词、4 种自定义模块校验                  |
| `@personal-resume/renderer` |           `>= 85%`            | 100% 覆盖双模式渲染、空模块防御隐藏、XSS 清洗、中英双语格式化               |
| `@personal-resume/server`   |           `>= 80%`            | 100% 覆盖跨用户隔离、防路径穿越、CoW 覆写与重置、不可变快照、PDF 文件头验证 |
| `@personal-resume/web`      | `>= 70%`（核心交互与 Store）  | 覆盖用户切换清空缓存、表单校验、模板筛选、预览沙箱无 `allow-scripts`        |

核心验收用例清单见：[tests/cases/core-acceptance-cases.md](../tests/cases/core-acceptance-cases.md)。
