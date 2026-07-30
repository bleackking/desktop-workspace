/**
 * 每条目独立的防抖自动保存队列。
 * 队列保留未成功写入的补丁，并可吸收其他窗口广播的新 revision。
 */
import { reactive } from 'vue'
import type { ItemDetail, UpdateItemInput } from '@shared/items'

export type SaveState = 'idle' | 'saving' | 'saved' | 'failed'

/** 延长编辑停顿后的写入间隔，减少连续表单操作造成的频繁持久化。 */
const AUTO_SAVE_DELAY = 1200
/** 分类、标签等连续选择操作需要更长静默期，避免每次点选都触发写入。 */
const METADATA_AUTO_SAVE_DELAY = 3000

interface SaveQueue {
  patch: UpdateItemInput
  revision: number
  timer: ReturnType<typeof setTimeout> | undefined
  isRunning: boolean
  activeSave: Promise<void> | undefined
  delay: number
  retryCount: number
}

export function useItemAutoSave(options: {
  getItem: (itemId: string) => ItemDetail | undefined
  applyDraft: (itemId: string, patch: UpdateItemInput) => void
  replaceSaved: (item: ItemDetail) => void
}) {
  const saveStates = reactive<Record<string, SaveState>>({})
  const queues = new Map<string, SaveQueue>()

  function schedule(itemId: string, patch: UpdateItemInput, delay = AUTO_SAVE_DELAY) {
    const item = options.getItem(itemId)
    if (!item) return
    options.applyDraft(itemId, patch)
    const queue = queues.get(itemId) ?? {
      patch: {},
      revision: item.revision,
      timer: undefined,
      isRunning: false,
      activeSave: undefined,
      delay: AUTO_SAVE_DELAY,
      retryCount: 0,
    }
    queue.patch = { ...queue.patch, ...patch }
    queue.delay = delay
    queues.set(itemId, queue)
    saveStates[itemId] = 'saving'
    if (queue.timer) clearTimeout(queue.timer)
    queue.timer = setTimeout(() => {
      void persist(itemId)
    }, queue.delay)
  }

  async function persist(itemId: string) {
    const queue = queues.get(itemId)
    if (!queue || queue.isRunning || !Object.keys(queue.patch).length) return
    queue.timer = undefined
    queue.isRunning = true
    let resolveActiveSave: () => void = () => undefined
    queue.activeSave = new Promise<void>((resolve) => {
      resolveActiveSave = resolve
    })
    const patch = queue.patch
    queue.patch = {}
    // Electron IPC 无法克隆 Vue 响应式数组，发送前统一转换为普通数组。
    const serializablePatch: UpdateItemInput = patch.tagIds
      ? { ...patch, tagIds: [...patch.tagIds] }
      : patch

    try {
      const savedItem = await window.desktopWorkspace.items.update(itemId, {
        ...serializablePatch,
        expectedRevision: queue.revision,
      })
      queue.revision = savedItem.revision
      queue.retryCount = 0
      options.replaceSaved(savedItem)
      saveStates[itemId] = 'saved'
    } catch {
      // 版本变化时先吸收最新数据，再自动重放一次本地补丁，避免标签操作被短暂冲突打断。
      const latestItem = await window.desktopWorkspace.items.get(itemId).catch(() => null)
      if (latestItem) {
        queue.revision = latestItem.revision
        options.replaceSaved(latestItem)
      }
      queue.patch = { ...patch, ...queue.patch }
      options.applyDraft(itemId, queue.patch)
      if (latestItem && queue.retryCount < 1) {
        queue.retryCount += 1
        saveStates[itemId] = 'saving'
      } else {
        saveStates[itemId] = 'failed'
      }
    } finally {
      queue.isRunning = false
      if (Object.keys(queue.patch).length && saveStates[itemId] !== 'failed') {
        queue.timer = setTimeout(() => {
          void persist(itemId)
        }, queue.delay)
      }
      resolveActiveSave()
      queue.activeSave = undefined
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

  function scheduleMetadata(itemId: string, patch: UpdateItemInput) {
    schedule(itemId, patch, METADATA_AUTO_SAVE_DELAY)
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
    // 已在写入时等待当前请求结束，再提交期间累积的新补丁。
    if (queue?.activeSave) await queue.activeSave
    if (queue?.timer) clearTimeout(queue.timer)
    await persist(itemId)
  }

  async function flushAll() {
    await Promise.all([...queues.keys()].map((itemId) => flush(itemId)))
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

  return {
    saveStates,
    schedule,
    scheduleMetadata,
    syncExternal,
    retry,
    flush,
    flushAll,
    reset,
    dispose,
  }
}
