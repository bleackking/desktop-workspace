<template>
  <div v-if="preferences" class="screenshot-settings">
    <div class="setting-card shortcut-card">
      <div>
        <strong>全局截图快捷键</strong>
        <span>在其他窗口中也可唤起全屏截图遮罩。</span>
      </div>
      <div class="shortcut-control">
        <Switch
          :checked="preferences.shortcutEnabled"
          @change="updateShortcutEnabled(Boolean($event))"
        />
        <div
          :class="[
            'shortcut-recorder',
            { recording: isRecordingShortcut, saving: isSavingShortcut },
          ]"
        >
          <Input
            :value="shortcutInput"
            readonly
            :disabled="!preferences.shortcutEnabled"
            :placeholder="`例如：${shortcutExample}`"
            aria-label="截图快捷键录制输入框"
            @focus="handleShortcutFocus"
            @blur="handleShortcutBlur"
            @keydown="handleShortcutKeydown"
          />
          <span class="recorder-badge">
            {{ isSavingShortcut ? '应用中…' : isRecordingShortcut ? '录制中' : '按键修改' }}
          </span>
        </div>
      </div>
      <p :class="['status-line', { error: shortcutCaptureFailed || shortcutStatusError }]">
        {{ shortcutDisplayText }}
      </p>
    </div>

    <div class="setting-card">
      <div>
        <strong>截图后自动复制</strong>
        <span>保存或固定截图时，同时将图像写入系统剪贴板。</span>
      </div>
      <Switch
        :checked="preferences.autoCopy"
        @change="updatePreferences({ autoCopy: Boolean($event) })"
      />
    </div>

    <div class="setting-card">
      <div>
        <strong>截图完成提示音</strong>
        <span>复制、保存或固定成功后播放系统提示音。</span>
      </div>
      <Switch
        :checked="preferences.playSound"
        @change="updatePreferences({ playSound: Boolean($event) })"
      />
    </div>

    <div class="setting-card">
      <div>
        <strong>选区尺寸</strong>
        <span>拖动和调整选区时，实时显示输出像素宽高。</span>
      </div>
      <Switch
        :checked="preferences.showSelectionSize"
        @change="updatePreferences({ showSelectionSize: Boolean($event) })"
      />
    </div>

    <div class="setting-card">
      <div>
        <strong>放大镜</strong>
        <span>在鼠标附近显示像素放大预览、坐标和颜色值。</span>
      </div>
      <Switch
        :checked="preferences.magnifierEnabled"
        @change="updatePreferences({ magnifierEnabled: Boolean($event) })"
      />
    </div>

    <div class="setting-card">
      <div>
        <strong>保存格式</strong>
        <span>PNG 适合界面和文字，JPEG 更适合照片并可调整质量。</span>
      </div>
      <div class="inline-controls">
        <Select
          :value="preferences.saveFormat"
          :options="saveFormatOptions"
          @change="updatePreferences({ saveFormat: $event as ScreenshotSaveFormat })"
        />
        <label v-if="preferences.saveFormat === 'jpeg'" class="range-control">
          <span>质量 {{ preferences.jpegQuality }}%</span>
          <input
            :value="preferences.jpegQuality"
            type="range"
            min="50"
            max="100"
            step="5"
            @change="updatePreferences({ jpegQuality: readRangeValue($event) })"
          />
        </label>
      </div>
    </div>

    <div class="setting-card">
      <div>
        <strong>默认标注样式</strong>
        <span>用于矩形、圆形、直线、箭头、画笔、文字与序号标记。</span>
      </div>
      <div class="annotation-controls">
        <label class="color-control">
          <input
            :value="preferences.annotationColor"
            type="color"
            aria-label="默认标注颜色"
            @change="updatePreferences({ annotationColor: readColorValue($event) })"
          />
          <span>{{ preferences.annotationColor.toUpperCase() }}</span>
        </label>
        <Select
          :value="preferences.annotationStrokeWidth"
          :options="strokeWidthOptions"
          @change="updatePreferences({ annotationStrokeWidth: Number($event) })"
        />
        <Select
          :value="preferences.annotationFontSize"
          :options="fontSizeOptions"
          @change="updatePreferences({ annotationFontSize: Number($event) })"
        />
      </div>
    </div>

    <div class="setting-card">
      <div>
        <strong>记住上次标注工具</strong>
        <span>下次截图时恢复最后使用的工具；不会保存截图或标注内容。</span>
      </div>
      <Switch
        :checked="preferences.rememberLastTool"
        @change="updatePreferences({ rememberLastTool: Boolean($event) })"
      />
    </div>

    <div class="setting-card">
      <div>
        <strong>长截图滚动方式</strong>
        <span>自动模式会向当前活动窗口发送翻页操作；失败时可改用手动滚动。</span>
      </div>
      <div class="inline-controls">
        <Select
          :value="preferences.longCaptureMode"
          :options="longCaptureModeOptions"
          @change="updatePreferences({ longCaptureMode: $event as ScreenshotLongCaptureMode })"
        />
        <Select
          v-if="preferences.longCaptureMode === 'automatic-first'"
          :value="preferences.longCaptureSpeed"
          :options="longCaptureSpeedOptions"
          @change="updatePreferences({ longCaptureSpeed: $event as ScreenshotLongCaptureSpeed })"
        />
      </div>
    </div>

    <div class="setting-card">
      <div>
        <strong>默认隐藏贴图工具栏</strong>
        <span>工具栏隐藏时，将鼠标移到贴图上即可显示。</span>
      </div>
      <Switch
        :checked="preferences.hidePinToolbar"
        @change="updatePreferences({ hidePinToolbar: Boolean($event) })"
      />
    </div>

    <div class="setting-card">
      <div>
        <strong>贴图默认透明度</strong>
        <span>固定在屏幕最上层时使用，可在贴图工具栏中继续调整。</span>
      </div>
      <label class="range-control opacity-control">
        <span>{{ Math.round(preferences.pinOpacity * 100) }}%</span>
        <input
          :value="preferences.pinOpacity"
          type="range"
          min="0.4"
          max="1"
          step="0.1"
          @change="updatePreferences({ pinOpacity: readRangeValue($event) })"
        />
      </label>
    </div>
  </div>
</template>

<script setup lang="ts">
/** 截图设置项统一维护截图快捷键、输出、标注、长截图与贴图行为。 */
import { computed, ref, watch } from 'vue'
import { Input, Select, Switch } from 'antdv-next'
import type {
  ScreenshotLongCaptureMode,
  ScreenshotLongCaptureSpeed,
  ScreenshotPreferences,
  ScreenshotSaveFormat,
} from '@shared/screenshot'
import { useApplicationStore } from '@/stores/application'
import { formatElectronShortcut, shortcutModifierCodes } from '@/utils/electronShortcut'

const applicationStore = useApplicationStore()
const isMacOS = window.desktopWorkspace.app.platform === 'macos'
const shortcutExample = isMacOS ? 'Command+Shift+X' : 'Control+Shift+X'
const shortcutRecordingPrompt = '请直接按下新的截图快捷键组合'
const shortcutInput = ref('')
const isRecordingShortcut = ref(false)
const isSavingShortcut = ref(false)
const shortcutCaptureMessage = ref('')
const shortcutCaptureFailed = ref(false)
const snapshot = computed(() => applicationStore.settingsSnapshot)
const preferences = computed(() => snapshot.value?.settings.screenshotPreferences)
const shortcutStatus = computed(() => snapshot.value?.screenshotShortcut)
const shortcutStatusError = computed(
  () => Boolean(preferences.value?.shortcutEnabled && !shortcutStatus.value?.registered),
)
const shortcutStatusText = computed(() => {
  if (!preferences.value?.shortcutEnabled) return '截图快捷键已关闭。'
  const status = shortcutStatus.value
  if (!status) return '正在检测截图快捷键…'
  return status.registered ? `已注册：${status.accelerator}` : status.errorMessage
})
const shortcutDisplayText = computed(
  () => shortcutCaptureMessage.value || shortcutStatusText.value,
)

const saveFormatOptions = [
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPEG' },
]
const longCaptureModeOptions = [
  { value: 'automatic-first', label: '优先自动滚动' },
  { value: 'manual', label: '手动滚动' },
]
const longCaptureSpeedOptions = [
  { value: 'slow', label: '慢速' },
  { value: 'standard', label: '标准' },
  { value: 'fast', label: '快速' },
]
const strokeWidthOptions = [1, 2, 3, 4, 6, 8].map((value) => ({
  value,
  label: `线宽 ${value}px`,
}))
const fontSizeOptions = [16, 20, 24, 30, 36, 48].map((value) => ({
  value,
  label: `文字 ${value}px`,
}))

watch(
  () => preferences.value?.shortcut,
  (shortcut) => {
    if (shortcut && !isRecordingShortcut.value) shortcutInput.value = shortcut
  },
  { immediate: true },
)

function readRangeValue(event: Event) {
  return Number((event.target as HTMLInputElement).value)
}

function readColorValue(event: Event) {
  return (event.target as HTMLInputElement).value
}

async function updatePreferences(patch: Partial<ScreenshotPreferences>) {
  if (!preferences.value) return undefined
  try {
    return await applicationStore.updateSettings({
      screenshotPreferences: { ...preferences.value, ...patch },
    })
  } catch {
    // Store 已保存统一错误文案，界面继续展示最后一次成功写入的值。
    return undefined
  }
}

async function saveShortcut(accelerator: string) {
  isSavingShortcut.value = true
  shortcutCaptureFailed.value = false
  try {
    const nextSnapshot = await updatePreferences({ shortcut: accelerator })
    const applied = Boolean(
      nextSnapshot?.screenshotShortcut.registered &&
      nextSnapshot.settings.screenshotPreferences.shortcut === accelerator,
    )
    shortcutCaptureFailed.value = !applied
    shortcutInput.value =
      nextSnapshot?.settings.screenshotPreferences.shortcut ?? preferences.value?.shortcut ?? ''
    shortcutCaptureMessage.value = applied
      ? `已应用：${accelerator}`
      : nextSnapshot?.screenshotShortcut.errorMessage ||
        applicationStore.settingsError ||
        '截图快捷键应用失败，请重试。'
  } finally {
    isSavingShortcut.value = false
  }
}

async function updateShortcutEnabled(enabled: boolean) {
  shortcutCaptureFailed.value = false
  shortcutCaptureMessage.value = ''
  const nextSnapshot = await updatePreferences({ shortcutEnabled: enabled })
  const applied = nextSnapshot?.settings.screenshotPreferences.shortcutEnabled === enabled
  if (!applied) {
    shortcutCaptureFailed.value = true
    shortcutCaptureMessage.value =
      nextSnapshot?.screenshotShortcut.errorMessage || '截图快捷键启用失败，请更换组合后重试。'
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
  await saveShortcut(accelerator)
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
</script>

<style scoped lang="scss">
.screenshot-settings {
  width: 100%;
}

.setting-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(220px, 310px);
  align-items: center;
  gap: 20px;
  padding: 18px 8px;
  border-bottom: 1px solid var(--dw-color-border);
}

.setting-card > div:first-child {
  display: grid;
  gap: 5px;
}

.setting-card strong {
  color: var(--dw-color-text);
  font-size: 15px;
}

.setting-card span {
  color: var(--dw-color-text-secondary);
  font-size: 12px;
  line-height: 1.5;
}

.setting-card > :deep(.ant-switch) {
  justify-self: start;
}

.shortcut-card {
  align-items: center;
}

.shortcut-control {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 12px;
}

.shortcut-recorder {
  position: relative;
  min-width: 0;
}

.shortcut-recorder :deep(.ant-input) {
  height: 42px;
  padding-inline: 12px 76px;
  border-color: var(--dw-color-border);
  background: var(--dw-color-surface-muted);
  cursor: pointer;
  font-family: Consolas, 'SFMono-Regular', monospace;
  font-size: 12px;
  font-weight: 650;
}

.shortcut-recorder.recording :deep(.ant-input) {
  border-color: var(--dw-color-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dw-color-primary) 16%, transparent);
}

.shortcut-recorder.saving :deep(.ant-input) {
  cursor: progress;
  opacity: 0.75;
}

.recorder-badge {
  position: absolute;
  top: 50%;
  right: 10px;
  color: var(--dw-color-primary) !important;
  font-size: 11px !important;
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

.inline-controls,
.annotation-controls {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 10px;
}

.inline-controls :deep(.ant-select),
.annotation-controls :deep(.ant-select) {
  min-width: 124px;
  flex: 1 1 0;
}

.range-control {
  display: grid;
  min-width: 130px;
  gap: 5px;
}

.range-control input {
  width: 100%;
  accent-color: var(--dw-color-primary);
}

.color-control {
  display: flex;
  height: 34px;
  align-items: center;
  gap: 7px;
  padding: 0 8px;
  border: 1px solid var(--dw-color-border);
  border-radius: 6px;
}

.color-control input {
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}

.color-control span {
  font-family: Consolas, monospace;
}

.opacity-control {
  width: min(240px, 100%);
}

@media (max-width: 1040px) {
  .setting-card {
    grid-template-columns: minmax(0, 1fr) 250px;
  }

  .annotation-controls {
    flex-wrap: wrap;
  }
}
</style>
