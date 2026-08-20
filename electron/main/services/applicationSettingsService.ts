/** 负责应用设置持久化、登录项与全局快捷键注册。 */
import { app, globalShortcut } from 'electron'
import {
  createDefaultDesktopPetSettings,
  normalizeDesktopPetSettings,
  type DesktopPetWindowState,
} from '@shared/desktopPet'
import {
  createDefaultScreenshotPreferences,
  type ScreenshotAnnotationTool,
  type ScreenshotPreferences,
} from '@shared/screenshot'
import {
  reminderSoundVoices,
  type ApplicationSettings,
  type QuickCaptureDraft,
  type ReminderSoundVoice,
  type ShortcutRegistrationStatus,
  type UpdateApplicationSettingsInput,
} from '@shared/settings'
import {
  createDefaultThemePreferences,
  type ThemeBackground,
  type ThemeBackgroundData,
  type ThemeBackgroundMime,
  type ThemePreferences,
} from '@shared/theme'
import { normalizeThemePreferences, themePreferencesSchema } from '@shared/themeValidation'
import type { LocalLogger } from '../logging/localLogger'
import { SettingRepository } from '../repositories/settingRepository'

const KEYS = {
  application: 'application',
  background: 'theme-background',
  main: 'main-window',
  petWindow: 'desktop-pet-window',
  capture: 'quick-capture-draft',
  closeHint: 'close-to-tray-hint-shown',
} as const

const EMPTY_QUICK_CAPTURE_DRAFT: QuickCaptureDraft = {
  content: '',
  type: 'note',
  categoryId: null,
  tagIds: [],
}

export interface MainWindowState {
  x: number
  y: number
  width: number
  height: number
  isMaximized: boolean
}

interface StoredBackground {
  mime: ThemeBackgroundMime
  data: string
  updatedAt: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isAppearanceMode(value: unknown): value is ThemePreferences['appearanceMode'] {
  return value === 'system' || value === 'light' || value === 'dark'
}

function isReminderSoundVoice(value: unknown): value is ReminderSoundVoice {
  return reminderSoundVoices.includes(value as ReminderSoundVoice)
}

function isScreenshotAnnotationTool(value: unknown): value is ScreenshotAnnotationTool {
  return [
    'select',
    'rectangle',
    'circle',
    'arrow',
    'line',
    'pen',
    'text',
    'mosaic',
    'serial',
  ].includes(String(value))
}

function resolveLegacyTheme(value: Record<string, unknown>): ThemePreferences {
  const parsed = normalizeThemePreferences(value.themePreferences)
  if (parsed) return parsed

  const preferences = isRecord(value.themePreferences) ? value.themePreferences : null
  const appearanceMode =
    preferences && isAppearanceMode(preferences.appearanceMode)
      ? preferences.appearanceMode
      : isAppearanceMode(value.theme)
        ? value.theme
        : 'system'
  const schemes = Array.isArray(preferences?.customSchemes) ? preferences.customSchemes : []
  const activeScheme = schemes.find(
    (scheme) => isRecord(scheme) && scheme.id === preferences?.activeSchemeId,
  )
  const variantKey = appearanceMode === 'dark' ? 'dark' : 'light'
  const variant =
    isRecord(activeScheme) && isRecord(activeScheme[variantKey])
      ? activeScheme[variantKey]
      : null
  const colors = isRecord(variant?.colors) ? variant.colors : null
  const shape = isRecord(variant?.shape) ? variant.shape : null

  return {
    ...createDefaultThemePreferences(appearanceMode),
    fontSize:
      typeof shape?.fontSize === 'number'
        ? Math.min(20, Math.max(12, shape.fontSize))
        : 14,
    textColor:
      typeof colors?.text === 'string' && /^#[0-9a-f]{6}$/i.test(colors.text)
        ? colors.text
        : null,
    accentColor:
      typeof colors?.primary === 'string' && /^#[0-9a-f]{6}$/i.test(colors.primary)
        ? colors.primary
        : null,
  }
}

function resolveStoredBackground(value: unknown): StoredBackground | null {
  if (
    !isRecord(value) ||
    typeof value.data !== 'string' ||
    !Number.isInteger(value.updatedAt) ||
    !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(String(value.mime))
  ) {
    return null
  }

  return {
    mime: value.mime as ThemeBackgroundMime,
    data: value.data,
    updatedAt: value.updatedAt as number,
  }
}

function resolveScreenshotPreferences(
  value: unknown,
  defaults: ScreenshotPreferences,
): ScreenshotPreferences {
  if (!isRecord(value)) return defaults

  return {
    shortcutEnabled:
      typeof value.shortcutEnabled === 'boolean'
        ? value.shortcutEnabled
        : defaults.shortcutEnabled,
    shortcut:
      typeof value.shortcut === 'string' && value.shortcut.trim()
        ? value.shortcut.trim()
        : defaults.shortcut,
    autoCopy: typeof value.autoCopy === 'boolean' ? value.autoCopy : defaults.autoCopy,
    playSound: typeof value.playSound === 'boolean' ? value.playSound : defaults.playSound,
    showSelectionSize:
      typeof value.showSelectionSize === 'boolean'
        ? value.showSelectionSize
        : defaults.showSelectionSize,
    magnifierEnabled:
      typeof value.magnifierEnabled === 'boolean'
        ? value.magnifierEnabled
        : defaults.magnifierEnabled,
    saveFormat: value.saveFormat === 'jpeg' ? 'jpeg' : 'png',
    jpegQuality:
      Number.isInteger(value.jpegQuality) && Number(value.jpegQuality) >= 50 &&
      Number(value.jpegQuality) <= 100
        ? Number(value.jpegQuality)
        : defaults.jpegQuality,
    annotationColor:
      typeof value.annotationColor === 'string' && /^#[0-9a-f]{6}$/i.test(value.annotationColor)
        ? value.annotationColor
        : defaults.annotationColor,
    annotationStrokeWidth:
      Number.isFinite(value.annotationStrokeWidth) && Number(value.annotationStrokeWidth) >= 1 &&
      Number(value.annotationStrokeWidth) <= 16
        ? Number(value.annotationStrokeWidth)
        : defaults.annotationStrokeWidth,
    annotationFontSize:
      Number.isFinite(value.annotationFontSize) && Number(value.annotationFontSize) >= 12 &&
      Number(value.annotationFontSize) <= 72
        ? Number(value.annotationFontSize)
        : defaults.annotationFontSize,
    rememberLastTool:
      typeof value.rememberLastTool === 'boolean'
        ? value.rememberLastTool
        : defaults.rememberLastTool,
    lastAnnotationTool: isScreenshotAnnotationTool(value.lastAnnotationTool)
      ? value.lastAnnotationTool
      : defaults.lastAnnotationTool,
    hidePinToolbar:
      typeof value.hidePinToolbar === 'boolean'
        ? value.hidePinToolbar
        : defaults.hidePinToolbar,
    pinOpacity:
      typeof value.pinOpacity === 'number' && value.pinOpacity >= 0.4 && value.pinOpacity <= 1
        ? value.pinOpacity
        : defaults.pinOpacity,
  }
}

export class ApplicationSettingsService {
  private activeQuickCaptureShortcut = ''
  private activeScreenshotShortcut = ''
  private quickCaptureShortcutStatus: ShortcutRegistrationStatus
  private screenshotShortcutStatus: ShortcutRegistrationStatus

  constructor(
    private readonly repository: SettingRepository,
    private readonly defaultQuickCaptureShortcut: string,
    private readonly defaultScreenshotShortcut: string,
    private readonly toggleQuickCapture: () => void,
    private readonly startScreenshot: () => void,
    private readonly logger?: LocalLogger,
    private readonly confirmBeforeCloseByDefault = true,
  ) {
    this.quickCaptureShortcutStatus = this.createPendingShortcutStatus(
      defaultQuickCaptureShortcut,
    )
    this.screenshotShortcutStatus = this.createPendingShortcutStatus(defaultScreenshotShortcut)
  }

  initializeShortcuts() {
    this.unregisterShortcut('quick-capture')
    this.unregisterShortcut('screenshot')
    const settings = this.getApplicationSettings()
    this.registerShortcut('quick-capture', settings.quickCaptureShortcut)
    if (settings.screenshotPreferences.shortcutEnabled) {
      this.registerShortcut('screenshot', settings.screenshotPreferences.shortcut)
    } else {
      this.screenshotShortcutStatus = {
        accelerator: settings.screenshotPreferences.shortcut,
        registered: false,
        errorMessage: '截图快捷键已关闭。',
      }
    }
  }

  /** 启动时将系统登录项与设置对齐，避免用户手动改过系统设置后两边不一致。 */
  initializeLaunchAtLogin() {
    this.applyLaunchAtLogin(this.getApplicationSettings().launchAtLogin)
  }

  dispose() {
    this.unregisterShortcut('quick-capture')
    this.unregisterShortcut('screenshot')
  }

  getApplicationSettings(): ApplicationSettings {
    const screenshotDefaults = createDefaultScreenshotPreferences(
      this.defaultScreenshotShortcut,
    )
    const defaults: ApplicationSettings = {
      themePreferences: createDefaultThemePreferences(),
      translucentSidebar: false,
      quickCaptureShortcut: this.defaultQuickCaptureShortcut,
      launchAtLogin: true,
      closeBehavior: 'tray',
      confirmBeforeClose: this.confirmBeforeCloseByDefault,
      happyWorkEffectsEnabled: false,
      notificationSound: true,
      notificationSoundVoice: 'female-1',
      missedReminderPolicy: 'last-24-hours',
      automaticBackupEnabled: false,
      automaticBackupFrequency: null,
      automaticBackupRetention: null,
      screenshotPreferences: screenshotDefaults,
      desktopPet: createDefaultDesktopPetSettings(),
    }
    const stored = this.repository.get(KEYS.application)
    if (!isRecord(stored)) return defaults

    return {
      themePreferences: resolveLegacyTheme(stored),
      translucentSidebar:
        typeof stored.translucentSidebar === 'boolean'
          ? stored.translucentSidebar
          : defaults.translucentSidebar,
      quickCaptureShortcut:
        typeof stored.quickCaptureShortcut === 'string' && stored.quickCaptureShortcut.trim()
          ? stored.quickCaptureShortcut
          : defaults.quickCaptureShortcut,
      launchAtLogin:
        typeof stored.launchAtLogin === 'boolean'
          ? stored.launchAtLogin
          : defaults.launchAtLogin,
      closeBehavior:
        stored.closeBehavior === 'quit' || stored.closeBehavior === 'tray'
          ? stored.closeBehavior
          : defaults.closeBehavior,
      confirmBeforeClose:
        typeof stored.confirmBeforeClose === 'boolean'
          ? stored.confirmBeforeClose
          : defaults.confirmBeforeClose,
      happyWorkEffectsEnabled:
        typeof stored.happyWorkEffectsEnabled === 'boolean'
          ? stored.happyWorkEffectsEnabled
          : defaults.happyWorkEffectsEnabled,
      notificationSound:
        typeof stored.notificationSound === 'boolean'
          ? stored.notificationSound
          : defaults.notificationSound,
      notificationSoundVoice: isReminderSoundVoice(stored.notificationSoundVoice)
        ? stored.notificationSoundVoice
        : defaults.notificationSoundVoice,
      missedReminderPolicy:
        stored.missedReminderPolicy === 'all' ||
        stored.missedReminderPolicy === 'ignore' ||
        stored.missedReminderPolicy === 'last-24-hours'
          ? stored.missedReminderPolicy
          : defaults.missedReminderPolicy,
      automaticBackupEnabled:
        typeof stored.automaticBackupEnabled === 'boolean'
          ? stored.automaticBackupEnabled
          : false,
      automaticBackupFrequency:
        stored.automaticBackupFrequency === 'daily' ||
        stored.automaticBackupFrequency === 'weekly' ||
        stored.automaticBackupFrequency === 'monthly'
          ? stored.automaticBackupFrequency
          : null,
      automaticBackupRetention:
        Number.isInteger(stored.automaticBackupRetention) &&
        Number(stored.automaticBackupRetention) >= 1 &&
        Number(stored.automaticBackupRetention) <= 100
          ? Number(stored.automaticBackupRetention)
          : null,
      screenshotPreferences: resolveScreenshotPreferences(
        stored.screenshotPreferences,
        screenshotDefaults,
      ),
      desktopPet: normalizeDesktopPetSettings(stored.desktopPet, defaults.desktopPet),
    }
  }

  updateApplicationSettings(input: UpdateApplicationSettingsInput): ApplicationSettings {
    const current = this.getApplicationSettings()
    const nextScreenshotPreferences = input.screenshotPreferences
      ? resolveScreenshotPreferences(
          { ...current.screenshotPreferences, ...input.screenshotPreferences },
          current.screenshotPreferences,
        )
      : current.screenshotPreferences
    const nextDesktopPet = input.desktopPet
      ? normalizeDesktopPetSettings(
          { ...current.desktopPet, ...input.desktopPet },
          current.desktopPet,
        )
      : current.desktopPet
    const next: ApplicationSettings = {
      ...current,
      ...input,
      themePreferences: input.themePreferences
        ? themePreferencesSchema.parse(input.themePreferences)
        : current.themePreferences,
      screenshotPreferences: nextScreenshotPreferences,
      desktopPet: nextDesktopPet,
    }

    if (
      next.automaticBackupEnabled &&
      (!next.automaticBackupFrequency || !next.automaticBackupRetention)
    ) {
      throw new Error('启用自动备份前必须配置频率与保留份数。')
    }

    if (
      input.screenshotPreferences &&
      !nextScreenshotPreferences.shortcutEnabled &&
      current.screenshotPreferences.shortcutEnabled
    ) {
      this.unregisterShortcut('screenshot')
      this.screenshotShortcutStatus = {
        accelerator: nextScreenshotPreferences.shortcut,
        registered: false,
        errorMessage: '截图快捷键已关闭。',
      }
    }

    const quickCaptureShortcut = input.quickCaptureShortcut?.trim()
    if (
      quickCaptureShortcut &&
      (quickCaptureShortcut !== current.quickCaptureShortcut ||
        !this.quickCaptureShortcutStatus.registered)
    ) {
      next.quickCaptureShortcut = this.registerShortcut('quick-capture', quickCaptureShortcut)
        ? quickCaptureShortcut
        : current.quickCaptureShortcut
    }

    if (input.screenshotPreferences && nextScreenshotPreferences.shortcutEnabled) {
      const shouldRegister =
        !current.screenshotPreferences.shortcutEnabled ||
        nextScreenshotPreferences.shortcut !== current.screenshotPreferences.shortcut ||
        !this.screenshotShortcutStatus.registered
      if (
        shouldRegister &&
        !this.registerShortcut('screenshot', nextScreenshotPreferences.shortcut)
      ) {
        next.screenshotPreferences = current.screenshotPreferences
      }
    }

    if (
      typeof input.launchAtLogin === 'boolean' &&
      input.launchAtLogin !== current.launchAtLogin
    ) {
      this.applyLaunchAtLogin(input.launchAtLogin)
    }

    this.repository.set(KEYS.application, next)
    return next
  }

  getThemeBackground(updatedAt: number): ThemeBackgroundData | null {
    const value = resolveStoredBackground(this.repository.get(KEYS.background))
    if (!value || value.updatedAt !== updatedAt) return null
    return {
      dataUrl: `data:${value.mime};base64,${value.data}`,
      updatedAt,
    }
  }

  saveThemeBackground(
    fileName: string,
    mime: ThemeBackgroundMime,
    bytes: Uint8Array,
  ): ThemeBackground {
    const updatedAt = Date.now()
    const background = { fileName, mime, updatedAt }
    this.repository.set(KEYS.background, {
      mime,
      data: Buffer.from(bytes).toString('base64'),
      updatedAt,
    } satisfies StoredBackground)
    this.updateApplicationSettings({
      themePreferences: {
        ...this.getApplicationSettings().themePreferences,
        background,
      },
    })
    return background
  }

  removeThemeBackground() {
    this.repository.delete(KEYS.background)
    this.updateApplicationSettings({
      themePreferences: {
        ...this.getApplicationSettings().themePreferences,
        background: null,
      },
    })
  }

  getShortcutStatus() {
    return { ...this.quickCaptureShortcutStatus }
  }

  getScreenshotShortcutStatus() {
    return { ...this.screenshotShortcutStatus }
  }

  getMainWindowState(): MainWindowState | null {
    const value = this.repository.get(KEYS.main)
    return isRecord(value) &&
      Number.isInteger(value.x) &&
      Number.isInteger(value.y) &&
      Number.isInteger(value.width) &&
      Number.isInteger(value.height) &&
      typeof value.isMaximized === 'boolean'
      ? (value as unknown as MainWindowState)
      : null
  }

  saveMainWindowState(state: MainWindowState) {
    this.repository.set(KEYS.main, state)
  }

  getDesktopPetWindowState(): DesktopPetWindowState | null {
    const value = this.repository.get(KEYS.petWindow)
    if (
      !isRecord(value) ||
      !Number.isInteger(value.x) ||
      !Number.isInteger(value.y) ||
      (value.displayId !== null && typeof value.displayId !== 'string')
    ) {
      return null
    }
    return {
      x: Number(value.x),
      y: Number(value.y),
      displayId: value.displayId as string | null,
    }
  }

  /** 宠物坐标仅由主进程在拖动结束后写入，防止渲染层保存任意屏幕位置。 */
  saveDesktopPetWindowState(state: DesktopPetWindowState) {
    this.repository.set(KEYS.petWindow, state)
  }

  getQuickCaptureDraft(): QuickCaptureDraft {
    const value = this.repository.get(KEYS.capture)
    if (!isRecord(value)) return { ...EMPTY_QUICK_CAPTURE_DRAFT }
    return {
      content: typeof value.content === 'string' ? value.content : '',
      type: value.type === 'todo' ? 'todo' : 'note',
      categoryId: typeof value.categoryId === 'string' ? value.categoryId : null,
      tagIds: Array.isArray(value.tagIds)
        ? value.tagIds.filter((id): id is string => typeof id === 'string')
        : [],
    }
  }

  saveQuickCaptureDraft(draft: QuickCaptureDraft) {
    this.repository.set(KEYS.capture, draft)
  }

  hasShownCloseToTrayHint() {
    return this.repository.get(KEYS.closeHint) === true
  }

  markCloseToTrayHintShown() {
    this.repository.set(KEYS.closeHint, true)
  }

  private createPendingShortcutStatus(accelerator: string): ShortcutRegistrationStatus {
    return {
      accelerator,
      registered: false,
      errorMessage: '全局快捷键尚未初始化。',
    }
  }

  private applyLaunchAtLogin(enabled: boolean) {
    // 开发模式下登录项会指向 electron.exe，因此只在正式安装包中应用。
    if (!app.isPackaged) return
    try {
      app.setLoginItemSettings({ openAtLogin: enabled })
    } catch (error) {
      this.logger?.error('launch-at-login.apply.failed', error, { enabled })
    }
  }

  private unregisterShortcut(type: 'quick-capture' | 'screenshot') {
    const accelerator =
      type === 'quick-capture'
        ? this.activeQuickCaptureShortcut
        : this.activeScreenshotShortcut
    if (accelerator) globalShortcut.unregister(accelerator)
    if (type === 'quick-capture') this.activeQuickCaptureShortcut = ''
    else this.activeScreenshotShortcut = ''
  }

  private registerShortcut(type: 'quick-capture' | 'screenshot', accelerator: string) {
    const activeShortcut =
      type === 'quick-capture'
        ? this.activeQuickCaptureShortcut
        : this.activeScreenshotShortcut
    const conflictingShortcut =
      type === 'quick-capture'
        ? this.activeScreenshotShortcut
        : this.activeQuickCaptureShortcut
    const callback = type === 'quick-capture' ? this.toggleQuickCapture : this.startScreenshot

    if (accelerator === activeShortcut && globalShortcut.isRegistered(accelerator)) {
      this.updateShortcutStatus(type, accelerator, true, '')
      return true
    }
    if (accelerator === conflictingShortcut) {
      this.updateShortcutFailure(
        type,
        accelerator,
        activeShortcut,
        '该快捷键已被桌面工作台的其他功能使用，请更换后重试。',
      )
      return false
    }

    try {
      if (!globalShortcut.register(accelerator, callback)) {
        this.updateShortcutFailure(
          type,
          accelerator,
          activeShortcut,
          '快捷键已被其他应用占用，请更换后重试。',
        )
        return false
      }
      if (activeShortcut) globalShortcut.unregister(activeShortcut)
      if (type === 'quick-capture') this.activeQuickCaptureShortcut = accelerator
      else this.activeScreenshotShortcut = accelerator
      this.updateShortcutStatus(type, accelerator, true, '')
      return true
    } catch (error) {
      this.updateShortcutFailure(
        type,
        accelerator,
        activeShortcut,
        '快捷键格式无效，请使用 Control、Alt、Shift 与字母或功能键组合。',
      )
      this.logger?.error(`${type}.shortcut.registration.failed`, error, { accelerator })
      return false
    }
  }

  private updateShortcutStatus(
    type: 'quick-capture' | 'screenshot',
    accelerator: string,
    registered: boolean,
    errorMessage: string,
  ) {
    const status = { accelerator, registered, errorMessage }
    if (type === 'quick-capture') this.quickCaptureShortcutStatus = status
    else this.screenshotShortcutStatus = status
  }

  private updateShortcutFailure(
    type: 'quick-capture' | 'screenshot',
    attemptedAccelerator: string,
    activeAccelerator: string,
    errorMessage: string,
  ) {
    const activeStillRegistered =
      Boolean(activeAccelerator) && globalShortcut.isRegistered(activeAccelerator)
    this.updateShortcutStatus(
      type,
      activeStillRegistered ? activeAccelerator : attemptedAccelerator,
      activeStillRegistered,
      errorMessage,
    )
  }
}
