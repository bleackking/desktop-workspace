# Desktop Workspace 开发指南

本文面向维护 Desktop Workspace `1.5.0` 的开发者。

## 环境准备

项目使用 `pnpm` 管理依赖。请安装与当前 Electron、Vite 和 TypeScript 依赖兼容的 Node.js 版本，并以仓库中的 `pnpm-lock.yaml` 为准安装依赖。

```bash
pnpm install
pnpm dev
```

SQLite 由 `better-sqlite3` 提供原生模块。如果切换 Node.js、Electron 或系统架构后出现 ABI 不匹配，可执行：

```bash
pnpm rebuild:native
```

## 命令

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动 Vite 开发服务与 Electron |
| `pnpm test` | 以单次模式运行 Vitest |
| `pnpm build` | 执行 TypeScript 检查并生成生产构建 |
| `pnpm preview` | 预览 Vite 构建结果 |
| `pnpm electron:build` | 生成当前平台安装包 |
| `pnpm electron:build:win` | 生成 Windows NSIS 安装包，不发布 |
| `pnpm electron:build:mac` | 生成 macOS x64、arm64 的 DMG 与 ZIP，不发布 |
| `pnpm rebuild:native` | 按 Electron 版本重建原生依赖 |

构建产物默认位于 `dist/`、`dist-electron/` 和 `release/`。这些目录不是业务源码入口。

## 目录结构

```text
.
├─ electron/              Electron 主进程、预加载脚本与桌面服务
│  └─ main/               IPC、数据库、提醒、更新、窗口与日志等能力
├─ shared/                主进程、预加载和渲染进程共享的类型与契约
├─ src/                   Vue 渲染进程
│  ├─ composables/        自动保存等可复用交互逻辑
│  ├─ stores/             Pinia 状态与数据装载
│  └─ views/              桌面工作台及其组件
├─ docs/                  用户、开发、发布、隐私与验收文档
├─ build/                 安装包图标等构建资源
└─ .github/               桌面安装包与更新产物发布流程
```

## 进程边界

### 主进程

主进程负责所有具备系统权限的能力：

- SQLite 连接、迁移、全文索引和事务。
- 提醒调度、自定义提醒浮窗与全局快捷键。
- 主窗口、提醒浮窗、便签窗口、托盘、程序坞和应用菜单。
- 文件选择、目录打开、备份恢复、数据目录迁移和诊断日志。
- 正式安装包的版本检查、下载与安装。

### 预加载脚本

`electron/preload.ts` 通过 `contextBridge` 暴露受限 API。新增桌面能力时，应先在 `shared/` 定义输入、输出和事件类型，再在主进程注册处理器，最后通过预加载脚本提供给渲染进程。

### 渲染进程

`src/` 只负责界面状态与交互，不直接访问 Node.js、SQLite 或任意文件路径。跨进程错误应转换为稳定、可理解的界面文案，不向用户暴露内部堆栈。

## 主题与语义 Token

主题仅持久化外观模式、Ink/Comic 风格、基础字号、文字色、强调色和背景图元数据。默认明暗色板保持在共享主题契约中；渲染进程通过主题适配器将用户偏好派生为 Antdv Next Token 与 `--dw-*` 语义变量。

背景图由主进程通过受限 IPC 选择、验证并保存为本地设置数据。渲染进程只能按版本读取图片字节，不能取得文件路径；背景图数据会进入完整备份并随数据目录迁移。桌面便签继续保持独立配色，不继承全局背景图。

不支持任意 CSS、主题方案导入导出、远程背景资源或逐个修改组件库内部 Token。组件仍应使用 `src/styles/tokens.css` 中的语义变量，不得新增普通界面色值。
## 数据与迁移

- SQLite 数据库结构由迁移管理，当前结构版本为 `7`。
- 数据库迁移在业务窗口创建前执行，并在升级前生成 `before-migration-*.db` 快照。
- 恢复只接受与当前数据库结构版本完全一致的 Desktop Workspace JSON 备份。
- 更改数据目录时，数据库通过 SQLite 在线备份迁移；原目录不会自动删除。
- 不要绕过服务层直接写表，也不要把 WAL、SHM 或数据库文件当作普通配置文件复制。

修改数据结构时，需要同步更新：

1. 数据库迁移与结构版本。
2. `shared/` 中的输入输出类型及校验规则。
3. 完整备份的导出、预览、恢复和兼容性说明。
4. 搜索索引或提醒调度等派生数据。
5. 升级、回滚、已知问题与发布说明。

## 条目自动保存

条目编辑由 `useItemAutoSave` 管理独立保存队列。正文与常规字段、分类与标签元数据采用不同节流策略；便签打开、窗口关闭等关键动作前应先刷新待保存内容。

处理多窗口数据变化时，应继续通过既有 IPC 事件同步 Store，避免组件直接维护第二份持久化状态。

## 安全约束

- Markdown 预览禁用原始 HTML，并限制外部链接协议。
- 日志和诊断导出不得记录标题、正文、标签、快速记录草稿或完整提醒原文。
- 提醒标题只通过类型化 IPC 传入对应浮窗，不得写入窗口地址、技术日志或诊断信息。
- 更新检查只在打包应用中启用；用户确认下载后，下载完成会静默安装并重启应用。
- 备份、恢复、迁移与更新失败时，应优先保留原数据并提供可重试路径。
- 新增 IPC 时必须限制参数形状和文件系统访问范围。

## 发布

版本号位于 `package.json`。安装包使用 electron-builder 生成，文件名遵循：

```text
Desktop-Workspace-{version}-{os}-{arch}.{ext}
```

`.github/workflows/build-desktop.yml` 负责构建、校验并发布更新产物。Windows 与 macOS 使用各自的通用更新地址；发布流程必须确保版本元数据和所有安装文件完整后，才允许进入更新通道。

发布前应同步：

- `docs/release-notes/<version>.md` 中的当前版本说明；该文件是应用更新弹窗和 GitHub Release 的唯一日志来源。
- `docs/known-issues.md` 的适用版本和限制。
- 涉及数据或网络行为时的隐私、备份、升级和回滚文档。

版本说明面向最终用户，只记录用户可感知的新功能、体验优化、问题修复、安全性变化和兼容性说明；不要写入构建流程、发布校验、代码结构、状态监听顺序等内部实现细节。

`README.md` 只介绍项目能力和使用入口，不再维护版本更新内容。构建脚本会按 `package.json` 的版本号读取对应日志；文件缺失或内容为空时，安装包发布会直接停止。
