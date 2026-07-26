/**
 * 每条目独立的防抖自动保存队列。
 * 队列保留未成功写入的补丁，并可吸收其他窗口广播的新 revision。
 */
import { reactive } from 'vue'
import type { ItemDetail, UpdateItemInput } from '../../shared/items'

export type SaveState = 'idle' | 'saving' | 'saved' | 'failed'

interface SaveQueue {
  patch: UpdateItemInput
  revision: number
  timer: ReturnType<typeof setTimeout> | undefined
  isRunning: boolean
}

export function useItemAutoSave(options: {
  getItem: (itemId: string) => ItemDetail | undefined
  applyDraft: (itemId: string, patch: UpdateItemInput) => void
  replaceSaved: (item: ItemDetail) => void
}) {
  const saveStates = reactive<Record<string, SaveState>>({})
  const queues = new Map<string, SaveQueue>()

  function schedule(itemId: string, patch: UpdateItemInput) {
    const item = options.getItem(itemId)
    if (!item) return
    options.applyDraft(itemId, patch)
    const queue = queues.get(itemId) ?? {
      patch: {},
      revision: item.revision,
      timer: undefined,
      isRunning: false,
    }
    queue.patch = { ...queue.patch, ...patch }
    queues.set(itemId, queue)
    saveStates[itemId] = 'saving'
    if (queue.timer) clearTimeout(queue.timer)
    queue.timer = setTimeout(() => {
      void persist(itemId)
    }, 600)
  }

  async function persist(itemId: string) {
    const queue = queues.get(itemId)
    if (!queue || queue.isRunning || !Object.keys(queue.patch).length) return
    queue.timer = undefined
    queue.isRunning = true
    const patch = queue.patch
    queue.patch = {}

    try {
      const savedItem = await window.desktopWorkspace.items.update(itemId, {
        ...patch,
        expectedRevision: queue.revision,
      })
      queue.revision = savedItem.revision
      options.replaceSaved(savedItem)
      saveStates[itemId] = 'saved'
    } catch {
      // revision 冲突时吸收数据库最新状态，再保留本地补丁供用户重试。
      const latestItem = await window.desktopWorkspace.items.get(itemId).catch(() => null)
      if (latestItem) {
        queue.revision = latestItem.revision
        options.replaceSaved(latestItem)
      }
      queue.patch = { ...patch, ...queue.patch }
      options.applyDraft(itemId, queue.patch)
      saveStates[itemId] = 'failed'
    } finally {
      queue.isRunning = false
      if (Object.keys(queue.patch).length && saveStates[itemId] !== 'failed') {
        queue.timer = setTimeout(() => {
          void persist(itemId)
        }, 600)
      }
    }
  }

  function syncExternal(item: ItemDetail) {
    const queue = queues.get(item.id)
    if (!queue) {
      options.replaceSaved(item)
      return
    }
    queue.revision = item.revision
    options.replaceSaved(item)
    if (Object.keys(queue.patch).length) options.applyDraft(item.id, queue.patch)
  }

  function retry(itemId: string) {
    const queue = queues.get(itemId)
    if (!queue || !Object.keys(queue.patch).length) return
    saveStates[itemId] = 'saving'
    void persist(itemId)
  }

  async function flush(itemId: string) {
    const queue = queues.get(itemId)
    if (queue?.timer) clearTimeout(queue.timer)
    await persist(itemId)
  }

  function dispose() {
    queues.forEach((queue) => {
      if (queue.timer) clearTimeout(queue.timer)
    })
  }

  function reset() {
    dispose()
    queues.clear()
    Object.keys(saveStates).forEach((itemId) => delete saveStates[itemId])
  }

  return { saveStates, schedule, syncExternal, retry, flush, reset, dispose }
}
