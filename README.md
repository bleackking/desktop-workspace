# Desktop Workspace

Desktop Workspace（桌面工作台）是一款本地优先的 Electron 桌面应用，用于集中管理笔记、待办、提醒与桌面便签。业务数据默认保存在本机，不依赖账号或云同步即可使用。

当前版本：`1.3.7`。

## 功能概览

- 统一的三栏工作台：通过“今天、全部、最近、收藏、归档”和分类快速定位内容。
- 笔记与待办：标题、正文、类型、分类和标签自动保存，待办可直接标记完成。
- 全文搜索：使用 SQLite FTS5 检索标题与正文，并展示命中高亮；按 `Ctrl/Cmd + K` 可快速聚焦搜索框。
- 提醒：支持中文自然语言解析、手动选择时间、稍后提醒，以及每日、每周、每月重复规则。
- 桌面便签：将当前条目打开为独立便签窗口，并保留窗口位置、主题、透明度与极简模式状态。
- Markdown：安全预览当前内容，支持单条导出和全部条目批量导出。
- 数据安全：支持完整 JSON 备份、自动备份、恢复前快照、数据目录迁移与脱敏诊断日志。
- 应用更新：正式安装包会定期检查新版本，由用户确认后下载并安装；开发模式不会检查更新。
- 跨平台桌面能力：支持 Windows 托盘、macOS 程序坞与菜单栏、系统通知及可配置全局快速记录快捷键。

## 最近更新

### 1.3.7 更新发布链路

- Windows 与 macOS 正式安装包改为从专用更新服务获取版本信息和安装文件。
- 继续保持“用户确认后下载、下载完成后手动安装”的更新策略。
- 完善发布产物命名、完整性校验和下载状态处理，避免不完整版本进入更新通道。

### 1.3.0 数据目录迁移

- 可在“设置 → 数据与安全”中选择新的本地数据目录。
- 数据库、日志、恢复快照和自动备份会迁移到新目录；原目录保留用于人工回退。

### 1.2.0 编辑体验优化

- 优化输入焦点、编辑区、标签操作与自动保存节流策略。
- 统一标题栏、删除确认和编辑器的视觉反馈。

## 快速开始

```bash
pnpm install
pnpm dev
```

开发模式会启动 Vite 与 Electron。首次运行时，应用会在 Electron 的 `userData` 目录创建本地数据库和相关目录。

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `pnpm dev` | 启动开发模式 |
| `pnpm test` | 运行 Vitest 测试 |
| `pnpm build` | 执行类型检查并生成生产构建 |
| `pnpm electron:build:win` | 生成 Windows 安装包，不发布 |
| `pnpm electron:build:mac` | 生成 macOS x64 与 arm64 安装包，不发布 |
| `pnpm rebuild:native` | 重建 Electron 原生依赖 |

## 技术栈

- Electron、Vue 3、TypeScript、Vite
- Antdv Next、Pinia、Vue Router
- SQLite（better-sqlite3、FTS5）
- Vitest
- electron-builder、electron-updater

## 文档

### 使用与数据

- [用户使用指南](docs/user-guide.md)
- [数据备份与恢复指南](docs/backup-and-recovery.md)
- [隐私说明](docs/privacy.md)
- [升级与回滚说明](docs/upgrade-and-rollback.md)
- [macOS 使用与发布说明](docs/macos.md)
- [已知问题](docs/known-issues.md)

### 开发与发布

- [开发指南](docs/development.md)
- [架构决策记录](docs/adr)
- [1.3.7 发布说明](docs/release-notes/1.3.7.md)
- [1.3.0 发布说明](docs/release-notes/1.3.0.md)
- [1.2.0 发布说明](docs/release-notes/1.2.0.md)
- [历史发布说明](docs/release-notes)
- [验收记录](docs/validation)
