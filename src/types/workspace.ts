/**
 * 桌面工作台的本地展示数据模型。
 * 当前项目尚未接入持久化服务，任务编辑结果仅用于维持页面内交互状态。
 */
export type TaskKind = 'overdue' | 'today' | 'reminder' | 'recent'

export interface WorkspaceTask {
  id: string
  title: string
  kind: TaskKind
  completed?: boolean
  favorite?: boolean
  pinned?: boolean
  dueText?: string
  content?: string
  tags?: string[]
}
