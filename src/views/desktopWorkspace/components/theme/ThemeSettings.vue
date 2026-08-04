<template>
  <div class="theme-settings">
    <section class="theme-card">
      <div class="section-heading">
        <div>
          <span>外观模式</span>
          <h2>简洁、专注的主题设置</h2>
          <p>主题会立即同步到主窗口、快速记录和提醒浮窗。</p>
        </div>
      </div>
      <div class="setting-row">
        <div><strong>显示模式</strong><small>选择浅色、深色或跟随系统。</small></div>
        <Segmented
          :value="preferences.appearanceMode"
          :options="appearanceOptions"
          @change="save({ appearanceMode: $event as ThemeAppearanceMode })"
        />
      </div>
      <div class="setting-row">
        <div>
          <strong>界面风格</strong><small>Ink 保持克制清晰，Comic 使用圆润与手写感。</small>
        </div>
        <Segmented
          :value="preferences.style"
          :options="styleOptions"
          @change="save({ style: $event as ThemeStyle })"
        />
      </div>
      <div class="setting-row">
        <div><strong>基础字号</strong><small>可在 12 到 20 像素之间调整。</small></div>
        <InputNumber
          :value="preferences.fontSize"
          :min="MIN_THEME_FONT_SIZE"
          :max="MAX_THEME_FONT_SIZE"
          @change="save({ fontSize: Number($event) })"
          ><template #suffix>px</template></InputNumber
        >
      </div>
      <div class="setting-row">
        <div><strong>文字颜色</strong><small>会同步派生辅助文字层级。</small></div>
        <div class="color-control">
          <ColorPicker
            :value="preferences.textColor ?? defaultText"
            format="hex"
            @change-complete="saveColor('textColor', $event.toHexString())"
          /><Button
            v-if="preferences.textColor"
            type="text"
            @click="save({ textColor: null })"
            >恢复默认</Button
          >
        </div>
      </div>
      <div class="setting-row">
        <div><strong>强调颜色</strong><small>用于主要按钮、链接、选中和焦点。</small></div>
        <div class="color-control">
          <ColorPicker
            :value="preferences.accentColor ?? defaultAccent"
            format="hex"
            @change-complete="saveColor('accentColor', $event.toHexString())"
          /><Button
            v-if="preferences.accentColor"
            type="text"
            @click="save({ accentColor: null })"
            >恢复默认</Button
          >
        </div>
      </div>
    </section>
    <section class="theme-card">
      <div class="section-heading">
        <div>
          <span>背景图</span>
          <h2>为工作台添加本机背景</h2>
          <p>仅支持 JPEG、PNG、WebP 和 GIF，文件大小不超过 10 MB。</p>
        </div>
        <div class="background-actions">
          <Button :loading="backgroundBusy" @click="selectBackground">{{
            preferences.background ? '更换图片' : '选择图片'
          }}</Button
          ><Button
            v-if="preferences.background"
            danger
            :disabled="backgroundBusy"
            @click="removeBackground"
            >移除</Button
          >
        </div>
      </div>
      <div class="background-preview" :class="{ empty: !backgroundUrl }" :style="backgroundStyle">
        <span v-if="!backgroundUrl">尚未选择背景图</span
        ><span v-else>{{ preferences.background?.fileName }}</span>
      </div>
    </section>
    <section class="theme-card translucent-row">
      <div>
        <strong>半透明侧边栏</strong><small>{{ translucentDescription }}</small>
      </div>
      <Switch
        :checked="translucentSidebar && canUseTranslucent"
        :disabled="!canUseTranslucent"
        @change="saveTranslucent(Boolean($event))"
      />
    </section>
    <Alert v-if="error" type="error" show-icon closable :message="error" @close="error = ''" />
  </div>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { Alert, Button, ColorPicker, InputNumber, Segmented, Switch } from 'antdv-next'
import type { ApplicationAppearanceCapabilities } from '@shared/ipc'
import type { UpdateApplicationSettingsInput } from '@shared/settings'
import {
  MAX_THEME_FONT_SIZE,
  MIN_THEME_FONT_SIZE,
  type ThemeAppearanceMode,
  type ThemePreferences,
  type ThemeStyle,
} from '@shared/theme'
import { useApplicationStore } from '@/stores/application'
const props = defineProps<{
  preferences: ThemePreferences
  translucentSidebar: boolean
  appearanceCapabilities?: ApplicationAppearanceCapabilities
  errorMessage: string
  saveSettings: (input: UpdateApplicationSettingsInput) => Promise<boolean>
}>()
const applicationStore = useApplicationStore()
let settingsSaveQueue = Promise.resolve()
const backgroundBusy = ref(false)
const error = ref('')
const backgroundUrl = computed(() => applicationStore.themeBackgroundUrl)
const appearanceOptions = [
  { label: '跟随系统', value: 'system' },
  { label: '浅色', value: 'light' },
  { label: '深色', value: 'dark' },
]
const styleOptions = [
  { label: 'Ink', value: 'ink' },
  { label: 'Comic', value: 'comic' },
]
const isDark = computed(
  () =>
    props.preferences.appearanceMode === 'dark' ||
    (props.preferences.appearanceMode === 'system' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches),
)
const defaultText = computed(() => {
  if (isDark.value) return '#f2f2f2'
  return backgroundUrl.value ? '#101c30' : '#17233a'
})
const defaultAccent = computed(() => (isDark.value ? '#339cff' : '#3574f6'))
const backgroundStyle = computed(() =>
  backgroundUrl.value ? { backgroundImage: `url("${backgroundUrl.value}")` } : {},
)
const canUseTranslucent = computed(
  () =>
    Boolean(props.appearanceCapabilities?.supportsTranslucentSidebar) &&
    !props.appearanceCapabilities?.prefersReducedTransparency,
)
const translucentDescription = computed(() =>
  canUseTranslucent.value
    ? '使用系统材质让侧边栏呈现半透明效果。'
    : '当前系统偏好或平台不支持半透明侧边栏。',
)
/** 创建可安全通过 Electron IPC 传输的普通主题对象，避免携带 Vue 响应式代理。 */
function createThemePreferencesInput(patch: Partial<ThemePreferences>): ThemePreferences {
  const background =
    patch.background === undefined ? props.preferences.background : patch.background
  return {
    appearanceMode: patch.appearanceMode ?? props.preferences.appearanceMode,
    style: patch.style ?? props.preferences.style,
    fontSize: patch.fontSize ?? props.preferences.fontSize,
    textColor: patch.textColor === undefined ? props.preferences.textColor : patch.textColor,
    accentColor:
      patch.accentColor === undefined ? props.preferences.accentColor : patch.accentColor,
    background: background ? { ...background } : null,
  }
}
/** 串行保存连续设置操作，避免异步结果相互覆盖。 */
function enqueueSettingsSave(createInput: () => UpdateApplicationSettingsInput) {
  error.value = ''
  settingsSaveQueue = settingsSaveQueue.then(async () => {
    try {
      const saved = await props.saveSettings(createInput())
      if (!saved) error.value = props.errorMessage || '主题保存失败，请稍后重试。'
    } catch {
      error.value = '主题保存失败，请稍后重试。'
    }
  })
}
function save(patch: Partial<ThemePreferences>) {
  enqueueSettingsSave(() => ({
    themePreferences: createThemePreferencesInput(patch),
  }))
}
function saveColor(key: 'textColor' | 'accentColor', color: string) {
  void save({ [key]: color })
}
function saveTranslucent(value: boolean) {
  enqueueSettingsSave(() => ({ translucentSidebar: value }))
}
async function selectBackground() {
  backgroundBusy.value = true
  error.value = ''
  try {
    const result = await window.desktopWorkspace.app.selectThemeBackground()
    if (result.status === 'error') error.value = result.message
    if (result.status === 'success') {
      await applicationStore.refreshThemeBackground()
    }
  } catch {
    error.value = '背景图应用失败，请重新选择。'
  } finally {
    backgroundBusy.value = false
  }
}
async function removeBackground() {
  backgroundBusy.value = true
  error.value = ''
  try {
    const snapshot = await window.desktopWorkspace.app.removeThemeBackground()
    applicationStore.applySettingsSnapshot(snapshot)
  } catch {
    error.value = '背景图移除失败，请稍后重试。'
  } finally {
    backgroundBusy.value = false
  }
}
</script>
<style scoped lang="scss">
.theme-settings {
  display: grid;
  gap: 16px;
}
.theme-card {
  padding: 20px;
  border: 1px solid var(--dw-color-border);
  border-radius: calc(var(--dw-radius) + 4px);
  background: var(--dw-color-surface);
  box-shadow: var(--dw-shadow-soft);
}
.section-heading {
  display: flex;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 10px;
}
.section-heading span {
  color: var(--dw-color-primary);
  font-size: 12px;
  font-weight: 700;
}
.section-heading h2 {
  margin: 4px 0;
  color: var(--dw-color-text);
  font-size: 19px;
}
.section-heading p,
.setting-row small,
.translucent-row small {
  display: block;
  margin: 0;
  color: var(--dw-color-text-secondary);
  font-size: 12px;
  line-height: 1.5;
}
.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 16px 0;
  border-top: 1px solid var(--dw-color-border-secondary);
}
.translucent-row {
  align-items: center;
}
.setting-row strong,
.translucent-row strong {
  display: block;
  margin-bottom: 4px;
  color: var(--dw-color-text);
}
.color-control,
.background-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.background-preview {
  display: grid;
  min-height: 190px;
  place-items: end start;
  padding: 14px;
  border: 1px solid var(--dw-color-border);
  border-radius: var(--dw-radius);
  background-color: var(--dw-color-surface-muted);
  background-position: center;
  background-size: cover;
  color: #fff;
}
.background-preview.empty {
  place-items: center;
  background-image:
    linear-gradient(45deg, var(--dw-color-primary-soft) 25%, transparent 25%),
    linear-gradient(-45deg, var(--dw-color-primary-soft) 25%, transparent 25%);
  background-size: 20px 20px;
  color: var(--dw-color-text-secondary);
}
.background-preview span {
  padding: 5px 8px;
  border-radius: 6px;
  background: rgb(0 0 0 / 58%);
  font-size: 12px;
}
.background-preview.empty span {
  background: none;
}
.theme-card.translucent-row {
  padding: 18px 20px;
}
.theme-card.translucent-row {
  border-top: 1px solid var(--dw-color-border);
}
.theme-card.translucent-row {
  border-bottom: 1px solid var(--dw-color-border);
}
.theme-card.translucent-row {
  border-left: 1px solid var(--dw-color-border);
}
.theme-card.translucent-row {
  border-right: 1px solid var(--dw-color-border);
}
.theme-card.translucent-row {
  gap: 20px;
}
.theme-card.translucent-row {
  align-items: center;
}
.theme-card.translucent-row {
  grid-template-columns: minmax(0, 1fr) auto;
}
.theme-card.translucent-row {
  display: grid;
}
.theme-card.translucent-row {
  padding-block: 18px;
}
.theme-card.translucent-row {
  padding-inline: 20px;
}
@media (max-width: 700px) {
  .section-heading,
  .setting-row,
  .translucent-row {
    align-items: stretch;
    flex-direction: column;
  }
  .background-actions {
    flex-wrap: wrap;
  }
}
</style>

