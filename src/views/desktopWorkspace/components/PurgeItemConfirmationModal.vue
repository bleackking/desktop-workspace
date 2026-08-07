<template>
  <Modal
    :open="Boolean(props.item)"
    title="彻底删除"
    centered
    :width="440"
    :mask="{ enabled: true, blur: false }"
    transition-name="dw-dialog-fade"
    :styles="modalStyles"
    @cancel="emit('cancel')"
  >
    <div class="purge-confirmation">
      <div class="purge-icon" aria-hidden="true">
        <DeleteOutlined />
      </div>
      <div>
        <h2>彻底删除？</h2>
        <p>此操作不可恢复，条目将从本机永久清除。</p>
        <div class="item-title">{{ props.item?.title || '无标题条目' }}</div>
      </div>
    </div>

    <template #footer>
      <div class="confirmation-actions">
        <Button size="large" @click="emit('cancel')">取消</Button>
        <Button danger type="primary" size="large" @click="emit('confirm')">彻底删除</Button>
      </div>
    </template>
  </Modal>
</template>

<script setup lang="ts">
/** 回收站彻底删除确认：与软删除确认区分，避免误操作造成不可恢复损失。 */
import { DeleteOutlined } from '@antdv-next/icons'
import { Button, Modal, type ModalProps } from 'antdv-next'
import type { ItemDetail } from '@shared/items'

const props = defineProps<{
  item: ItemDetail | undefined
}>()
const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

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
.purge-confirmation {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 16px;
}

.purge-icon {
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  border-radius: 12px;
  color: var(--dw-color-error);
  background: var(--dw-color-error-soft);
  font-size: 19px;
}

.purge-confirmation h2 {
  margin: 1px 0 6px;
  color: var(--dw-color-text);
  font-size: 18px;
  font-weight: 650;
}

.purge-confirmation p {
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
