/**
 * 每条目独立的防抖自动保存队列。
 * 队列保留未成功写入的补丁，避免快速切换条目时旧请求覆盖新草稿。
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
    const queue = queues.get(itemId) ?? { patch: {}, revision: item.revision, timer: undefined, isRunning: false }
    queue.patch = { ...queue.patch, ...patch }
    queues.set(itemId, queue)
    saveStates[itemId] = 'saving'
    if (queue.timer) clearTimeout(queue.timer)
    queue.timer = setTimeout(() => persist(itemId), 600)
  }

  async function persist(itemId: string) {
    const queue = queues.get(itemId)
    if (!queue || queue.isRunning || !Object.keys(queue.patch).length) return
    queue.timer = undefined
    queue.isRunning = true
    const patch = queue.patch
    queue.patch = {}

    try {
      const savedItem = await window.desktopWorkspace.items.update(itemId, { ...patch, expectedRevision: queue.revision })
      queue.revision = savedItem.revision
      options.replaceSaved(savedItem)
      saveStates[itemId] = 'saved'
    } catch {
      // 写入失败保留补丁，供用户重试而不丢失编辑内容。
      queue.patch = { ...patch, ...queue.patch }
      saveStates[itemId] = 'failed'
    } finally {
      queue.isRunning = false
      if (Object.keys(queue.patch).length && saveStates[itemId] !== 'failed') {
        queue.timer = setTimeout(() => persist(itemId), 600)
      }
    }
  }

  function retry(itemId: string) {
    const queue = queues.get(itemId)
    if (!queue || !Object.keys(queue.patch).length) return
    saveStates[itemId] = 'saving'
    void persist(itemId)
  }

  return { saveStates, schedule, retry }
}
