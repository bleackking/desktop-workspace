/**
 * ?????????
 * ??????????????????????????????????????????
 */
import { app } from 'electron'
import { autoUpdater, type ProgressInfo, type UpdateInfo } from 'electron-updater'
import type { ApplicationUpdateStatus } from '@shared/ipc'
import type { LocalLogger } from '../logging/localLogger'

const UPDATE_CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000

export class ApplicationUpdateService {
  private updateCheckTimer: ReturnType<typeof setInterval> | undefined
  private status: ApplicationUpdateStatus = {
    phase: 'idle',
    currentVersion: app.getVersion(),
  }

  constructor(
    private readonly logger: LocalLogger,
    private readonly onStatusChanged: (status: ApplicationUpdateStatus) => void,
  ) {
    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = false
    autoUpdater.allowPrerelease = false
    autoUpdater.on('checking-for-update', this.handleCheckingForUpdate)
    autoUpdater.on('update-available', this.handleUpdateAvailable)
    autoUpdater.on('update-not-available', this.handleUpdateNotAvailable)
    autoUpdater.on('download-progress', this.handleDownloadProgress)
    autoUpdater.on('update-downloaded', this.handleUpdateDownloaded)
    autoUpdater.on('error', this.handleUpdateError)
  }

  /** ?????????????????????????????? */
  start() {
    if (!app.isPackaged) {
      this.logger.info('application-update.disabled-in-development')
      return
    }

    void this.checkForUpdates()
    this.updateCheckTimer = setInterval(() => {
      void this.checkForUpdates()
    }, UPDATE_CHECK_INTERVAL_MS)
  }

  getStatus() {
    return this.status
  }

  async checkForUpdates() {
    if (!app.isPackaged || this.status.phase === 'checking' || this.status.phase === 'downloading') {
      return this.status
    }

    try {
      await autoUpdater.checkForUpdates()
    } catch (error) {
      this.handleUpdateError(error)
    }
    return this.status
  }

  async downloadUpdate() {
    if (this.status.phase !== 'available') return this.status

    try {
      await autoUpdater.downloadUpdate()
    } catch (error) {
      this.handleUpdateError(error)
    }
    return this.status
  }

  installUpdate() {
    if (this.status.phase !== 'downloaded') return
    autoUpdater.quitAndInstall()
  }

  dispose() {
    if (this.updateCheckTimer) clearInterval(this.updateCheckTimer)
    autoUpdater.removeListener('checking-for-update', this.handleCheckingForUpdate)
    autoUpdater.removeListener('update-available', this.handleUpdateAvailable)
    autoUpdater.removeListener('update-not-available', this.handleUpdateNotAvailable)
    autoUpdater.removeListener('download-progress', this.handleDownloadProgress)
    autoUpdater.removeListener('update-downloaded', this.handleUpdateDownloaded)
    autoUpdater.removeListener('error', this.handleUpdateError)
  }

  private readonly handleCheckingForUpdate = () => {
    this.updateStatus({ phase: 'checking' })
  }

  private readonly handleUpdateAvailable = (updateInfo: UpdateInfo) => {
    this.logger.info('application-update.available', { version: updateInfo.version })
    this.updateStatus({
      phase: 'available',
      availableVersion: updateInfo.version,
      progressPercent: undefined,
      transferredBytes: undefined,
      totalBytes: undefined,
      errorMessage: undefined,
    })
  }

  private readonly handleUpdateNotAvailable = () => {
    this.logger.info('application-update.not-available')
    this.updateStatus({
      phase: 'not-available',
      availableVersion: undefined,
      progressPercent: undefined,
      transferredBytes: undefined,
      totalBytes: undefined,
      errorMessage: undefined,
    })
  }

  private readonly handleDownloadProgress = (progress: ProgressInfo) => {
    this.updateStatus({
      phase: 'downloading',
      progressPercent: Math.min(100, Math.max(0, Number(progress.percent.toFixed(1)))),
      transferredBytes: progress.transferred,
      totalBytes: progress.total,
      errorMessage: undefined,
    })
  }

  private readonly handleUpdateDownloaded = (updateInfo: UpdateInfo) => {
    this.logger.info('application-update.downloaded', { version: updateInfo.version })
    this.updateStatus({
      phase: 'downloaded',
      availableVersion: updateInfo.version,
      progressPercent: 100,
    })
  }

  private readonly handleUpdateError = (error: Error | unknown) => {
    const isDownloading = this.status.phase === 'downloading'
    this.logger.error('application-update.failed', error, { phase: this.status.phase })
    this.updateStatus({
      phase: 'error',
      errorMessage: isDownloading
        ? '?????????????????'
        : '???????????????',
    })
  }

  private updateStatus(patch: Partial<ApplicationUpdateStatus>) {
    this.status = { ...this.status, ...patch }
    this.onStatusChanged(this.status)
  }
}
