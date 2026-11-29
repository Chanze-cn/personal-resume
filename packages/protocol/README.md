# `@personal-resume/protocol`

前后端与渲染器共享的**唯一协议事实源（Single Source of Truth）**。

## 规范依据

- 简历数据协议规范：[../../docs/02-resume-data-protocol.md](../../docs/02-resume-data-protocol.md)
- 模板协议标准规范：[../../docs/03-template-protocol-standard.md](../../docs/03-template-protocol-standard.md)
- 简历数据 JSON Schema：[../../schemas/resume-data.v1.schema.json](../../schemas/resume-data.v1.schema.json)
- 模板协议 JSON Schema：[../../schemas/template-protocol.v1.schema.json](../../schemas/template-protocol.v1.schema.json)

## 规划源码模块（待 Phase 1 实现）

- `src/resume-schema.ts` — 简历数据 Zod Schema 与 TypeScript 类型导出
- `src/template-schema.ts` — 双模式模板协议 Zod Schema 与 TypeScript 类型导出
- `src/tag-schema.ts` — 岗位/风格/阶段三维标签类型与校验
- `src/i18n-labels.ts` — 中英默认区块标题与字段标签字典
- `src/validators.ts` — 模板安全 CSS/HTML 预检与结构化错误格式化
- `src/index.ts` — 统一导出入口
