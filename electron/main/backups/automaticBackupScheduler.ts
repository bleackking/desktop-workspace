/**
 * 自动备份调度器。
 * 用户明确启用并配置频率与保留份数后，按最近一次自动备份时间决定是否生成新快照。
 */
import { addDays, addMonths, addWeeks } from 'date-fns'
import type { AutomaticBackupFrequency } from '../../../shared/settings'
import type { LocalLogger } from '../logging/localLogger'
import type { ApplicationSettingsService } from '../services/applicationSettingsService'
import type { DataSafetyService } from './dataSafetyService'

const BACKUP_CHECK_INTERVAL_MS = 30 * 60 * 1000

export class AutomaticBackupScheduler {
  private timer: ReturnType<typeof setInterval> | undefined

  constructor(
    private readonly dataSafetyService: DataSafetyService,
    private readonly settingsService: ApplicationSettingsService,
    private readonly logger: LocalLogger,
  ) {}

  start() {
    if (this.timer) return
    this.runIfDue()
    this.timer = setInterval(() => this.runIfDue(), BACKUP_CHECK_INTERVAL_MS)
  }

  refresh() {
    this.runIfDue()
  }

  stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = undefined
  }

  private runIfDue() {
    const settings = this.settingsService.getApplicationSettings()
    const frequency = settings.automaticBackupFrequency
    const retention = settings.automaticBackupRetention
    if (!settings.automaticBackupEnabled || !frequency || !retention) return

    const latestAt = this.dataSafetyService.getStatus().recentAutomaticBackupAt
    if (latestAt && !this.isDue(new Date(latestAt), frequency)) return

    try {
      this.dataSafetyService.createAutomaticBackup(retention)
    } catch (error) {
      this.logger.error('backup.automatic.failed', error, {
        frequency,
        retention,
      })
    }
  }

  private isDue(latestAt: Date, frequency: AutomaticBackupFrequency, now = new Date()) {
    const nextAt =
      frequency === 'daily'
        ? addDays(latestAt, 1)
        : frequency === 'weekly'
          ? addWeeks(latestAt, 1)
          : addMonths(latestAt, 1)
    return now.getTime() >= nextAt.getTime()
  }
}
