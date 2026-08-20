<template>
  <main class="settings-panel">
    <aside v-subtle-scrollbar class="settings-groups dw-scrollable">
      <p>设置</p>
      <Button
        type="text"
        :class="{ active: activeGroup === 'general' }"
        @click="handleGroupChange('general')"
      >
        <SettingOutlined />
        常规
      </Button>
      <Button
        type="text"
        :class="{ active: activeGroup === 'appearance' }"
        @click="handleGroupChange('appearance')"
      >
        <SkinOutlined />
        外观
      </Button>
      <Button
        type="text"
        :class="{ active: activeGroup === 'desktop-pet' }"
        @click="handleGroupChange('desktop-pet')"
      >
        <SmileOutlined />
        桌面宠物
      </Button>
      <Button
        type="text"
        :class="{ active: activeGroup === 'screenshot' }"
        @click="handleGroupChange('screenshot')"
      >
        <ScissorOutlined />
        截图
      </Button>
      <Button
        type="text"
        :class="{ active: activeGroup === 'notifications' }"
        @click="handleGroupChange('notifications')"
      >
        <BellOutlined />
        通知与提醒
      </Button>
      <Button type="text" :class="{ active: activeGroup === 'data' }" @click="handleGroupChange('data')">
        <SafetyCertificateOutlined />
        数据与安全
      </Button>
      <Button
        type="text"
        :class="{ active: activeGroup === 'about' }"
        @click="handleGroupChange('about')"
      >
        <InfoCircleOutlined />
        状态与关于
      </Button>
    </aside>

    <section v-subtle-scrollbar class="settings-content dw-scrollable">
      <template v-if="activeGroup === 'general'">
        <header>
          <h1>常规</h1>
          <p>管理主窗口关闭行为、交互反馈与快速记录快捷键。</p>
        </header>

        <div class="setting-card">
          <div>
            <strong>开机自动启动</strong>
            <span>开启该选项时，开机时自动启动桌面工作台。</span>
          </div>
          <Switch
            :checked="settings?.launchAtLogin"
            @change="updateSetting({ launchAtLogin: Boolean($event) })"
          />
        </div>

        <div class="setting-card">
          <div>
            <strong>关闭主窗口时</strong>
            <span>
              {{
                isMacOS
                  ? '点击红色关闭按钮后，应用可继续在程序坞和菜单栏中运行。'
                  : '关闭确认弹窗会默认选中这里设置的操作。'
              }}
            </span>
          </div>
          <Select
            :value="settings?.closeBehavior"
            :options="[
              { value: 'tray', label: keepRunningLabel },
              { value: 'quit', label: '退出应用' },
            ]"
            @change="updateSetting({ closeBehavior: $event as MainWindowCloseBehavior })"
          />
        </div>

        <div class="setting-card">
          <div>
            <strong>关闭前确认</strong>
            <span>
              {{
                isMacOS
                  ? '默认关闭以符合 macOS 习惯；需要时可在关闭窗口前再次询问。'
                  : '关闭主窗口时，询问是退出应用还是最小化到托盘。'
              }}
            </span>
          </div>
          <Switch
            :checked="settings?.confirmBeforeClose"
            @change="updateSetting({ confirmBeforeClose: Boolean($event) })"
          />
        </div>

        <div class="setting-card">
          <div>
            <strong>快乐工作特效</strong>
            <span>开启后，快去发现快乐吧！</span>
          </div>
          <Switch
            :checked="settings?.happyWorkEffectsEnabled"
            @change="updateSetting({ happyWorkEffectsEnabled: Boolean($event) })"
          />
        </div>

        <div class="setting-card shortcut-card">
          <div>
            <strong>快速记录快捷键</strong>
            <span>点击输入框后直接按下新组合，识别成功会立即应用。</span>
          </div>
          <div
            :class="[
              'shortcut-recorder',
              { recording: isRecordingShortcut, saving: isSavingShortcut },
            ]"
          >
            <Input
              :value="shortcutInput"
              readonly
              :placeholder="`例如：${shortcutExample}`"
              aria-label="按键录制输入框"
              @focus="handleShortcutFocus"
              @blur="handleShortcutBlur"
              @keydown="handleShortcutKeydown"
            />
            <span class="recorder-badge">
              {{ isSavingShortcut ? '应用中…' : isRecordingShortcut ? '录制中' : '按键修改' }}
            </span>
          </div>
          <p
            :class="[
              'status-line',
              { error: shortcutCaptureFailed || !snapshot?.shortcut.registered },
            ]"
          >
            {{ shortcutDisplayText }}
          </p>
        </div>
      </template>

      <template v-else-if="activeGroup === 'appearance'">
        <header>
          <h1>外观</h1>
          <p>外观选项会立即保存，并同步到所有非便签窗口。</p>
        </header>

        <ThemeSettings
          v-if="settings"
          :preferences="settings.themePreferences"
          :translucent-sidebar="settings.translucentSidebar"
          :appearance-capabilities="applicationStore.appearanceCapabilities"
          :error-message="applicationStore.settingsError"
          :save-settings="saveThemeSettings"
        />
      </template>

      <template v-else-if="activeGroup === 'desktop-pet'">
        <header>
          <h1>桌面宠物</h1>
          <p>管理原创三花猫的显示方式、交互状态与动作预览。</p>
        </header>

        <DesktopPetSettings />
      </template>

      <template v-else-if="activeGroup === 'screenshot'">
        <header>
          <h1>截图</h1>
          <p>管理截图快捷键、选区辅助、标注样式和桌面贴图。</p>
        </header>

        <ScreenshotSettings />
      </template>

      <template v-else-if="activeGroup === 'notifications'">
        <header>
          <h1>通知与提醒</h1>
          <p>控制提醒浮窗的提示音，以及应用离线期间的错过提醒处理方式。</p>
        </header>

        <Alert
          v-if="snapshot && !snapshot.notificationAvailable"
          type="warning"
          show-icon
          message="当前提醒浮窗不可用"
          description="提醒仍会保留在“今天”页面，请重新启动应用后再试。"
        />

        <div class="setting-card">
          <div>
            <strong>提醒声音</strong>
            <span>开启后，提醒浮窗会播放所选的内置语音。</span>
          </div>
          <Switch
            :checked="settings?.notificationSound"
            @change="updateSetting({ notificationSound: Boolean($event) })"
          />
        </div>

        <div class="setting-card">
          <div>
            <strong>提醒语音</strong>
            <span>选择消息提醒弹窗出现时播放的声音。</span>
          </div>
          <Select
            :value="settings?.notificationSoundVoice"
            :options="notificationSoundVoiceOptions"
            :disabled="!settings?.notificationSound"
            @change="updateSetting({ notificationSoundVoice: $event as ReminderSoundVoice })"
          />
        </div>

        <div class="setting-card">
          <div>
            <strong>错过提醒策略</strong>
            <span>应用再次启动时，决定如何处理已经到期的提醒。</span>
          </div>
          <Select
            :value="settings?.missedReminderPolicy"
            :options="[
              { value: 'last-24-hours', label: '保留最近 24 小时' },
              { value: 'all', label: '保留全部' },
              { value: 'ignore', label: '自动忽略' },
            ]"
            @change="updateSetting({ missedReminderPolicy: $event as MissedReminderPolicy })"
          />
        </div>
      </template>

      <template v-else-if="activeGroup === 'data'">
        <header>
          <h1>数据与安全</h1>
          <p>管理完整本地备份、恢复前快照与脱敏诊断日志。</p>
        </header>

        <DataSafetySettings />
      </template>

      <template v-else>
        <header>
          <h1>状态与关于</h1>
          <p>用于确认桌面能力和本地数据是否正常工作。</p>
        </header>

        <div class="status-grid">
          <div>
            <span>应用版本</span>
            <strong>{{ snapshot?.applicationVersion || '—' }}</strong>
          </div>
          <div>
            <span>数据库版本</span>
            <strong>{{ applicationStore.health?.schemaVersion ?? '—' }}</strong>
          </div>
          <div>
            <span>全局快捷键</span>
            <strong>{{ snapshot?.shortcut.registered ? '正常' : '需要处理' }}</strong>
          </div>
          <div>
            <span>截图快捷键</span>
            <strong>
              {{
                snapshot?.settings.screenshotPreferences.shortcutEnabled
                  ? snapshot?.screenshotShortcut.registered
                    ? '正常'
                    : '需要处理'
                  : '已关闭'
              }}
            </strong>
          </div>
          <div>
            <span>提醒浮窗</span>
            <strong>{{ snapshot?.notificationAvailable ? '可用' : '不可用' }}</strong>
          </div>
        </div>

        <div class="application-update">
          <div>
            <strong>应用更新</strong>
            <span>{{ updateCheckMessage || '检查新版本后，由您决定是否下载和安装。' }}</span>
          </div>
          <Button type="primary" :loading="isCheckingUpdate" @click="handleCheckForUpdates">
            检查更新
          </Button>
        </div>

        <div class="data-path">
          <strong>本地数据库目录</strong>
          <code>{{ snapshot?.databasePath || '正在读取…' }}</code>
          <span>可在“数据与安全”中导出备份、恢复数据或打开目录。</span>
        </div>
      </template>

      <Alert
        v-if="applicationStore.settingsError && activeGroup !== 'appearance'"
        type="error"
        show-icon
        :message="applicationStore.settingsError"
      />
    </section>
  </main>
</template>

<script setup lang="ts">
/**
 * 应用设置页。
 * 所有设置即时写入类型化 SettingService，并展示快捷键与通知能力状态。
 */
import { computed, ref, watch } from 'vue'
import {
  BellOutlined,
  InfoCircleOutlined,
  SafetyCertificateOutlined,
  ScissorOutlined,
  SettingOutlined,
  SkinOutlined,
  SmileOutlined,
} from '@antdv-next/icons'
import { Alert, Button, Input, Select, Switch } from 'antdv-next'
import type {
  MainWindowCloseBehavior,
  MissedReminderPolicy,
  ReminderSoundVoice,
  UpdateApplicationSettingsInput,
} from '@shared/settings'
import { useApplicationStore } from '@/stores/application'
import { formatElectronShortcut, shortcutModifierCodes } from '@/utils/electronShortcut'
import DataSafetySettings from './DataSafetySettings.vue'
import DesktopPetSettings from './DesktopPetSettings.vue'
import ScreenshotSettings from './ScreenshotSettings.vue'
import ThemeSettings from './theme/ThemeSettings.vue'

type SettingsGroup =
  | 'general'
  | 'appearance'
  | 'desktop-pet'
  | 'screenshot'
  | 'notifications'
  | 'data'
  | 'about'

const applicationStore = useApplicationStore()
const isMacOS = window.desktopWorkspace.app.platform === 'macos'
const keepRunningLabel = isMacOS ? '关闭窗口，保留应用运行' : '隐藏到系统托盘'
const shortcutExample = isMacOS ? 'Command+Option+Space' : 'Control+Alt+Space'
const activeGroup = ref<SettingsGroup>('general')
const shortcutInput = ref('')
const isRecordingShortcut = ref(false)
const shortcutCaptureMessage = ref('')
const shortcutCaptureFailed = ref(false)
const shortcutRecordingPrompt = '请直接按下新的快捷键组合'
const notificationSoundVoiceOptions = [
  { value: 'female-1', label: '女声 1' },
  { value: 'female-2', label: '女声 2' },
  { value: 'male-1', label: '男声 1' },
  { value: 'male-2', label: '男声 2' },
] satisfies Array<{ value: ReminderSoundVoice; label: string }>
const isSavingShortcut = ref(false)
const snapshot = computed(() => applicationStore.settingsSnapshot)
const settings = computed(() => snapshot.value?.settings)
const isCheckingUpdate = ref(false)
const updateCheckMessage = ref('')
const shortcutStatusText = computed(() => {
  const status = snapshot.value?.shortcut
  if (!status) return '正在检测快捷键…'
  return status.registered ? `已注册：${status.accelerator}` : status.errorMessage
})

const shortcutDisplayText = computed(() => shortcutCaptureMessage.value || shortcutStatusText.value)
watch(
  () => settings.value?.quickCaptureShortcut,
  (shortcut) => {
    if (shortcut && !isRecordingShortcut.value) shortcutInput.value = shortcut
  },
  { immediate: true },
)

/** 切换设置分组。轻量主题不再保留待确认草稿，因此可直接离开外观页。 */
function handleGroupChange(group: SettingsGroup) {
  activeGroup.value = group
}

/** 供托盘与宠物入口直接定位到对应设置分组。 */
function openGroup(group: SettingsGroup) {
  activeGroup.value = group
}

async function updateSetting(input: UpdateApplicationSettingsInput) {
  try {
    return await applicationStore.updateSettings(input)
  } catch {
    // Store 已保存统一错误文案，设置项保留当前输入供用户重试。
    return undefined
  }
}

/** 将主题编辑器的保存结果转换为明确状态，失败时由编辑器保留本地草稿。 */
async function saveThemeSettings(input: UpdateApplicationSettingsInput) {
  return Boolean(await updateSetting(input))
}

async function handleCheckForUpdates() {
  isCheckingUpdate.value = true
  updateCheckMessage.value = ''
  try {
    const status = await window.desktopWorkspace.app.checkForUpdates()
    updateCheckMessage.value =
      status.phase === 'disabled'
        ? '开发模式不支持检查更新。'
        : status.phase === 'not-available'
        ? '当前已是最新版本。'
        : status.phase === 'error'
          ? status.errorMessage || '暂时无法检查更新，请稍后重试。'
          : status.phase === 'available'
            ? `发现新版本 v${status.availableVersion}，请在更新弹窗中确认下载。`
            : '正在检查更新…'
  } finally {
    isCheckingUpdate.value = false
  }
}

async function handleShortcutSave(acceleratorInput = shortcutInput.value) {
  const accelerator = acceleratorInput.trim()
  if (!accelerator) return
  isSavingShortcut.value = true
  shortcutCaptureFailed.value = false
  try {
    const nextSnapshot = await updateSetting({ quickCaptureShortcut: accelerator })
    const applied = Boolean(
      nextSnapshot?.shortcut.registered &&
      nextSnapshot.settings.quickCaptureShortcut === accelerator,
    )

    shortcutCaptureFailed.value = !applied
    shortcutInput.value =
      nextSnapshot?.settings.quickCaptureShortcut ?? settings.value?.quickCaptureShortcut ?? ''
    shortcutCaptureMessage.value = applied
      ? `已应用：${accelerator}`
      : nextSnapshot?.shortcut.errorMessage ||
        applicationStore.settingsError ||
        '快捷键应用失败，请重试。'
  } finally {
    isSavingShortcut.value = false
  }
}

async function handleShortcutKeydown(event: KeyboardEvent) {
  const hasModifier = event.ctrlKey || event.altKey || event.shiftKey || event.metaKey
  if (event.code === 'Tab' && !hasModifier) return

  event.preventDefault()
  event.stopPropagation()
  if (event.repeat || isSavingShortcut.value) return

  if (event.code === 'Escape' && !hasModifier) {
    ;(event.target as HTMLInputElement).blur()
    return
  }

  if (shortcutModifierCodes.has(event.code)) {
    shortcutCaptureFailed.value = false
    shortcutCaptureMessage.value = '继续按下字母、数字或功能键…'
    return
  }

  const accelerator = formatElectronShortcut(event, isMacOS)
  if (!accelerator) {
    shortcutCaptureFailed.value = true
    shortcutCaptureMessage.value = '请搭配 Control、Alt、Shift 或 Command，功能键可直接使用。'
    return
  }

  shortcutInput.value = accelerator
  shortcutCaptureMessage.value = `正在应用：${accelerator}`
  await handleShortcutSave(accelerator)
}

function handleShortcutFocus() {
  isRecordingShortcut.value = true
  shortcutCaptureFailed.value = false
  shortcutCaptureMessage.value = shortcutRecordingPrompt
}

function handleShortcutBlur() {
  isRecordingShortcut.value = false
  if (shortcutCaptureMessage.value === shortcutRecordingPrompt) shortcutCaptureMessage.value = ''
}

/** 供工作台导航在离开设置页前确认主题草稿。 */
async function requestLeave() {
  return true
}

defineExpose({ requestLeave, openGroup })
</script>

<style scoped lang="scss">
.settings-panel {
  display: grid;
  min-width: 0;
  min-height: 0;
  height: 100%;
  overflow: hidden;
  grid-column: span 2;
  grid-template-columns: 168px minmax(0, 1fr);
  background: var(--dw-color-surface);
}

.settings-groups {
  display: flex;
  min-height: 0;
  overflow-y: auto;
  flex-direction: column;
  gap: 2px;
  padding: 24px 12px;
  border-right: 1px solid var(--dw-color-border);
  background: var(--dw-color-surface-muted);
}

.settings-groups p {
  margin: 0 10px 12px;
  color: var(--dw-color-text-secondary);
  font-size: 13px;
  font-weight: 650;
}

.settings-groups :deep(.ant-btn) {
  justify-content: flex-start;
  height: 40px;
  padding: 0 10px;
  gap: 8px;
  color: var(--dw-color-text);
  text-align: left;
}

.settings-groups :deep(.ant-btn .anticon) {
  font-size: 15px;
}

.settings-groups :deep(.ant-btn.active) {
  color: var(--dw-color-primary);
  background: var(--dw-color-hover);
}

.settings-content {
  min-width: 0;
  min-height: 0;
  height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 34px clamp(28px, 4vw, 64px);
  overscroll-behavior: contain;
}

.settings-content > * {
  width: 100%;
  max-width: 920px;
  margin-right: auto;
  margin-left: auto;
}

.settings-content header {
  margin-bottom: 24px;
}

.settings-content h1 {
  margin: 0 0 8px;
  color: var(--dw-color-text);
  font-size: 28px;
}

.settings-content header p,
.setting-card span,
.data-path span {
  color: var(--dw-color-text-secondary);
}

.settings-content header p {
  margin: 0;
}

.setting-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(180px, 260px);
  align-items: center;
  gap: 20px;
  margin-top: 0;
  padding: 18px 8px;
  border: 0;
  border-bottom: 1px solid var(--dw-color-border);
  border-radius: 0;
  background: transparent;
}

.setting-card > div:first-child {
  display: grid;
  gap: 5px;
}

.setting-card > :deep(.ant-switch) {
  justify-self: start;
}

.setting-card strong {
  color: var(--dw-color-text);
  font-size: 15px;
}

.setting-card span {
  font-size: 12px;
  line-height: 1.5;
}

.shortcut-card {
  align-items: center;
}

.shortcut-recorder {
  position: relative;
  min-width: 0;
}

.shortcut-recorder :deep(.ant-input) {
  height: 44px;
  padding-inline: 14px 84px;
  border-color: var(--dw-color-border);
  color: var(--dw-color-text);
  background: var(--dw-color-surface-muted);
  cursor: pointer;
  font-family: Consolas, 'SFMono-Regular', monospace;
  font-size: 13px;
  font-weight: 650;
  letter-spacing: 0.2px;
}

.shortcut-recorder.recording :deep(.ant-input) {
  border-color: var(--dw-color-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dw-color-primary) 16%, transparent);
}

.shortcut-recorder.saving :deep(.ant-input) {
  cursor: progress;
  opacity: 0.75;
}

.shortcut-recorder .recorder-badge {
  position: absolute;
  top: 50%;
  right: 12px;
  color: var(--dw-color-primary);
  font-size: 11px;
  font-weight: 650;
  pointer-events: none;
  transform: translateY(-50%);
}

.status-line {
  grid-column: 2;
  margin: -12px 0 0;
  color: var(--dw-color-success);
  font-size: 12px;
}

.status-line.error {
  color: var(--dw-color-error);
}

.status-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.status-grid > div {
  display: grid;
  gap: 8px;
  padding: 18px;
  border: 1px solid var(--dw-color-border);
  border-radius: 8px;
  background: var(--dw-color-surface-muted);
}

.status-grid span {
  color: var(--dw-color-text-secondary);
  font-size: 12px;
}

.status-grid strong {
  color: var(--dw-color-text);
  font-size: 20px;
}

.data-path {
  display: grid;
  gap: 10px;
  margin-top: 18px;
  padding: 18px;
  border: 1px solid var(--dw-color-border);
  border-radius: 8px;
}

.application-update {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 20px;
  margin-top: 18px;
  padding: 18px 20px;
  border: 1px solid color-mix(in srgb, var(--dw-color-primary) 20%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--dw-color-primary) 5%, transparent);

  div {
    display: grid;
    gap: 5px;
  }

  strong {
    color: var(--dw-color-text);
    font-size: 15px;
  }
}

.application-update span {
  color: var(--dw-color-text-secondary);
  font-size: 12px;
}

.data-path code {
  overflow-wrap: anywhere;
  color: var(--dw-color-primary);
}

.settings-content :deep(.ant-alert) {
  margin-bottom: 16px;
  padding: 14px 16px;
}

@media (max-width: 1040px) {
  .settings-panel {
    grid-template-columns: 152px minmax(0, 1fr);
  }

  .settings-content {
    padding: 28px 22px;
  }

  .setting-card {
    grid-template-columns: minmax(0, 1fr) 190px;
  }
}
</style>
