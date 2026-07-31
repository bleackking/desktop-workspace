<template>
  <div class="theme-studio">
    <section class="appearance-bar" aria-labelledby="appearance-heading">
      <div>
        <span class="eyebrow">外观模式</span>
        <h2 id="appearance-heading">让主题适应使用环境</h2>
        <p>模式与侧边栏材质会立即保存，自定义颜色先在下方编辑器中预览。</p>
      </div>
      <div class="appearance-controls">
        <Segmented
          :value="preferences.appearanceMode"
          :options="appearanceOptions"
          :disabled="isSaving"
          @change="handleAppearanceChange"
        />
        <label class="translucent-control">
          <span>
            <strong>半透明侧边栏</strong>
            <small>支持的系统会呈现更轻盈的窗口材质。</small>
          </span>
          <Switch
            :checked="translucentSidebar"
            :disabled="isSaving"
            @change="handleTranslucentChange(Boolean($event))"
          />
        </label>
      </div>
    </section>

    <ThemeSchemeList
      :schemes="allSchemes"
      :active-id="preferences.activeSchemeId"
      :selected-id="preferences.activeSchemeId"
      :can-create="canCreate"
      :disabled="isSaving"
      @select="requestSchemeSelection"
      @create="createTheme"
      @duplicate="duplicateTheme"
      @edit="editTheme"
      @remove="requestThemeRemoval"
    />

    <Alert
      v-if="visibleError"
      type="error"
      show-icon
      closable
      :message="visibleError"
      @close="localError = ''"
    />

    <template v-if="draft">
      <div class="studio-divider">
        <span>编辑工作区</span>
      </div>

      <ThemeEditor
        v-model="draft"
        v-model:variant-mode="variantMode"
        :reset-scheme="DEFAULT_THEME_SCHEME"
      />

      <ThemePreview
        :variant="draft[variantMode]"
        :is-dark="variantMode === 'dark'"
      />

      <footer class="editor-actions">
        <div>
          <strong>{{ isNewDraft ? '尚未保存的新主题' : '正在编辑已保存主题' }}</strong>
          <span>
            {{
              isDirty
                ? '当前修改仅保存在本页草稿中。'
                : '当前草稿与已保存内容一致。'
            }}
          </span>
        </div>
        <div>
          <Button :disabled="isSaving" @click="resetAllDraft">恢复默认</Button>
          <Button :disabled="isSaving" @click="cancelDraft">取消</Button>
          <Button
            type="primary"
            :loading="isSaving"
            :disabled="!isDirty"
            @click="applyDraft"
          >
            应用主题
          </Button>
        </div>
      </footer>
    </template>

    <ThemePreview
      v-else
      :variant="activeScheme[variantMode]"
      :is-dark="variantMode === 'dark'"
    />

    <Modal
      :open="Boolean(pendingSchemeId)"
      title="放弃未保存的主题修改？"
      ok-text="放弃并切换"
      cancel-text="继续编辑"
      :confirm-loading="isSaving"
      @ok="confirmDiscardAndSelect"
      @cancel="pendingSchemeId = ''"
    >
      <p class="modal-copy">切换主题后，当前编辑器中的未保存修改将无法恢复。</p>
    </Modal>

    <Modal
      :open="leavePromptOpen"
      title="离开主题编辑器？"
      ok-text="放弃并离开"
      cancel-text="继续编辑"
      @ok="confirmLeave"
      @cancel="cancelLeave"
    >
      <p class="modal-copy">当前主题还有未保存修改，离开后这些修改将无法恢复。</p>
    </Modal>

    <Modal
      :open="Boolean(deletingScheme)"
      title="删除自定义主题？"
      ok-text="删除主题"
      cancel-text="取消"
      ok-type="danger"
      :confirm-loading="isSaving"
      @ok="confirmThemeRemoval"
      @cancel="closeDeleteModal"
    >
      <p class="modal-copy">
        “{{ deletingScheme?.name }}”将从本机设置中删除，此操作无法撤销。
      </p>
      <label v-if="deletingScheme?.id === preferences.activeSchemeId" class="fallback-field">
        <span>删除后切换到</span>
        <Select
          v-model:value="fallbackSchemeId"
          :options="fallbackOptions"
          :disabled="isSaving"
        />
      </label>
    </Modal>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Alert, Button, Modal, Segmented, Select, Switch } from 'antdv-next'
import type { UpdateApplicationSettingsInput } from '@shared/settings'
import {
  BUILT_IN_THEME_SCHEMES,
  DEFAULT_THEME_SCHEME,
  MAX_CUSTOM_THEME_SCHEMES,
  MAX_THEME_NAME_LENGTH,
  THEME_SCHEMA_VERSION,
  resolveThemeScheme,
  type ThemeAppearanceMode,
  type ThemePreferences,
  type ThemeScheme,
} from '@shared/theme'
import { cloneThemeScheme } from '@/theme/themeUtilities'
import ThemeEditor from './ThemeEditor.vue'
import ThemePreview from './ThemePreview.vue'
import ThemeSchemeList from './ThemeSchemeList.vue'

type VariantMode = 'light' | 'dark'

const props = defineProps<{
  preferences: ThemePreferences
  translucentSidebar: boolean
  errorMessage: string
  saveSettings: (input: UpdateApplicationSettingsInput) => Promise<boolean>
}>()

const appearanceOptions = [
  { label: '跟随系统', value: 'system' },
  { label: '浅色', value: 'light' },
  { label: '深色', value: 'dark' },
]

const isSaving = ref(false)
const localError = ref('')
const draft = ref<ThemeScheme>()
const draftBaseline = ref<ThemeScheme>()
const isNewDraft = ref(false)
const variantMode = ref<VariantMode>('light')
const pendingSchemeId = ref('')
const leavePromptOpen = ref(false)
const deletingSchemeId = ref('')
const fallbackSchemeId = ref(DEFAULT_THEME_SCHEME.id)
let leaveResolver: ((confirmed: boolean) => void) | undefined

const allSchemes = computed<readonly ThemeScheme[]>(() => [
  ...BUILT_IN_THEME_SCHEMES,
  ...props.preferences.customSchemes,
])
const activeScheme = computed(() => resolveThemeScheme(props.preferences))
const canCreate = computed(
  () => props.preferences.customSchemes.length < MAX_CUSTOM_THEME_SCHEMES,
)
const isDirty = computed(() => {
  if (!draft.value) return false
  if (isNewDraft.value || !draftBaseline.value) return true
  return JSON.stringify(draft.value) !== JSON.stringify(draftBaseline.value)
})
const visibleError = computed(() => localError.value || props.errorMessage)
const deletingScheme = computed(() =>
  props.preferences.customSchemes.find((scheme) => scheme.id === deletingSchemeId.value),
)
const fallbackOptions = computed(() =>
  allSchemes.value
    .filter((scheme) => scheme.id !== deletingSchemeId.value)
    .map((scheme) => ({ value: scheme.id, label: scheme.name })),
)

watch(
  () => props.preferences.appearanceMode,
  (mode) => {
    if (mode === 'light' || mode === 'dark') variantMode.value = mode
  },
  { immediate: true },
)

function findScheme(schemeId: string) {
  return allSchemes.value.find((scheme) => scheme.id === schemeId)
}

function createSchemeId() {
  return `theme-${globalThis.crypto.randomUUID()}`
}

function createUniqueName(baseName: string) {
  const existingNames = new Set(allSchemes.value.map((scheme) => scheme.name))
  if (!existingNames.has(baseName)) return baseName

  let suffix = 2
  let candidate = `${baseName} ${suffix}`
  while (existingNames.has(candidate)) {
    suffix += 1
    candidate = `${baseName} ${suffix}`
  }
  return candidate.slice(0, MAX_THEME_NAME_LENGTH)
}

function createDraftFrom(source: ThemeScheme, name: string) {
  const nextScheme = cloneThemeScheme(source)
  nextScheme.schemaVersion = THEME_SCHEMA_VERSION
  nextScheme.id = createSchemeId()
  nextScheme.name = createUniqueName(name)
  nextScheme.isBuiltIn = false
  draft.value = nextScheme
  draftBaseline.value = undefined
  isNewDraft.value = true
  localError.value = ''
}

function createTheme() {
  if (!canCreate.value) return
  createDraftFrom(DEFAULT_THEME_SCHEME, '我的主题')
}

function duplicateTheme(schemeId: string) {
  if (!canCreate.value) return
  const source = findScheme(schemeId)
  if (!source) return
  createDraftFrom(source, `${source.name} 副本`)
}

function editTheme(schemeId: string) {
  const source = findScheme(schemeId)
  if (!source) return
  if (source.isBuiltIn) {
    duplicateTheme(source.id)
    return
  }

  draft.value = cloneThemeScheme(source)
  draftBaseline.value = cloneThemeScheme(source)
  isNewDraft.value = false
  localError.value = ''
}

async function save(input: UpdateApplicationSettingsInput) {
  isSaving.value = true
  localError.value = ''
  try {
    const saved = await props.saveSettings(input)
    if (!saved) localError.value = '设置保存失败，当前草稿已保留，请稍后重试。'
    return saved
  } finally {
    isSaving.value = false
  }
}

async function handleAppearanceChange(value: unknown) {
  const appearanceMode = value as ThemeAppearanceMode
  await save({
    themePreferences: {
      ...props.preferences,
      appearanceMode,
    },
  })
}

async function handleTranslucentChange(translucentSidebar: boolean) {
  await save({ translucentSidebar })
}

async function applySchemeSelection(schemeId: string) {
  if (schemeId === props.preferences.activeSchemeId) {
    cancelDraft()
    return
  }

  const saved = await save({
    themePreferences: {
      ...props.preferences,
      activeSchemeId: schemeId,
    },
  })
  if (saved) cancelDraft()
}

function requestSchemeSelection(schemeId: string) {
  if (isDirty.value) {
    pendingSchemeId.value = schemeId
    return
  }
  void applySchemeSelection(schemeId)
}

async function confirmDiscardAndSelect() {
  const schemeId = pendingSchemeId.value
  if (!schemeId) return
  const saved = await save({
    themePreferences: {
      ...props.preferences,
      activeSchemeId: schemeId,
    },
  })
  if (!saved) return

  pendingSchemeId.value = ''
  cancelDraft()
}

async function applyDraft() {
  if (!draft.value) return
  const name = draft.value.name.trim()
  if (!name) {
    localError.value = '请输入主题名称后再应用。'
    return
  }

  const nextScheme = {
    ...cloneThemeScheme(draft.value),
    name,
  }
  const customSchemes = isNewDraft.value
    ? [...props.preferences.customSchemes, nextScheme]
    : props.preferences.customSchemes.map((scheme) =>
        scheme.id === nextScheme.id ? nextScheme : scheme,
      )
  const saved = await save({
    themePreferences: {
      ...props.preferences,
      activeSchemeId: nextScheme.id,
      customSchemes,
    },
  })
  if (!saved) return

  draft.value = cloneThemeScheme(nextScheme)
  draftBaseline.value = cloneThemeScheme(nextScheme)
  isNewDraft.value = false
}

function resetAllDraft() {
  if (!draft.value) return
  draft.value = {
    ...cloneThemeScheme(DEFAULT_THEME_SCHEME),
    id: draft.value.id,
    name: draft.value.name,
    isBuiltIn: false,
  }
}

function cancelDraft() {
  draft.value = undefined
  draftBaseline.value = undefined
  isNewDraft.value = false
  localError.value = ''
}

/** 设置页导航在卸载编辑器前等待用户处理未保存草稿。 */
function requestLeave() {
  if (!isDirty.value) return Promise.resolve(true)
  leavePromptOpen.value = true
  return new Promise<boolean>((resolve) => {
    leaveResolver = resolve
  })
}

function confirmLeave() {
  leavePromptOpen.value = false
  cancelDraft()
  leaveResolver?.(true)
  leaveResolver = undefined
}

function cancelLeave() {
  leavePromptOpen.value = false
  leaveResolver?.(false)
  leaveResolver = undefined
}

function requestThemeRemoval(schemeId: string) {
  const scheme = props.preferences.customSchemes.find((item) => item.id === schemeId)
  if (!scheme) return
  deletingSchemeId.value = schemeId
  fallbackSchemeId.value =
    allSchemes.value.find((item) => item.id !== schemeId)?.id ?? DEFAULT_THEME_SCHEME.id
}

function closeDeleteModal() {
  deletingSchemeId.value = ''
  fallbackSchemeId.value = DEFAULT_THEME_SCHEME.id
}

async function confirmThemeRemoval() {
  const scheme = deletingScheme.value
  if (!scheme) return

  const customSchemes = props.preferences.customSchemes.filter(
    (item) => item.id !== scheme.id,
  )
  const activeSchemeId =
    scheme.id === props.preferences.activeSchemeId
      ? fallbackSchemeId.value
      : props.preferences.activeSchemeId
  const saved = await save({
    themePreferences: {
      ...props.preferences,
      activeSchemeId,
      customSchemes,
    },
  })
  if (!saved) return

  if (draft.value?.id === scheme.id) cancelDraft()
  closeDeleteModal()
}

defineExpose({ requestLeave })
</script>

<style scoped lang="scss">
.theme-studio {
  display: grid;
  gap: 28px;
}

.appearance-bar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 380px);
  align-items: center;
  gap: 28px;
  padding: 22px;
  border: 1px solid color-mix(in srgb, var(--dw-color-primary) 18%, var(--dw-color-border));
  border-radius: calc(var(--dw-radius) + 6px);
  background:
    radial-gradient(
      circle at top right,
      color-mix(in srgb, var(--dw-color-primary) 10%, transparent),
      transparent 46%
    ),
    var(--dw-color-surface);
}

.eyebrow {
  color: var(--dw-color-primary);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.appearance-bar h2 {
  margin: 5px 0 7px;
  color: var(--dw-color-text);
  font-size: 21px;
}

.appearance-bar p {
  margin: 0;
  color: var(--dw-color-text-secondary);
  font-size: 12px;
  line-height: 1.6;
}

.appearance-controls {
  display: grid;
  gap: 14px;
}

.appearance-controls :deep(.ant-segmented) {
  width: 100%;
}

.appearance-controls :deep(.ant-segmented-item) {
  flex: 1;
}

.translucent-control {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 16px;
}

.translucent-control > span {
  display: grid;
  gap: 3px;
}

.translucent-control strong {
  color: var(--dw-color-text);
  font-size: 13px;
}

.translucent-control small {
  color: var(--dw-color-text-secondary);
  font-size: 11px;
}

.studio-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--dw-color-text-secondary);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.studio-divider::before,
.studio-divider::after {
  height: 1px;
  flex: 1;
  background: var(--dw-color-border);
  content: '';
}

.editor-actions {
  position: sticky;
  bottom: -1px;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 14px 16px;
  border: 1px solid var(--dw-color-border);
  border-radius: calc(var(--dw-radius) + 4px);
  background: color-mix(in srgb, var(--dw-color-surface) 92%, transparent);
  box-shadow: var(--dw-shadow-soft);
  backdrop-filter: blur(16px);
}

.editor-actions > div:first-child {
  display: grid;
  gap: 3px;
}

.editor-actions strong {
  color: var(--dw-color-text);
  font-size: 13px;
}

.editor-actions span {
  color: var(--dw-color-text-secondary);
  font-size: 11px;
}

.editor-actions > div:last-child {
  display: flex;
  gap: 8px;
}

.modal-copy {
  margin: 0;
  color: var(--dw-color-text-secondary);
  line-height: 1.65;
}

.fallback-field {
  display: grid;
  gap: 8px;
  margin-top: 18px;
}

.fallback-field > span {
  color: var(--dw-color-text);
  font-size: 13px;
  font-weight: 650;
}

@media (max-width: 780px) {
  .appearance-bar {
    grid-template-columns: 1fr;
  }

  .editor-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .editor-actions > div:last-child {
    justify-content: flex-end;
  }
}
</style>
