<template>
  <section class="theme-editor" aria-labelledby="theme-editor-heading">
    <div class="editor-heading">
      <div>
        <span class="eyebrow">本地草稿</span>
        <h2 id="theme-editor-heading">编辑主题</h2>
        <p>调整内容会先保留在本页，点击“应用主题”后才同步到其他窗口。</p>
      </div>
      <Segmented
        :value="variantMode"
        :options="variantOptions"
        aria-label="编辑的主题模式"
        @change="$emit('update:variantMode', $event as 'light' | 'dark')"
      />
    </div>

    <div class="editor-block name-block">
      <label for="theme-name">主题名称</label>
      <Input
        id="theme-name"
        :value="modelValue.name"
        :maxlength="MAX_THEME_NAME_LENGTH"
        show-count
        @update:value="updateName"
      />
    </div>

    <div class="editor-block">
      <div class="block-heading">
        <div>
          <h3>核心颜色</h3>
          <p>先定义品牌色、页面层级和正文颜色。</p>
        </div>
        <Button type="link" size="small" @click="resetColors(basicColorFields)">
          重置本组
        </Button>
      </div>

      <div class="color-grid">
        <div v-for="field in basicColorFields" :key="field.key" class="color-field">
          <div>
            <strong>{{ field.label }}</strong>
            <span>{{ field.description }}</span>
          </div>
          <div class="color-control">
            <ColorPicker
              :value="activeVariant.colors[field.key]"
              :aria-label="resolveColorPickerLabel(field.label)"
              show-text
              format="hex"
              @update:value="updateColor(field.key, $event)"
            />
            <Button
              type="text"
              size="small"
              :aria-label="`重置${field.label}`"
              @click="resetColor(field.key)"
            >
              <template #icon><UndoOutlined /></template>
            </Button>
          </div>
        </div>
      </div>
    </div>

    <details class="editor-block advanced-colors">
      <summary>
        <span>
          <strong>高级语义颜色</strong>
          <small>状态、边框、遮罩和半透明材质</small>
        </span>
        <DownOutlined />
      </summary>

      <div class="advanced-content">
        <div class="block-heading">
          <p>高级颜色会影响提示状态、悬停反馈和半透明窗口。</p>
          <Button type="link" size="small" @click="resetColors(advancedColorFields)">
            重置本组
          </Button>
        </div>
        <div class="color-grid">
          <div v-for="field in advancedColorFields" :key="field.key" class="color-field">
            <div>
              <strong>{{ field.label }}</strong>
              <span>{{ field.description }}</span>
            </div>
            <div class="color-control">
              <ColorPicker
                :value="activeVariant.colors[field.key]"
                :aria-label="resolveColorPickerLabel(field.label)"
                show-text
                format="hex"
                @update:value="updateColor(field.key, $event)"
              />
              <Button
                type="text"
                size="small"
                :aria-label="`重置${field.label}`"
                @click="resetColor(field.key)"
              >
                <template #icon><UndoOutlined /></template>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </details>

    <div class="editor-block">
      <div class="block-heading">
        <div>
          <h3>形状与动效</h3>
          <p>控制圆角、字号、信息密度、阴影和界面动画。</p>
        </div>
        <Button type="link" size="small" @click="resetVariant">重置当前模式</Button>
      </div>

      <div class="property-grid">
        <label>
          <span>圆角</span>
          <Select
            :value="activeVariant.shape.borderRadius"
            :options="radiusOptions"
            @change="updateShape('borderRadius', Number($event))"
          />
        </label>
        <label>
          <span>基础字号</span>
          <Select
            :value="activeVariant.shape.fontSize"
            :options="fontSizeOptions"
            @change="updateShape('fontSize', Number($event))"
          />
        </label>
        <label>
          <span>界面密度</span>
          <Select
            :value="activeVariant.shape.density"
            :options="densityOptions"
            @change="updateDensity"
          />
        </label>
        <label>
          <span>阴影层级</span>
          <Select
            :value="activeVariant.effects.shadow"
            :options="shadowOptions"
            @change="updateShadow"
          />
        </label>
        <label class="switch-property">
          <span>
            <strong>界面动效</strong>
            <small>系统启用“减少动态效果”时仍会优先遵循系统设置。</small>
          </span>
          <Switch
            :checked="activeVariant.effects.motion"
            @change="updateMotion(Boolean($event))"
          />
        </label>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { DownOutlined, UndoOutlined } from '@antdv-next/icons'
import { Button, ColorPicker, Input, Segmented, Select, Switch } from 'antdv-next'
import {
  MAX_THEME_NAME_LENGTH,
  type ThemeColors,
  type ThemeDensity,
  type ThemeScheme,
  type ThemeShadowLevel,
} from '@shared/theme'
import { cloneThemeScheme } from '@/theme/themeUtilities'

type VariantMode = 'light' | 'dark'
type ColorField = {
  key: keyof ThemeColors
  label: string
  description: string
}

const props = defineProps<{
  modelValue: ThemeScheme
  variantMode: VariantMode
  resetScheme: ThemeScheme
}>()

const emit = defineEmits<{
  'update:modelValue': [scheme: ThemeScheme]
  'update:variantMode': [mode: VariantMode]
}>()

const variantOptions = [
  { label: '浅色模式', value: 'light' },
  { label: '深色模式', value: 'dark' },
]
const radiusOptions = [0, 4, 8, 12, 16].map((value) => ({
  value,
  label: `${value}px`,
}))
const fontSizeOptions = [13, 14, 15, 16, 17].map((value) => ({
  value,
  label: `${value}px`,
}))
const densityOptions = [
  { value: 'comfortable', label: '舒适' },
  { value: 'compact', label: '紧凑' },
]
const shadowOptions = [
  { value: 'none', label: '无阴影' },
  { value: 'soft', label: '柔和' },
  { value: 'strong', label: '强调' },
]

const basicColorFields: ColorField[] = [
  { key: 'primary', label: '品牌主色', description: '主要按钮、链接和选中状态' },
  { key: 'canvas', label: '页面底色', description: '工作台最底层背景' },
  { key: 'surface', label: '内容表面', description: '列表、卡片和输入区域' },
  { key: 'surfaceElevated', label: '浮层表面', description: '弹窗、菜单和高层卡片' },
  { key: 'text', label: '主要文字', description: '标题和正文' },
  { key: 'textSecondary', label: '次要文字', description: '说明和辅助信息' },
  { key: 'border', label: '主要边框', description: '输入框和结构分隔' },
  { key: 'focus', label: '焦点颜色', description: '键盘焦点和高亮轮廓' },
]

const advancedColorFields: ColorField[] = [
  { key: 'success', label: '成功', description: '成功与完成状态' },
  { key: 'warning', label: '警告', description: '需要留意的状态' },
  { key: 'warningSurface', label: '警告底色', description: '警告信息背景' },
  { key: 'warningBorder', label: '警告边框', description: '警告信息轮廓' },
  { key: 'error', label: '错误', description: '错误和危险操作' },
  { key: 'info', label: '信息', description: '中性信息提示' },
  { key: 'onAccent', label: '强调色文字', description: '品牌色表面上的文字' },
  { key: 'surfaceMuted', label: '弱化表面', description: '侧栏和次级区域' },
  { key: 'surfaceDisabled', label: '禁用表面', description: '不可操作控件背景' },
  { key: 'textTertiary', label: '三级文字', description: '更弱的辅助信息' },
  { key: 'textDisabled', label: '禁用文字', description: '不可操作内容' },
  { key: 'borderSecondary', label: '次要边框', description: '轻量分隔线' },
  { key: 'hover', label: '悬停', description: '鼠标悬停反馈' },
  { key: 'selected', label: '选中底色', description: '列表和导航选中状态' },
  { key: 'overlay', label: '遮罩', description: '弹窗背后的遮罩' },
  { key: 'highlight', label: '文本高亮', description: '搜索结果高亮' },
  { key: 'favorite', label: '收藏', description: '收藏与置顶标记' },
  { key: 'translucentChrome', label: '半透明框架', description: '窗口框架材质' },
  { key: 'translucentPanel', label: '半透明面板', description: '侧边栏材质' },
  { key: 'translucentSurface', label: '半透明表面', description: '浮层材质' },
  { key: 'glassBorder', label: '玻璃边框', description: '半透明区域轮廓' },
  { key: 'glassHighlight', label: '玻璃高光', description: '半透明区域高光' },
]

const activeVariant = computed(() => props.modelValue[props.variantMode])
const resetVariantValue = computed(() => props.resetScheme[props.variantMode])

function resolveColorPickerLabel(fieldLabel: string) {
  const modeLabel = props.variantMode === 'dark' ? '深色' : '浅色'
  return `${modeLabel}模式${fieldLabel}颜色`
}
function cloneScheme() {
  return cloneThemeScheme(props.modelValue)
}

function updateName(value: string) {
  emit('update:modelValue', {
    ...props.modelValue,
    name: value,
  })
}

function normalizeColor(value: unknown) {
  if (typeof value === 'string') return value.toLowerCase()
  if (typeof value === 'object' && value && 'toHexString' in value) {
    const color = value as { toHexString: () => string }
    return color.toHexString().toLowerCase()
  }
  return ''
}

function updateColor(key: keyof ThemeColors, value: unknown) {
  const color = normalizeColor(value)
  if (!color) return
  const nextScheme = cloneScheme()
  nextScheme[props.variantMode].colors[key] = color
  emit('update:modelValue', nextScheme)
}

function resetColor(key: keyof ThemeColors) {
  updateColor(key, resetVariantValue.value.colors[key])
}

function resetColors(fields: readonly ColorField[]) {
  const nextScheme = cloneScheme()
  for (const field of fields) {
    nextScheme[props.variantMode].colors[field.key] =
      resetVariantValue.value.colors[field.key]
  }
  emit('update:modelValue', nextScheme)
}

function updateShape(key: 'borderRadius' | 'fontSize', value: number) {
  const nextScheme = cloneScheme()
  nextScheme[props.variantMode].shape[key] = value
  emit('update:modelValue', nextScheme)
}

function updateDensity(value: unknown) {
  const nextScheme = cloneScheme()
  nextScheme[props.variantMode].shape.density = value as ThemeDensity
  emit('update:modelValue', nextScheme)
}

function updateShadow(value: unknown) {
  const nextScheme = cloneScheme()
  nextScheme[props.variantMode].effects.shadow = value as ThemeShadowLevel
  emit('update:modelValue', nextScheme)
}

function updateMotion(value: boolean) {
  const nextScheme = cloneScheme()
  nextScheme[props.variantMode].effects.motion = value
  emit('update:modelValue', nextScheme)
}

function resetVariant() {
  const nextScheme = cloneScheme()
  nextScheme[props.variantMode] = {
    colors: { ...resetVariantValue.value.colors },
    shape: { ...resetVariantValue.value.shape },
    effects: { ...resetVariantValue.value.effects },
  }
  emit('update:modelValue', nextScheme)
}
</script>

<style scoped lang="scss">
.theme-editor {
  display: grid;
  gap: 14px;
}

.editor-heading,
.block-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
}

.eyebrow {
  color: var(--dw-color-primary);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

h2,
h3,
p {
  margin: 0;
}

h2 {
  margin-top: 4px;
  color: var(--dw-color-text);
  font-size: 19px;
}

h3 {
  color: var(--dw-color-text);
  font-size: 15px;
}

.editor-heading p,
.block-heading p {
  margin-top: 5px;
  color: var(--dw-color-text-secondary);
  font-size: 12px;
}

.editor-block {
  padding: 18px;
  border: 1px solid var(--dw-color-border);
  border-radius: calc(var(--dw-radius) + 4px);
  background: var(--dw-color-surface);
}

.name-block {
  display: grid;
  grid-template-columns: 140px minmax(0, 1fr);
  align-items: center;
  gap: 16px;
}

.name-block label,
.property-grid > label > span {
  color: var(--dw-color-text);
  font-size: 13px;
  font-weight: 650;
}

.color-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 14px;
}

.color-field {
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--dw-color-border-secondary);
  border-radius: var(--dw-radius);
  background: var(--dw-color-surface-muted);
}

.color-field > div:first-child {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.color-field strong {
  color: var(--dw-color-text);
  font-size: 12px;
}

.color-field span {
  overflow: hidden;
  color: var(--dw-color-text-secondary);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.color-control {
  display: flex;
  align-items: center;
}

.color-control :deep(.ant-color-picker-trigger) {
  min-width: 106px;
}

.advanced-colors {
  padding: 0;
}

.advanced-colors summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px;
  color: var(--dw-color-text);
  cursor: pointer;
  list-style: none;
}

.advanced-colors summary::-webkit-details-marker {
  display: none;
}

.advanced-colors summary > span {
  display: grid;
  gap: 4px;
}

.advanced-colors summary small {
  color: var(--dw-color-text-secondary);
  font-size: 12px;
  font-weight: 400;
}

.advanced-colors[open] summary :deep(.anticon) {
  transform: rotate(180deg);
}

.advanced-colors summary :deep(.anticon) {
  transition: transform var(--dw-motion-fast);
}

.advanced-content {
  padding: 0 18px 18px;
  border-top: 1px solid var(--dw-color-border-secondary);
}

.advanced-content .block-heading {
  margin-top: 14px;
}

.property-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 14px;
}

.property-grid > label {
  display: grid;
  gap: 7px;
}

.switch-property {
  grid-column: span 2;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  padding: 12px;
  border: 1px solid var(--dw-color-border-secondary);
  border-radius: var(--dw-radius);
}

.switch-property > span {
  display: grid;
  gap: 3px;
}

.switch-property small {
  color: var(--dw-color-text-secondary);
  font-size: 11px;
  font-weight: 400;
}

@media (max-width: 780px) {
  .editor-heading,
  .block-heading {
    align-items: flex-start;
    flex-direction: column;
  }

  .color-grid,
  .property-grid {
    grid-template-columns: 1fr;
  }

  .switch-property {
    grid-column: auto;
  }
}
</style>
