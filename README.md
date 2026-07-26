# Desktop Workspace

Desktop Workspace 是一款本地优先的 Electron 桌面工作台，用于记录笔记与待办、创建中文自然语言提醒，并把重要内容固定为桌面便签。

当前版本：`1.1.0`（Milestone 5，等待目标环境验收）。

## 1.1.0 增强能力

- 每日、每周、每月周期提醒，以及暂停、恢复和停止重复。
- 基于 SQLite FTS5 的全文搜索、命中高亮和搜索快捷键。
- 安全 Markdown 预览、单条导出与批量导出。
- 可配置频率与保留份数的本地自动备份。
- 桌面便签透明度、主题和极简模式。

## 技术栈

- Electron、Vue 3、TypeScript、Vite
- Antdv Next
- Pinia
- SQLite（better-sqlite3）
- Vitest

## 常用命令

```bash
pnpm install
pnpm dev
pnpm test
pnpm electron:build:win
```

## 数据安全与发布文档

- [隐私说明](docs/privacy.md)
- [数据备份与恢复指南](docs/backup-and-recovery.md)
- [升级与回滚说明](docs/upgrade-and-rollback.md)
- [macOS 使用与发布说明](docs/macos.md)
- [已知问题](docs/known-issues.md)
- [1.1.0 发布说明](docs/release-notes/1.1.0.md)
- [Milestone 5 验收记录](docs/validation/milestone-5.md)
