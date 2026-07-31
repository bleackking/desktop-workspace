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
            <small>{{ translucentSidebarDescription }}</small>
          </span>
          <Switch
            :checked="translucentSidebar && canUseTranslucentSidebar"
            :disabled="isSaving || !canUseTranslucentSidebar"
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

    <div class="theme-file-actions" aria-label="主题文件与恢复操作">
      <div>
        <strong>主题文件</strong>
        <span>导入仅创建本地草稿；有未保存修改时请先应用或取消。</span>
      </div>
      <div>
        <Button
          :disabled="isBusy || isDirty || !canCreate"
          @click="handleImportTheme"
        >
          导入主题
        </Button>
        <Button :disabled="isBusy" @click="handleExportTheme">导出当前主题</Button>
        <Button danger :disabled="isBusy" @click="restorePromptOpen = true">
          恢复默认主题
        </Button>
      </div>
    </div>

    <Alert
      v-if="localNotice"
      type="success"
      show-icon
      closable
      :message="localNotice"
      @close="localNotice = ''"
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

      <Alert
        v-if="draftContrastIssues.length"
        :type="hasCriticalDraftIssue ? 'error' : 'warning'"
        show-icon
        :message="
          hasCriticalDraftIssue
            ? '关键文字或焦点轮廓对比度不足，暂时无法应用。'
            : '部分辅助颜色对比度偏低，建议继续调整。'
        "
      >
        <template #description>
          <ul class="contrast-issues">
            <li
              v-for="issue in draftContrastIssues"
              :key="`${issue.variantMode}-${issue.key}`"
            >
              {{ issue.variantMode === 'light' ? '浅色' : '深色' }}：{{ issue.message }}
            </li>
          </ul>
        </template>
      </Alert>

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
            :disabled="!isDirty || hasCriticalDraftIssue"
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

    <ThemeImportPreviewModal
      :open="Boolean(importPreview)"
      :preview="importPreview"
      :contrast-issues="importContrastIssues"
      :pending="isFileOperationPending"
      @confirm="confirmThemeImport"
      @cancel="closeImportPreview"
    />

    <Modal
      :open="restorePromptOpen"
      centered
      title="恢复内置默认主题？"
      ok-text="恢复默认"
      cancel-text="取消"
      :confirm-loading="isSaving"
      @ok="confirmRestoreDefault"
      @cancel="restorePromptOpen = false"
    >
      <p class="modal-copy">
        应用将切回内置默认主题，并放弃当前未保存草稿；已保存的自定义主题不会被删除。
      </p>
    </Modal>
    <Modal
      :open="Boolean(pendingSchemeId)"
      centered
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
      centered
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
      centered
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
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Alert, Button, Modal, Segmented, Select, Switch } from 'antdv-next'
import type { ApplicationAppearanceCapabilities } from '@shared/ipc'
import type { UpdateApplicationSettingsInput } from '@shared/settings'
import { auditThemeSchemeContrast } from '@shared/themeAccessibility'
import {
  BUILT_IN_THEME_SCHEMES,
  DEFAULT_THEME_SCHEME,
  MAX_CUSTOM_THEME_SCHEMES,
  MAX_THEME_NAME_LENGTH,
  THEME_SCHEMA_VERSION,
  resolveThemeScheme,
  type ThemeAppearanceMode,
  type ThemeImportPreview,
  type ThemePreferences,
  type ThemeScheme,
} from '@shared/theme'
import { cloneThemeScheme } from '@/theme/themeUtilities'
import ThemeEditor from './ThemeEditor.vue'
import ThemeImportPreviewModal from './ThemeImportPreviewModal.vue'
import ThemePreview from './ThemePreview.vue'
import ThemeSchemeList from './ThemeSchemeList.vue'

type VariantMode = 'light' | 'dark'

const props = defineProps<{
  preferences: ThemePreferences
  translucentSidebar: boolean
  appearanceCapabilities?: ApplicationAppearanceCapabilities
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
const localNotice = ref('')
const isFileOperationPending = ref(false)
const importPreview = ref<ThemeImportPreview>()
const restorePromptOpen = ref(false)
const draft = ref<ThemeScheme>()
const draftBaseline = ref<ThemeScheme>()
const isNewDraft = ref(false)
const variantMode = ref<VariantMode>('light')
const systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)')
const systemPrefersDark = ref(systemThemeQuery.matches)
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
const isBusy = computed(() => isSaving.value || isFileOperationPending.value)
const canUseTranslucentSidebar = computed(
  () =>
    Boolean(props.appearanceCapabilities?.supportsTranslucentSidebar) &&
    !props.appearanceCapabilities?.prefersReducedTransparency,
)
const translucentSidebarDescription = computed(() => {
  if (!props.appearanceCapabilities?.supportsTranslucentSidebar) {
    return '当前系统不支持此窗口材质。'
  }
  if (props.appearanceCapabilities.prefersReducedTransparency) {
    return '系统已启用减少透明效果，当前不会显示半透明材质。'
  }
  return '使用当前系统提供的窗口材质。'
})
const draftContrastIssues = computed(() =>
  draft.value ? auditThemeSchemeContrast(draft.value) : [],
)
const hasCriticalDraftIssue = computed(() =>
  draftContrastIssues.value.some((issue) => issue.severity === 'critical'),
)
const importContrastIssues = computed(() =>
  importPreview.value ? auditThemeSchemeContrast(importPreview.value.scheme) : [],
)
const deletingScheme = computed(() =>
  props.preferences.customSchemes.find((scheme) => scheme.id === deletingSchemeId.value),
)
const fallbackOptions = computed(() =>
  allSchemes.value
    .filter((scheme) => scheme.id !== deletingSchemeId.value)
    .map((scheme) => ({ value: scheme.id, label: scheme.name })),
)

watch(
  [() => props.preferences.appearanceMode, systemPrefersDark],
  ([mode, prefersDark]) => {
    variantMode.value = mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode
  },
  { immediate: true },
)

function handleSystemThemeChange(event: MediaQueryListEvent) {
  systemPrefersDark.value = event.matches
}

onMounted(() => {
  // 跟随系统时，隔离预览应与应用当前实际使用的明暗方案保持一致。
  systemThemeQuery.addEventListener('change', handleSystemThemeChange)
})

onBeforeUnmount(() => {
  systemThemeQuery.removeEventListener('change', handleSystemThemeChange)
})

function findScheme(schemeId: string) {
  return allSchemes.value.find((scheme) => scheme.id === schemeId)
}

function createSchemeId() {
  return `theme-${globalThis.crypto.randomUUID()}`
}

function createUniqueName(baseName: string) {
  const existingNames = new Set(allSchemes.value.map((scheme) => scheme.name))
  const normalizedBase = baseName.trim().slice(0, MAX_THEME_NAME_LENGTH) || '导入主题'
  if (!existingNames.has(normalizedBase)) return normalizedBase

  const resolveCandidate = (suffix: number) => {
    const suffixText = ` ${suffix}`
    return `${normalizedBase.slice(0, MAX_THEME_NAME_LENGTH - suffixText.length)}${suffixText}`
  }
  let suffix = 2
  let candidate = resolveCandidate(suffix)
  while (existingNames.has(candidate)) {
    suffix += 1
    candidate = resolveCandidate(suffix)
  }
  return candidate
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

/** IPC 只接收纯对象，避免 Vue 响应式代理导致结构化克隆失败。 */
function createPreferencesInput(
  overrides: Partial<ThemePreferences> = {},
): ThemePreferences {
  const customSchemes = overrides.customSchemes ?? props.preferences.customSchemes
  return {
    appearanceMode: overrides.appearanceMode ?? props.preferences.appearanceMode,
    activeSchemeId: overrides.activeSchemeId ?? props.preferences.activeSchemeId,
    customSchemes: customSchemes.map(cloneThemeScheme),
  }
}
async function handleImportTheme() {
  if (!canCreate.value || isDirty.value) return
  isFileOperationPending.value = true
  localError.value = ''
  localNotice.value = ''
  try {
    const result = await window.desktopWorkspace.app.selectThemeImport()
    if (result.status === 'success') importPreview.value = result.data
    if (result.status === 'error') localError.value = result.message
  } catch {
    localError.value = '主题文件选择失败，请稍后重试。'
  } finally {
    isFileOperationPending.value = false
  }
}

async function handleExportTheme() {
  isFileOperationPending.value = true
  localError.value = ''
  localNotice.value = ''
  try {
    const result = await window.desktopWorkspace.app.exportTheme(activeScheme.value)
    if (result.status === 'success') localNotice.value = result.message
    if (result.status === 'error') localError.value = result.message
  } catch {
    localError.value = '主题导出失败，请稍后重试。'
  } finally {
    isFileOperationPending.value = false
  }
}

function closeImportPreview() {
  importPreview.value = undefined
}

function confirmThemeImport() {
  if (!importPreview.value || !canCreate.value) return
  createDraftFrom(importPreview.value.scheme, importPreview.value.scheme.name)
  closeImportPreview()
  localNotice.value = '主题已作为新草稿导入，请确认预览后应用。'
}

async function confirmRestoreDefault() {
  const saved = await save({
    themePreferences: createPreferencesInput({
      activeSchemeId: DEFAULT_THEME_SCHEME.id,
    }),
  })
  if (!saved) return
  restorePromptOpen.value = false
  cancelDraft()
  localNotice.value = '已恢复内置默认主题，自定义主题仍保留在本机。'
}
async function handleAppearanceChange(value: unknown) {
  const appearanceMode = value as ThemeAppearanceMode
  await save({
    themePreferences: createPreferencesInput({ appearanceMode }),
  })
}

async function handleTranslucentChange(translucentSidebar: boolean) {
  await save({ translucentSidebar })
}

async function applySchemeSelection(schemeId: string) {
  const scheme = findScheme(schemeId)
  if (!scheme || auditThemeSchemeContrast(scheme).some((issue) => issue.severity === 'critical')) {
    localError.value = '该主题的关键文字或焦点轮廓对比度不足，无法应用。'
    return
  }
  if (schemeId === props.preferences.activeSchemeId) {
    cancelDraft()
    return
  }

  const saved = await save({
    themePreferences: createPreferencesInput({ activeSchemeId: schemeId }),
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
  const scheme = findScheme(schemeId)
  if (!scheme || auditThemeSchemeContrast(scheme).some((issue) => issue.severity === 'critical')) {
    pendingSchemeId.value = ''
    localError.value = '该主题的关键文字或焦点轮廓对比度不足，无法应用。'
    return
  }
  const saved = await save({
    themePreferences: createPreferencesInput({ activeSchemeId: schemeId }),
  })
  if (!saved) return

  pendingSchemeId.value = ''
  cancelDraft()
}

async function applyDraft() {
  if (!draft.value) return
  if (hasCriticalDraftIssue.value) {
    localError.value = '请先修复关键对比度问题，再应用主题。'
    return
  }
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
    themePreferences: createPreferencesInput({
      activeSchemeId: nextScheme.id,
      customSchemes,
    }),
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
    themePreferences: createPreferencesInput({
      activeSchemeId,
      customSchemes,
    }),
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

.theme-file-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 14px 16px;
  border: 1px solid var(--dw-color-border);
  border-radius: calc(var(--dw-radius) + 2px);
  background: var(--dw-color-surface-muted);
}

.theme-file-actions > div:first-child {
  display: grid;
  gap: 3px;
}

.theme-file-actions strong {
  color: var(--dw-color-text);
  font-size: 13px;
}

.theme-file-actions span {
  color: var(--dw-color-text-secondary);
  font-size: 11px;
}

.theme-file-actions > div:last-child {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.contrast-issues {
  margin: 0;
  padding-left: 18px;
  line-height: 1.65;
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

  .theme-file-actions,
  .editor-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .editor-actions > div:last-child {
    justify-content: flex-end;
  }
}
</style>
