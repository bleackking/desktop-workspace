/** 负责设置持久化与快捷键注册，主题背景二进制单独保存。 */
import { app, globalShortcut } from 'electron'
import type { ApplicationSettings, QuickCaptureDraft, ShortcutRegistrationStatus, UpdateApplicationSettingsInput } from '@shared/settings'
import { createDefaultThemePreferences, type ThemeBackground, type ThemeBackgroundData, type ThemeBackgroundMime, type ThemePreferences } from '@shared/theme'
import { normalizeThemePreferences, themePreferencesSchema } from '@shared/themeValidation'
import type { LocalLogger } from '../logging/localLogger'
import { SettingRepository } from '../repositories/settingRepository'

const KEYS={ application:'application', background:'theme-background', main:'main-window', capture:'quick-capture-draft', closeHint:'close-to-tray-hint-shown' } as const
const EMPTY:QuickCaptureDraft={ content:'', type:'note', categoryId:null, tagIds:[] }
export interface MainWindowState { x:number; y:number; width:number; height:number; isMaximized:boolean }
interface StoredBackground { mime:ThemeBackgroundMime; data:string; updatedAt:number }
function record(value:unknown):value is Record<string,unknown>{ return typeof value==='object'&&value!==null&&!Array.isArray(value) }
function mode(value:unknown):value is ThemePreferences['appearanceMode']{ return value==='system'||value==='light'||value==='dark' }
function legacyTheme(value:Record<string,unknown>):ThemePreferences{
  const parsed=normalizeThemePreferences(value.themePreferences)
  if(parsed)return parsed
  const preferences=record(value.themePreferences)?value.themePreferences:null
  const appearanceMode=preferences&&mode(preferences.appearanceMode)?preferences.appearanceMode:mode(value.theme)?value.theme:'system'
  const schemes=Array.isArray(preferences?.customSchemes)?preferences.customSchemes:[]
  const active=schemes.find((scheme)=>record(scheme)&&scheme.id===preferences?.activeSchemeId)
  const variant=record(active)&&record(active[appearanceMode==='dark'?'dark':'light'])?active[appearanceMode==='dark'?'dark':'light']:null
  const colors=record(variant?.colors)?variant.colors:null
  const shape=record(variant?.shape)?variant.shape:null
  return { ...createDefaultThemePreferences(appearanceMode), fontSize:typeof shape?.fontSize==='number'?Math.min(20,Math.max(12,shape.fontSize)):14, textColor:typeof colors?.text==='string'&&/^#[0-9a-f]{6}$/i.test(colors.text)?colors.text:null, accentColor:typeof colors?.primary==='string'&&/^#[0-9a-f]{6}$/i.test(colors.primary)?colors.primary:null }
}
function storedBackground(value:unknown):StoredBackground|null{
  if(!record(value)||typeof value.data!=='string'||!Number.isInteger(value.updatedAt)||!['image/jpeg','image/png','image/webp','image/gif'].includes(String(value.mime)))return null
  return { mime:value.mime as ThemeBackgroundMime,data:value.data,updatedAt:value.updatedAt }
}
export class ApplicationSettingsService {
  private activeShortcut=''
  private shortcutStatus:ShortcutRegistrationStatus
  constructor(private readonly repository:SettingRepository,private readonly defaultShortcut:string,private readonly toggleQuickCapture:()=>void,private readonly logger?:LocalLogger,private readonly confirmBeforeCloseByDefault=true){ this.shortcutStatus={ accelerator:defaultShortcut,registered:false,errorMessage:'' } }
  initializeShortcut(){ this.registerShortcut(this.getApplicationSettings().quickCaptureShortcut) }
  /** 启动时将系统登录项与设置对齐，避免用户手动改过系统设置后两边不一致。 */
  initializeLaunchAtLogin(){ this.applyLaunchAtLogin(this.getApplicationSettings().launchAtLogin) }
  private applyLaunchAtLogin(enabled:boolean){
    // 开发模式下登录项会指向 electron.exe 而不是应用本体，因此仅打包后生效。
    if(!app.isPackaged)return
    try{ app.setLoginItemSettings({ openAtLogin:enabled }) }catch(error){ this.logger?.error('launch-at-login.apply.failed',error,{ enabled }) }
  }
  dispose(){ if(this.activeShortcut)globalShortcut.unregister(this.activeShortcut);this.activeShortcut='' }
  getApplicationSettings():ApplicationSettings{
    const defaults:ApplicationSettings={ themePreferences:createDefaultThemePreferences(),translucentSidebar:false,quickCaptureShortcut:this.defaultShortcut,launchAtLogin:true,closeBehavior:'tray',confirmBeforeClose:this.confirmBeforeCloseByDefault,happyWorkEffectsEnabled:false,notificationSound:true,missedReminderPolicy:'last-24-hours',automaticBackupEnabled:false,automaticBackupFrequency:null,automaticBackupRetention:null }
    const stored=this.repository.get(KEYS.application);if(!record(stored))return defaults
    return { themePreferences:legacyTheme(stored),translucentSidebar:typeof stored.translucentSidebar==='boolean'?stored.translucentSidebar:defaults.translucentSidebar,quickCaptureShortcut:typeof stored.quickCaptureShortcut==='string'&&stored.quickCaptureShortcut.trim()?stored.quickCaptureShortcut:defaults.quickCaptureShortcut,launchAtLogin:typeof stored.launchAtLogin==='boolean'?stored.launchAtLogin:defaults.launchAtLogin,closeBehavior:stored.closeBehavior==='quit'||stored.closeBehavior==='tray'?stored.closeBehavior:defaults.closeBehavior,confirmBeforeClose:typeof stored.confirmBeforeClose==='boolean'?stored.confirmBeforeClose:defaults.confirmBeforeClose,happyWorkEffectsEnabled:typeof stored.happyWorkEffectsEnabled==='boolean'?stored.happyWorkEffectsEnabled:defaults.happyWorkEffectsEnabled,notificationSound:typeof stored.notificationSound==='boolean'?stored.notificationSound:defaults.notificationSound,missedReminderPolicy:stored.missedReminderPolicy==='all'||stored.missedReminderPolicy==='ignore'||stored.missedReminderPolicy==='last-24-hours'?stored.missedReminderPolicy:defaults.missedReminderPolicy,automaticBackupEnabled:typeof stored.automaticBackupEnabled==='boolean'?stored.automaticBackupEnabled:false,automaticBackupFrequency:stored.automaticBackupFrequency==='daily'||stored.automaticBackupFrequency==='weekly'||stored.automaticBackupFrequency==='monthly'?stored.automaticBackupFrequency:null,automaticBackupRetention:Number.isInteger(stored.automaticBackupRetention)&&Number(stored.automaticBackupRetention)>=1&&Number(stored.automaticBackupRetention)<=100?Number(stored.automaticBackupRetention):null }
  }
  updateApplicationSettings(input:UpdateApplicationSettingsInput):ApplicationSettings{
    const current=this.getApplicationSettings();const shortcut=input.quickCaptureShortcut?.trim()
    const next:ApplicationSettings={ ...current,...input,themePreferences:input.themePreferences?themePreferencesSchema.parse(input.themePreferences):current.themePreferences }
    if(next.automaticBackupEnabled&&(!next.automaticBackupFrequency||!next.automaticBackupRetention))throw new Error('启用自动备份前必须配置频率与保留份数。')
    if(shortcut&&(shortcut!==current.quickCaptureShortcut||!this.shortcutStatus.registered))next.quickCaptureShortcut=this.registerShortcut(shortcut)?shortcut:current.quickCaptureShortcut
    if(typeof input.launchAtLogin==='boolean'&&input.launchAtLogin!==current.launchAtLogin)this.applyLaunchAtLogin(input.launchAtLogin)
    this.repository.set(KEYS.application,next);return next
  }
  getThemeBackground(updatedAt:number):ThemeBackgroundData|null{const value=storedBackground(this.repository.get(KEYS.background));if(!value||value.updatedAt!==updatedAt)return null;try{return { dataUrl:`data:${value.mime};base64,${value.data}`,updatedAt }}catch{return null}}
  saveThemeBackground(fileName:string,mime:ThemeBackgroundMime,bytes:Uint8Array):ThemeBackground{const updatedAt=Date.now();const background={ fileName,mime,updatedAt };this.repository.set(KEYS.background,{ mime,data:Buffer.from(bytes).toString('base64'),updatedAt } satisfies StoredBackground);this.updateApplicationSettings({ themePreferences:{ ...this.getApplicationSettings().themePreferences,background } });return background}
  removeThemeBackground(){this.repository.delete(KEYS.background);this.updateApplicationSettings({ themePreferences:{ ...this.getApplicationSettings().themePreferences,background:null } })}
  getShortcutStatus(){return { ...this.shortcutStatus }}
  getMainWindowState():MainWindowState|null{const value=this.repository.get(KEYS.main);return record(value)&&Number.isInteger(value.x)&&Number.isInteger(value.y)&&Number.isInteger(value.width)&&Number.isInteger(value.height)&&typeof value.isMaximized==='boolean'?value as unknown as MainWindowState:null}
  saveMainWindowState(state:MainWindowState){this.repository.set(KEYS.main,state)}
  getQuickCaptureDraft():QuickCaptureDraft{const value=this.repository.get(KEYS.capture);return record(value)?{ content:typeof value.content==='string'?value.content:'',type:value.type==='todo'?'todo':'note',categoryId:typeof value.categoryId==='string'?value.categoryId:null,tagIds:Array.isArray(value.tagIds)?value.tagIds.filter((id):id is string=>typeof id==='string'):[] }:{ ...EMPTY }}
  saveQuickCaptureDraft(draft:QuickCaptureDraft){this.repository.set(KEYS.capture,draft)}
  hasShownCloseToTrayHint(){return this.repository.get(KEYS.closeHint)===true}
  markCloseToTrayHintShown(){this.repository.set(KEYS.closeHint,true)}
  private registerShortcut(accelerator:string){if(accelerator===this.activeShortcut&&globalShortcut.isRegistered(accelerator)){this.shortcutStatus={ accelerator,registered:true,errorMessage:'' };return true}try{if(!globalShortcut.register(accelerator,this.toggleQuickCapture)){this.shortcutStatus={ accelerator,registered:false,errorMessage:'快捷键已被其他应用占用，请更换后重试。' };return false}if(this.activeShortcut)globalShortcut.unregister(this.activeShortcut);this.activeShortcut=accelerator;this.shortcutStatus={ accelerator,registered:true,errorMessage:'' };return true}catch(error){this.shortcutStatus={ accelerator,registered:false,errorMessage:'快捷键格式无效，请使用 Control、Alt、Shift 与字母或功能键组合。' };this.logger?.error('shortcut.registration.failed',error,{ accelerator });return false}}
}