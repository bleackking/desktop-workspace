/**
 * 回收站过期清理调度器。
 * 按 deleted_at 升序（先入先出）永久删除超过保留天数的条目。
 */
import type { LocalLogger } from '../logging/localLogger'
import type { ItemService } from '../services/itemService'
import type { WindowManager } from '../windows/windowManager'

const TRASH_RETENTION_DAYS = 7
const PURGE_CHECK_INTERVAL_MS = 60 * 60 * 1000

export class TrashPurgeScheduler {
  private timer: ReturnType<typeof setInterval> | undefined

  constructor(
    private readonly itemService: ItemService,
    private readonly windowManager: WindowManager,
    private readonly logger: LocalLogger,
  ) {}

  start() {
    if (this.timer) return
    this.run()
    this.timer = setInterval(() => this.run(), PURGE_CHECK_INTERVAL_MS)
  }

  /** 数据恢复后立即清理已过期条目，避免等待下一轮定时检查。 */
  refresh() {
    this.run()
  }

  stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = undefined
  }

  private run() {
    try {
      const purgedIds = this.itemService.purgeExpiredTrash(TRASH_RETENTION_DAYS)
      if (!purgedIds.length) return

      purgedIds.forEach((itemId) => this.windowManager.broadcastItemRemoved(itemId))
      this.logger.info('trash.purge.completed', { purgedCount: purgedIds.length })
    } catch (error) {
      this.logger.error('trash.purge.failed', error)
    }
  }
}
