/**
 * 桌面应用设置的共享模型。
 * 用户可见设置统一通过 SettingService 读写，渲染进程不直接接触设置键名。
 */
import type { ThemeAppearanceMode, ThemePreferences } from './theme'
import type { ScreenshotPreferences } from './screenshot'
import type { DesktopPetSettings } from './desktopPet'

export type ApplicationTheme = ThemeAppearanceMode
export type MainWindowCloseBehavior = 'tray' | 'quit'
export type MissedReminderPolicy = 'last-24-hours' | 'all' | 'ignore'
export type AutomaticBackupFrequency = 'daily' | 'weekly' | 'monthly'
export const reminderSoundVoices = ['female-1', 'female-2', 'male-1', 'male-2'] as const
export type ReminderSoundVoice = (typeof reminderSoundVoices)[number]

export interface ApplicationSettings {
  themePreferences: ThemePreferences
  translucentSidebar: boolean
  quickCaptureShortcut: string
  launchAtLogin: boolean
  closeBehavior: MainWindowCloseBehavior
  confirmBeforeClose: boolean
  /** 开启后，点击按钮播放快乐工作弹跳与彩色粒子特效。 */
  happyWorkEffectsEnabled: boolean
  notificationSound: boolean
  /** 提醒弹窗使用的内置语音。 */
  notificationSoundVoice: ReminderSoundVoice
  missedReminderPolicy: MissedReminderPolicy
  automaticBackupEnabled: boolean
  automaticBackupFrequency: AutomaticBackupFrequency | null
  automaticBackupRetention: number | null
  screenshotPreferences: ScreenshotPreferences
  desktopPet: DesktopPetSettings
}

export interface UpdateApplicationSettingsInput
  extends Omit<Partial<ApplicationSettings>, 'desktopPet'> {
  desktopPet?: Partial<DesktopPetSettings>
}

export interface ShortcutRegistrationStatus {
  accelerator: string
  registered: boolean
  errorMessage: string
}

export interface ApplicationSettingsSnapshot {
  settings: ApplicationSettings
  shortcut: ShortcutRegistrationStatus
  screenshotShortcut: ShortcutRegistrationStatus
  notificationAvailable: boolean
  applicationVersion: string
  databasePath: string
}

export interface QuickCaptureDraft {
  content: string
  type: 'note' | 'todo'
  categoryId: string | null
  tagIds: string[]
}
