/**
 * 桌面应用更新服务。
 * 从公开更新仓库获取已发布版本；更新包仅在用户确认后下载，避免干扰正在进行的本地工作。
 */
import { app } from 'electron'
import { autoUpdater, type ProgressInfo, type UpdateInfo } from 'electron-updater'
import type { ApplicationUpdateStatus } from '@shared/ipc'
import type { LocalLogger } from '../logging/localLogger'

const UPDATE_CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000

/** 只提取目标新版本的更新日志，避免跨多个历史版本累计展示。 */
function resolveTargetReleaseNotes(updateInfo: UpdateInfo) {
  if (typeof updateInfo.releaseNotes === 'string') {
    return updateInfo.releaseNotes.trim() || undefined
  }

  const targetReleaseNotes = updateInfo.releaseNotes?.find(
    (releaseNote) => releaseNote.version === updateInfo.version,
  )?.note
  return targetReleaseNotes?.trim() || undefined
}

export class ApplicationUpdateService {
  private updateCheckTimer: ReturnType<typeof setInterval> | undefined
  private status: ApplicationUpdateStatus = {
    phase: 'idle',
    currentVersion: app.getVersion(),
  }

  private readonly logger: LocalLogger
  private readonly onStatusChanged: (status: ApplicationUpdateStatus) => void
  private readonly prepareForInstallation: () => void

  constructor(
    logger: LocalLogger,
    onStatusChanged: (status: ApplicationUpdateStatus) => void,
    prepareForInstallation: () => void,
  ) {
    this.logger = logger
    this.onStatusChanged = onStatusChanged
    this.prepareForInstallation = prepareForInstallation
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

  /** 应用窗口可用后再检查，避免网络问题阻塞本地数据和窗口初始化。 */
  start() {
    if (!app.isPackaged) {
      this.logger.info('application-update.disabled-in-development')
      // 开发环境没有可安装的发布包，显式标记避免界面误显示为正在检查。
      this.updateStatus({
        phase: 'disabled',
        errorMessage: '开发模式不支持检查更新。',
      })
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
    if (
      !app.isPackaged ||
      this.status.phase === 'checking' ||
      this.status.phase === 'downloading'
    ) {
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

    this.updateStatus({
      phase: 'downloading',
      progressPercent: 0,
      transferredBytes: undefined,
      totalBytes: undefined,
      errorMessage: undefined,
    })

    try {
      await autoUpdater.downloadUpdate()
    } catch (error) {
      this.handleUpdateError(error)
    }
    return this.status
  }

  installUpdate() {
    if (this.status.phase !== 'downloaded') return
    this.updateStatus({ phase: 'installing' })
    this.logger.info('application-update.installing', {
      version: this.status.availableVersion,
    })
    // 更新器会先关闭窗口，需提前放行窗口关闭并保存窗口状态。
    this.prepareForInstallation()
    autoUpdater.quitAndInstall(true, true)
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
      releaseNotes: resolveTargetReleaseNotes(updateInfo),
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
      releaseNotes: undefined,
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
        ? '更新包下载失败，请检查网络后重试。'
        : '暂时无法检查更新，请稍后重试。',
    })
  }

  private updateStatus(patch: Partial<ApplicationUpdateStatus>) {
    this.status = { ...this.status, ...patch }
    this.onStatusChanged(this.status)
  }
}
