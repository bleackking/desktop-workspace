<template>
  <Modal
    :open="Boolean(props.item)"
    :title="copy.title"
    centered
    :width="440"
    :mask="{ enabled: true, blur: false }"
    transition-name="dw-dialog-fade"
    :styles="modalStyles"
    @cancel="emit('cancel')"
  >
    <div class="removal-confirmation">
      <div class="removal-icon" aria-hidden="true">
        <DeleteOutlined />
      </div>
      <div>
        <h2>{{ copy.heading }}</h2>
        <p>{{ copy.description }}</p>
        <div class="item-title">{{ props.item?.title || copy.fallbackTitle }}</div>
      </div>
    </div>

    <template #footer>
      <div class="confirmation-actions">
        <Button size="large" @click="emit('cancel')">取消</Button>
        <Button danger type="primary" size="large" @click="emit('confirm')">
          {{ copy.confirmText }}
        </Button>
      </div>
    </template>
  </Modal>
</template>

<script setup lang="ts">
/** 统一承载移至回收站与彻底删除确认，避免两套弹窗样式和交互产生偏差。 */
import { computed } from 'vue'
import { DeleteOutlined } from '@antdv-next/icons'
import { Button, Modal, type ModalProps } from 'antdv-next'
import type { ItemDetail } from '@shared/items'

type RemovalMode = 'trash' | 'purge'

interface RemovalCopy {
  title: string
  heading: string
  description: string
  fallbackTitle: string
  confirmText: string
}

const props = defineProps<{
  item: ItemDetail | undefined
  mode: RemovalMode
}>()
const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const removalCopy = {
  trash: {
    title: '删除笔记',
    heading: '移至回收站？',
    description: '删除后可在回收站恢复；超过 7 天将按进入顺序自动彻底删除。',
    fallbackTitle: '无标题笔记',
    confirmText: '移至回收站',
  },
  purge: {
    title: '彻底删除',
    heading: '彻底删除？',
    description: '此操作不可恢复，条目将从本机永久清除。',
    fallbackTitle: '无标题条目',
    confirmText: '彻底删除',
  },
} as const satisfies Record<RemovalMode, RemovalCopy>

const copy = computed(() => removalCopy[props.mode])
const modalStyles: ModalProps['styles'] = {
  mask: {
    background: 'var(--dw-color-overlay)',
  },
  container: {
    overflow: 'hidden',
    padding: 0,
    border: '1px solid var(--dw-color-border)',
    borderRadius: '16px',
    background: 'var(--dw-color-surface-elevated)',
    boxShadow: 'var(--dw-shadow-strong)',
  },
  header: {
    margin: 0,
    padding: '22px 24px 8px',
    background: 'var(--dw-color-surface-elevated)',
  },
  body: {
    padding: '12px 24px 0',
    background: 'var(--dw-color-surface-elevated)',
  },
  footer: {
    margin: 0,
    padding: '24px',
    background: 'var(--dw-color-surface-elevated)',
  },
}
</script>

<style scoped lang="scss">
.removal-confirmation {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 16px;
}

.removal-icon {
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  border-radius: 12px;
  color: var(--dw-color-error);
  background: var(--dw-color-error-soft);
  font-size: 19px;
}

.removal-confirmation h2 {
  margin: 1px 0 6px;
  color: var(--dw-color-text);
  font-size: 18px;
  font-weight: 650;
}

.removal-confirmation p {
  margin: 0;
  color: var(--dw-color-text-secondary);
  font-size: 13px;
  line-height: 1.6;
}

.item-title {
  margin-top: 14px;
  padding: 9px 11px;
  overflow: hidden;
  border: 1px solid var(--dw-color-border);
  border-radius: 8px;
  color: var(--dw-color-text);
  background: var(--dw-color-surface-muted);
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.confirmation-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.confirmation-actions :deep(.ant-btn) {
  min-width: 100px;
  height: 40px;
}
</style>
