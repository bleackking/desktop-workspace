# Desktop Workspace

Desktop Workspace 是一款本地优先的 Electron 桌面工作台，用于记录笔记与待办、创建中文自然语言提醒，并把重要内容固定为桌面便签。

当前版本：`1.2.0`（编辑体验与交互优化）。

## 1.2.0 编辑体验与交互优化

- 优化输入控件的焦点反馈，统一使用组件库原生交互效果。
- 调整页面滚动条显示策略与视觉样式，减少界面干扰。
- 改进标签操作和自动保存的节流策略，减少编辑过程中的卡顿并提升保存稳定性。
- 优化标题栏文案、删除确认弹窗和编辑区域的视觉体验。
## 1.1.1 体验优化

- 深色模式下提升窗口控制图标的对比度与悬停反馈。
- 标题栏品牌文案支持“桌面工作台 / 你的专属桌面助手”纵向轮播。
- 快捷键输入改为键盘录制，按下新组合后自动注册并即时反馈结果。
- 条目编辑器采用 underlined 标题输入，重新设计操作栏、正文、整理信息与提醒区域。
- 编辑器新样式统一使用主题语义色，同时适配浅色与深色模式。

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
- [1.2.0 发布说明](docs/release-notes/1.2.0.md)
- [1.1.1 发布说明](docs/release-notes/1.1.1.md)
- [1.1.0 发布说明](docs/release-notes/1.1.0.md)
- [Milestone 5 验收记录](docs/validation/milestone-5.md)
