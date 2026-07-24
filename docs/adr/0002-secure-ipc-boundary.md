# ADR-0002：渲染进程只通过受限 IPC 访问桌面能力

- 状态：已采纳
- 日期：2026-07-23

## 决策

所有 BrowserWindow 使用 `contextIsolation: true`、`nodeIntegration: false` 和 `sandbox: true`。预加载脚本仅暴露共享 IPC 契约中的类型化 API；主进程在 IPC 入口使用 Zod 校验输入。

## 原因

条目、提醒、数据库和文件系统均属于敏感桌面能力。受限 API 可避免渲染页面获得任意 IPC、SQL 或文件读写权限。

## 后果

新增桌面能力时必须先修改共享契约、运行时校验与主进程处理器，Renderer 不得手写通道名或直接调用 Electron API。
