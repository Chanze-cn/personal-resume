# `seeds/` — 系统只读初始化种子目录（提交 Git）

本目录存放所有**允许提交 Git 且运行期禁止用户编辑**的系统初始化数据。
后端服务启动时会读取 [manifest.json](./manifest.json)，经 `@personal-resume/protocol` 严格校验后幂等同步至运行期只读数据库 `data/system/system.db`。

## 规范依据

- 标签体系与 6 套预置模板视觉蓝图：[../docs/04-preset-templates-and-tags-spec.md](../docs/04-preset-templates-and-tags-spec.md)
- 模板协议标准：[../docs/03-template-protocol-standard.md](../docs/03-template-protocol-standard.md)
- 数据协议标准：[../docs/02-resume-data-protocol.md](../docs/02-resume-data-protocol.md)

## 待 Phase 3 填充的种子文件

- `tags.json` — 三维预置岗位/风格/阶段标签字典
- `demo-profile.zh.json` / `demo-profile.en.json` — 中/英文示范基础信息数据
- `templates/tech-modern-clean.json`
- `templates/tech-sidebar-pro.json`
- `templates/product-executive.json`
- `templates/creative-editorial.json`
- `templates/finance-classic-ats.json`
- `templates/academic-campus-fresh.json`
