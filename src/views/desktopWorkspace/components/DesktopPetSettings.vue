<template>
  <section class="desktop-pet-settings">
    <div class="setting-card">
      <div>
        <strong>显示桌面宠物</strong>
        <span>开启后，原创三花小猫会停留在桌面左下角，并记住你拖动后的位置。</span>
      </div>
      <Switch
        :checked="settings?.enabled"
        @change="updatePetSettings({ enabled: Boolean($event) })"
      />
    </div>

    <div class="setting-card slider-card">
      <div>
        <strong>显示尺寸</strong>
        <span>可在 120 至 240 DIP 之间调整，不会影响已保存的位置。</span>
      </div>
      <div class="slider-control">
        <Slider
          :value="settings?.size"
          :min="120"
          :max="240"
          :step="8"
          @change-complete="handleSizeChange"
        />
        <strong>{{ settings?.size ?? 176 }} DIP</strong>
      </div>
    </div>

    <div class="setting-card slider-card">
      <div>
        <strong>窗口透明度</strong>
        <span>降低透明度可减轻桌面遮挡感，最低保留 60% 以维持可识别性。</span>
      </div>
      <div class="slider-control">
        <Slider
          :value="Math.round((settings?.opacity ?? 1) * 100)"
          :min="60"
          :max="100"
          :step="5"
          @change-complete="handleOpacityChange"
        />
        <strong>{{ Math.round((settings?.opacity ?? 1) * 100) }}%</strong>
      </div>
    </div>

    <div class="setting-card">
      <div>
        <strong>鼠标穿透</strong>
        <span>开启后可直接操作宠物下方内容；请通过这里或系统托盘恢复宠物交互。</span>
      </div>
      <Switch
        :checked="settings?.clickThrough"
        @change="updatePetSettings({ clickThrough: Boolean($event) })"
      />
    </div>

    <div class="preview-card">
      <div>
        <strong>动作预览</strong>
        <span>选择一个动作后在已显示的桌面宠物上播放；提醒动作不会展示事项内容。</span>
      </div>
      <div class="preview-controls">
        <Select
          :value="selectedAction"
          :options="actionOptions"
          aria-label="选择桌面宠物动作"
          @change="selectedAction = $event as DesktopPetAction"
        />
        <Button :disabled="!settings?.enabled" @click="previewAction">播放动作</Button>
      </div>
      <p v-if="previewMessage" class="preview-message">{{ previewMessage }}</p>
    </div>
  </section>
</template>

<script setup lang="ts">
/** 桌面宠物设置页，所有更改沿用应用设置的即时保存与多窗口同步。 */
import { computed, ref } from 'vue'
import { Button, Select, Slider, Switch } from 'antdv-next'
import {
  desktopPetActionLabels,
  desktopPetActionValues,
  type DesktopPetAction,
  type DesktopPetSettings,
} from '@shared/desktopPet'
import { useApplicationStore } from '@/stores/application'

const applicationStore = useApplicationStore()
const selectedAction = ref<DesktopPetAction>('idle')
const previewMessage = ref('')
const settings = computed(() => applicationStore.settingsSnapshot?.settings.desktopPet)
const actionOptions = desktopPetActionValues.map((action) => ({
  value: action,
  label: desktopPetActionLabels[action],
}))

async function updatePetSettings(input: Partial<DesktopPetSettings>) {
  previewMessage.value = ''
  try {
    await applicationStore.updateSettings({ desktopPet: input })
  } catch {
    // Store 已提供统一的稳定错误文案，当前设置保留原值供用户重试。
  }
}

function handleSizeChange(value: number | number[]) {
  if (typeof value === 'number') void updatePetSettings({ size: value })
}

function handleOpacityChange(value: number | number[]) {
  if (typeof value === 'number') void updatePetSettings({ opacity: value / 100 })
}

async function previewAction() {
  if (!settings.value?.enabled) {
    previewMessage.value = '请先开启桌面宠物。'
    return
  }
  try {
    await window.desktopWorkspace.desktopPet.previewAction(selectedAction.value)
    previewMessage.value = `正在播放“${desktopPetActionLabels[selectedAction.value]}”。`
  } catch {
    previewMessage.value = '当前无法播放预览，请确认桌面宠物仍在显示。'
  }
}
</script>

<style scoped lang="scss">
.desktop-pet-settings {
  display: grid;
}

.setting-card,
.preview-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(180px, 260px);
  align-items: center;
  gap: 20px;
  padding: 18px 8px;
  border-bottom: 1px solid var(--dw-color-border);
}

.setting-card > div:first-child,
.preview-card > div:first-child {
  display: grid;
  gap: 5px;
}

.setting-card strong,
.preview-card strong {
  color: var(--dw-color-text);
  font-size: 15px;
}

.setting-card span,
.preview-card span {
  color: var(--dw-color-text-secondary);
  font-size: 12px;
  line-height: 1.5;
}

.setting-card > :deep(.ant-switch) {
  justify-self: start;
}

.slider-control,
.preview-controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
}

.slider-control :deep(.ant-slider) {
  margin: 8px 2px;
}

.slider-control strong {
  min-width: 42px;
  color: var(--dw-color-text-secondary);
  font-size: 12px;
  font-weight: 600;
  text-align: right;
}

.preview-card {
  margin-top: 18px;
  border: 1px solid color-mix(in srgb, var(--dw-color-primary) 22%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--dw-color-primary) 5%, transparent);
}

.preview-controls :deep(.ant-select) {
  min-width: 0;
}

.preview-message {
  grid-column: 1 / -1;
  margin: -6px 0 0;
  color: var(--dw-color-text-secondary);
  font-size: 12px;
}

@media (max-width: 1040px) {
  .setting-card,
  .preview-card {
    grid-template-columns: minmax(0, 1fr) 190px;
  }
}
</style>
