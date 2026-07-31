/**
 * 类型化应用设置服务。
 * 负责设置默认值、持久化与全局快捷键注册，其他模块不直接使用设置键。
 */
import { globalShortcut } from 'electron'
import type {
  ApplicationSettings,
  QuickCaptureDraft,
  ShortcutRegistrationStatus,
  UpdateApplicationSettingsInput,
} from '@shared/settings'
import {
  BUILT_IN_THEME_SCHEMES,
  DEFAULT_THEME_SCHEME_ID,
  createDefaultThemePreferences,
  type ThemeAppearanceMode,
  type ThemePreferences,
} from '@shared/theme'
import { themePreferencesSchema } from '@shared/themeValidation'
import type { LocalLogger } from '../logging/localLogger'
import { SettingRepository } from '../repositories/settingRepository'

const SETTING_KEYS = {
  application: 'application',
  mainWindow: 'main-window',
  quickCaptureDraft: 'quick-capture-draft',
  closeToTrayHintShown: 'close-to-tray-hint-shown',
} as const

export interface MainWindowState {
  x: number
  y: number
  width: number
  height: number
  isMaximized: boolean
}

const EMPTY_CAPTURE_DRAFT: QuickCaptureDraft = {
  content: '',
  type: 'note',
  categoryId: null,
  tagIds: [],
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isThemeAppearanceMode(value: unknown): value is ThemeAppearanceMode {
  return value === 'system' || value === 'light' || value === 'dark'
}

/** 兼容读取旧版 theme 字段，无效主题只回退当前选择，不删除其他有效设置。 */
function readThemePreferences(stored: Record<string, unknown>): ThemePreferences {
  const legacyMode = isThemeAppearanceMode(stored.theme) ? stored.theme : 'system'
  const parsedPreferences = themePreferencesSchema.safeParse(stored.themePreferences)
  if (!parsedPreferences.success) return createDefaultThemePreferences(legacyMode)

  const preferences = parsedPreferences.data
  const availableIds = new Set([
    ...BUILT_IN_THEME_SCHEMES.map((scheme) => scheme.id),
    ...preferences.customSchemes.map((scheme) => scheme.id),
  ])
  return availableIds.has(preferences.activeSchemeId)
    ? preferences
    : { ...preferences, activeSchemeId: DEFAULT_THEME_SCHEME_ID }
}

/** 持久化前再次确认主题引用有效，避免非 IPC 调用写入悬空方案。 */
function validateThemePreferences(preferences: ThemePreferences) {
  const parsedPreferences = themePreferencesSchema.parse(preferences)
  const availableIds = new Set([
    ...BUILT_IN_THEME_SCHEMES.map((scheme) => scheme.id),
    ...parsedPreferences.customSchemes.map((scheme) => scheme.id),
  ])
  if (!availableIds.has(parsedPreferences.activeSchemeId)) {
    throw new Error('当前主题方案不存在，请重新选择。')
  }
  return parsedPreferences
}

export class ApplicationSettingsService {
  private activeShortcut = ''
  private shortcutStatus: ShortcutRegistrationStatus

  constructor(
    private readonly repository: SettingRepository,
    private readonly defaultShortcut: string,
    private readonly toggleQuickCapture: () => void,
    private readonly logger?: LocalLogger,
    private readonly confirmBeforeCloseByDefault = true,
  ) {
    this.shortcutStatus = {
      accelerator: defaultShortcut,
      registered: false,
      errorMessage: '',
    }
  }

  initializeShortcut() {
    this.registerShortcut(this.getApplicationSettings().quickCaptureShortcut)
  }

  dispose() {
    if (this.activeShortcut) globalShortcut.unregister(this.activeShortcut)
    this.activeShortcut = ''
  }

  getApplicationSettings(): ApplicationSettings {
    const stored = this.repository.get(SETTING_KEYS.application)
    const defaults: ApplicationSettings = {
      themePreferences: createDefaultThemePreferences(),
      translucentSidebar: false,
      quickCaptureShortcut: this.defaultShortcut,
      closeBehavior: 'tray',
      confirmBeforeClose: this.confirmBeforeCloseByDefault,
      notificationSound: true,
      missedReminderPolicy: 'last-24-hours',
      automaticBackupEnabled: false,
      automaticBackupFrequency: null,
      automaticBackupRetention: null,
    }
    if (!isRecord(stored)) return defaults

    return {
      themePreferences: readThemePreferences(stored),

      translucentSidebar:
        typeof stored.translucentSidebar === 'boolean'
          ? stored.translucentSidebar
          : defaults.translucentSidebar,
      quickCaptureShortcut:
        typeof stored.quickCaptureShortcut === 'string' && stored.quickCaptureShortcut.trim()
          ? stored.quickCaptureShortcut
          : defaults.quickCaptureShortcut,
      closeBehavior:
        stored.closeBehavior === 'tray' || stored.closeBehavior === 'quit'
          ? stored.closeBehavior
          : defaults.closeBehavior,
      confirmBeforeClose:
        typeof stored.confirmBeforeClose === 'boolean'
          ? stored.confirmBeforeClose
          : defaults.confirmBeforeClose,
      notificationSound:
        typeof stored.notificationSound === 'boolean'
          ? stored.notificationSound
          : defaults.notificationSound,
      missedReminderPolicy:
        stored.missedReminderPolicy === 'last-24-hours' ||
        stored.missedReminderPolicy === 'all' ||
        stored.missedReminderPolicy === 'ignore'
          ? stored.missedReminderPolicy
          : defaults.missedReminderPolicy,
      automaticBackupEnabled:
        typeof stored.automaticBackupEnabled === 'boolean'
          ? stored.automaticBackupEnabled
          : defaults.automaticBackupEnabled,
      automaticBackupFrequency:
        stored.automaticBackupFrequency === 'daily' ||
        stored.automaticBackupFrequency === 'weekly' ||
        stored.automaticBackupFrequency === 'monthly'
          ? stored.automaticBackupFrequency
          : defaults.automaticBackupFrequency,
      automaticBackupRetention:
        Number.isInteger(stored.automaticBackupRetention) &&
        Number(stored.automaticBackupRetention) >= 1 &&
        Number(stored.automaticBackupRetention) <= 100
          ? Number(stored.automaticBackupRetention)
          : defaults.automaticBackupRetention,
    }
  }

  updateApplicationSettings(input: UpdateApplicationSettingsInput): ApplicationSettings {
    const current = this.getApplicationSettings()
    const requestedShortcut = input.quickCaptureShortcut?.trim()
    const nextSettings = {
      ...current,
      ...input,
      themePreferences: input.themePreferences
        ? validateThemePreferences(input.themePreferences)
        : current.themePreferences,
    }

    if (
      nextSettings.automaticBackupEnabled &&
      (!nextSettings.automaticBackupFrequency || !nextSettings.automaticBackupRetention)
    ) {
      throw new Error('启用自动备份前必须配置频率与保留份数。')
    }

    if (requestedShortcut) {
      const needsRegistration =
        requestedShortcut !== current.quickCaptureShortcut || !this.shortcutStatus.registered
      if (needsRegistration) {
        const shortcutUpdated = this.registerShortcut(requestedShortcut)
        nextSettings.quickCaptureShortcut = shortcutUpdated
          ? requestedShortcut
          : current.quickCaptureShortcut
      }
    }

    this.repository.set(SETTING_KEYS.application, nextSettings)
    return nextSettings
  }

  getShortcutStatus(): ShortcutRegistrationStatus {
    return { ...this.shortcutStatus }
  }

  getMainWindowState(): MainWindowState | null {
    const stored = this.repository.get(SETTING_KEYS.mainWindow)
    if (
      !isRecord(stored) ||
      !Number.isInteger(stored.x) ||
      !Number.isInteger(stored.y) ||
      !Number.isInteger(stored.width) ||
      !Number.isInteger(stored.height) ||
      typeof stored.isMaximized !== 'boolean'
    ) {
      return null
    }
    return stored as unknown as MainWindowState
  }

  saveMainWindowState(state: MainWindowState) {
    this.repository.set(SETTING_KEYS.mainWindow, state)
  }

  getQuickCaptureDraft(): QuickCaptureDraft {
    const stored = this.repository.get(SETTING_KEYS.quickCaptureDraft)
    if (!isRecord(stored)) return { ...EMPTY_CAPTURE_DRAFT }
    return {
      content: typeof stored.content === 'string' ? stored.content : '',
      type: stored.type === 'todo' ? 'todo' : 'note',
      categoryId: typeof stored.categoryId === 'string' ? stored.categoryId : null,
      tagIds: Array.isArray(stored.tagIds)
        ? stored.tagIds.filter((tagId): tagId is string => typeof tagId === 'string')
        : [],
    }
  }

  saveQuickCaptureDraft(draft: QuickCaptureDraft) {
    this.repository.set(SETTING_KEYS.quickCaptureDraft, draft)
  }

  hasShownCloseToTrayHint(): boolean {
    return this.repository.get(SETTING_KEYS.closeToTrayHintShown) === true
  }

  markCloseToTrayHintShown() {
    this.repository.set(SETTING_KEYS.closeToTrayHintShown, true)
  }

  private registerShortcut(accelerator: string): boolean {
    if (accelerator === this.activeShortcut && globalShortcut.isRegistered(accelerator)) {
      this.shortcutStatus = { accelerator, registered: true, errorMessage: '' }
      this.logger?.info('shortcut.registration.completed', {
        accelerator,
        reused: true,
      })
      return true
    }

    try {
      const registered = globalShortcut.register(accelerator, this.toggleQuickCapture)
      if (!registered) {
        this.shortcutStatus = {
          accelerator,
          registered: false,
          errorMessage: '快捷键已被其他应用占用，请更换后重试。',
        }
        this.logger?.warn('shortcut.registration.conflict', {
          accelerator,
        })
        return false
      }

      if (this.activeShortcut) globalShortcut.unregister(this.activeShortcut)
      this.activeShortcut = accelerator
      this.shortcutStatus = { accelerator, registered: true, errorMessage: '' }
      this.logger?.info('shortcut.registration.completed', {
        accelerator,
        reused: false,
      })
      return true
    } catch (error) {
      this.shortcutStatus = {
        accelerator,
        registered: false,
        errorMessage: '快捷键格式无效，请使用 Control、Alt、Shift 与字母或功能键组合。',
      }
      this.logger?.error('shortcut.registration.failed', error, {
        accelerator,
      })
      return false
    }
  }
}
