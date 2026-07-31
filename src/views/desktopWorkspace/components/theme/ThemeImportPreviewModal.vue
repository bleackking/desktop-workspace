<template>
  <Modal
    :open="open"
    centered
    title="预览导入主题"
    ok-text="导入为新主题"
    cancel-text="取消"
    :confirm-loading="pending"
    :ok-button-props="{ disabled: !preview }"
    @ok="$emit('confirm')"
    @cancel="$emit('cancel')"
  >
    <template v-if="preview">
      <dl class="theme-file-summary">
        <div>
          <dt>主题名称</dt>
          <dd>{{ preview.scheme.name }}</dd>
        </div>
        <div>
          <dt>文件版本</dt>
          <dd>v{{ preview.schemaVersion }}</dd>
        </div>
      </dl>

      <div class="variant-previews" aria-label="浅色与深色主题色预览">
        <div
          v-for="mode in variantModes"
          :key="mode"
          class="variant-preview"
          :style="resolveVariantStyle(mode)"
        >
          <span>{{ mode === 'light' ? '浅色' : '深色' }}</span>
          <strong>示例文字</strong>
          <i />
        </div>
      </div>

      <section class="coverage" aria-labelledby="theme-coverage-heading">
        <h3 id="theme-coverage-heading">包含内容</h3>
        <ul>
          <li v-for="item in preview.coverage" :key="item">{{ item }}</li>
        </ul>
      </section>

      <Alert
        v-if="contrastIssues.length"
        :type="hasCriticalIssue ? 'error' : 'warning'"
        show-icon
        :message="
          hasCriticalIssue
            ? '存在关键对比度问题，导入后需调整才能应用。'
            : '部分辅助颜色对比度偏低，建议导入后调整。'
        "
      >
        <template #description>
          <ul class="contrast-list">
            <li v-for="issue in contrastIssues" :key="`${issue.variantMode}-${issue.key}`">
              {{ issue.variantMode === 'light' ? '浅色' : '深色' }}：{{ issue.message }}
            </li>
          </ul>
        </template>
      </Alert>

      <p class="import-note">
        导入会生成新的主题 ID，不覆盖同名或同 ID 主题；确认后仍需点击“应用主题”保存。
      </p>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Alert, Modal } from 'antdv-next'
import type { ThemeImportPreview } from '@shared/theme'
import type { ThemeContrastIssue, ThemeVariantMode } from '@shared/themeAccessibility'

const props = defineProps<{
  open: boolean
  preview?: ThemeImportPreview
  contrastIssues: readonly ThemeContrastIssue[]
  pending: boolean
}>()

defineEmits<{
  confirm: []
  cancel: []
}>()

const variantModes: readonly ThemeVariantMode[] = ['light', 'dark']
const hasCriticalIssue = computed(() =>
  props.contrastIssues.some((issue) => issue.severity === 'critical'),
)

function resolveVariantStyle(mode: ThemeVariantMode) {
  const colors = props.preview?.scheme[mode].colors
  if (!colors) return {}
  return {
    '--preview-background': colors.surface,
    '--preview-text': colors.text,
    '--preview-accent': colors.primary,
    '--preview-border': colors.border,
  }
}
</script>

<style scoped lang="scss">
.theme-file-summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin: 0 0 16px;
}

.theme-file-summary > div {
  padding: 12px;
  border: 1px solid var(--dw-color-border);
  border-radius: var(--dw-radius);
  background: var(--dw-color-surface-muted);
}

dt {
  color: var(--dw-color-text-secondary);
  font-size: 11px;
}

dd {
  margin: 4px 0 0;
  color: var(--dw-color-text);
  font-weight: 650;
}

.variant-previews {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.variant-preview {
  position: relative;
  display: grid;
  gap: 4px;
  min-height: 76px;
  padding: 12px;
  overflow: hidden;
  border: 1px solid var(--preview-border);
  border-radius: var(--dw-radius);
  color: var(--preview-text);
  background: var(--preview-background);
}

.variant-preview span {
  font-size: 11px;
  opacity: 0.72;
}

.variant-preview i {
  position: absolute;
  right: 12px;
  bottom: 12px;
  width: 28px;
  height: 8px;
  border-radius: 999px;
  background: var(--preview-accent);
}

.coverage {
  margin: 16px 0;
}

.coverage h3 {
  margin: 0 0 8px;
  color: var(--dw-color-text);
  font-size: 13px;
}

.coverage ul,
.contrast-list {
  margin: 0;
  padding-left: 20px;
  color: var(--dw-color-text-secondary);
  font-size: 12px;
  line-height: 1.7;
}

.import-note {
  margin: 14px 0 0;
  color: var(--dw-color-text-secondary);
  font-size: 12px;
  line-height: 1.6;
}

@media (max-width: 560px) {
  .theme-file-summary,
  .variant-previews {
    grid-template-columns: 1fr;
  }
}
</style>
