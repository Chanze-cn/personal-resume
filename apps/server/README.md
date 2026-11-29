# `@personal-resume/server`

基于 Fastify + `better-sqlite3` + Playwright 的本地后端服务。

## 规范依据

- 三库物理隔离、SQL DDL、启动幂等同步与 Copy-on-Write 算法：[../../docs/01-architecture-and-tech-spec.md](../../docs/01-architecture-and-tech-spec.md#3-用户隔离sqlite-分库与-copy-on-write-核心设计)
- RESTful API 完整契约：[../../docs/01-architecture-and-tech-spec.md](../../docs/01-architecture-and-tech-spec.md#4-后端-restful-api-完整契约)
- Playwright PDF 导出管线：[../../docs/01-architecture-and-tech-spec.md](../../docs/01-architecture-and-tech-spec.md#62-后端-playwright-高保真-pdf-导出设计pdfservicets)
- 系统只读种子来源：[../../seeds/README.md](../../seeds/README.md)

## 运行期数据目录边界（绝对禁止提交 Git）

所有运行期数据默认位于仓库根目录 `data/`（可通过 `DATA_DIR` 环境变量覆盖，默认由 [../../.gitignore](../../.gitignore) 屏蔽）：

- `data/system/system.db` — 启动由 `seeds/` 同步，运行期 `readonly: true`
- `data/users/registry.db` — 本地多用户索引
- `data/users/<user_id>/user.db` — 每用户独立隔离 SQLite 库
- `data/users/<user_id>/assets/` — 每用户独立头像等静态资源

## 可选离线字体

将 WOFF2 文件放入 `apps/server/public/fonts/` 并重启服务。模板字体栈中使用文件名（去除 `.woff2` 后缀）作为字体族名称。预览和 PDF 导出会使用相同的内联字体。
