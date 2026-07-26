# ADR-0001：本地数据使用 better-sqlite3

- 状态：已采纳
- 日期：2026-07-23

## 决策

桌面工作台在主进程使用 `better-sqlite3` 访问本地 SQLite 数据库，数据库文件位于 Electron `userData/database` 目录。启动时启用 WAL、外键约束和版本化迁移。

## 原因

MVP 需要可靠的本地持久化、事务、迁移和备份能力。`better-sqlite3` 提供同步且稳定的主进程数据库访问模型，能够避免渲染进程持有数据库连接。

## 后果

该依赖包含原生模块，开发与打包环境必须执行原生构建；Electron Builder 需解包 `.node` 文件。Milestone 0 的开发、打包和安装后读写验证必须分别在目标 Windows、Intel Mac 与 Apple Silicon Mac 环境中完成。
