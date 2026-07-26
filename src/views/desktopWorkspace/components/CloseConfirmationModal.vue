<script setup lang="ts">
/** 主窗口关闭确认：收集退出方式，并将最终决定交还 Electron 主进程执行。 */
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { InfoCircleFilled } from '@antdv-next/icons'
import {
  Button,
  Checkbox,
  Modal,
  Radio,
  RadioGroup,
  type ModalProps,
} from 'antdv-next'
import type { MainWindowCloseBehavior } from '../../../../shared/settings'

const isMacOS = window.desktopWorkspace.app.platform === 'macos'
const isOpen = ref(false)
const isSubmitting = ref(false)
const selectedBehavior = ref<MainWindowCloseBehavior>('quit')
const doNotAskAgain = ref(false)
const modalStyles: ModalProps['styles'] = {
  mask: {
    background: 'rgb(6 12 22 / 58%)',
  },
  container: {
    overflow: 'hidden',
    padding: 0,
    border: '1px solid var(--dw-color-border)',
    borderRadius: '14px',
    background: 'var(--dw-color-surface)',
    boxShadow: '0 22px 56px rgb(0 0 0 / 28%)',
  },
  header: {
    margin: 0,
    padding: '24px 28px 12px',
    background: 'var(--dw-color-surface)',
  },
  body: {
    padding: '6px 28px 0',
    background: 'var(--dw-color-surface)',
  },
  footer: {
    margin: 0,
    padding: '24px 28px 28px',
    background: 'var(--dw-color-surface)',
  },
}
let removeCloseRequestedListener: (() => void) | undefined
let resolveModalClosed: (() => void) | undefined

function handleCloseRequested(defaultBehavior: MainWindowCloseBehavior) {
  selectedBehavior.value = defaultBehavior
  doNotAskAgain.value = false
  isOpen.value = true
}

function closeModal() {
  return new Promise<void>((resolve) => {
    resolveModalClosed = resolve
    isOpen.value = false
  })
}

function handleAfterClose() {
  resolveModalClosed?.()
  resolveModalClosed = undefined
}

async function handleConfirm() {
  const decision = {
    action: selectedBehavior.value,
    doNotAskAgain: doNotAskAgain.value,
  }
  isSubmitting.value = true
  try {
    await closeModal()
    await window.desktopWorkspace.windows.resolveClose(decision)
  } finally {
    isSubmitting.value = false
  }
}

async function handleCancel() {
  if (isSubmitting.value) return
  isOpen.value = false
  await window.desktopWorkspace.windows.resolveClose({
    action: 'cancel',
    doNotAskAgain: false,
  })
}

onMounted(() => {
  removeCloseRequestedListener =
    window.desktopWorkspace.windows.onCloseRequested(handleCloseRequested)
})

onBeforeUnmount(() => {
  removeCloseRequestedListener?.()
})
</script>

<template>
  <Modal
    v-model:open="isOpen"
    :title="isMacOS ? '关闭桌面工作台' : '温馨提示'"
    centered
    destroy-on-hidden
    :width="500"
    :closable="!isSubmitting"
    :keyboard="!isSubmitting"
    :mask="{ enabled: true, blur: true, closable: false }"
    :after-close="handleAfterClose"
    :styles="modalStyles"
    @cancel="handleCancel"
  >
    <div class="close-confirmation">
      <div class="information-icon" aria-hidden="true">
        <InfoCircleFilled />
      </div>

      <p class="confirmation-title">请确认您希望进行的操作：</p>

      <RadioGroup
        v-model:value="selectedBehavior"
        class="behavior-options"
        name="main-window-close-behavior"
      >
        <Radio value="quit">{{ isMacOS ? '退出桌面工作台' : '退出应用' }}</Radio>
        <Radio value="tray">
          {{ isMacOS ? '关闭窗口，应用继续运行' : '最小化到托盘' }}
        </Radio>
      </RadioGroup>

      <Checkbox v-model:checked="doNotAskAgain" class="remember-choice">
        不再提示
      </Checkbox>
    </div>

    <template #footer>
      <div class="confirmation-actions">
        <Button
          v-if="isMacOS"
          size="large"
          :disabled="isSubmitting"
          @click="handleCancel"
        >
          取消
        </Button>
        <Button
          type="primary"
          size="large"
          :loading="isSubmitting"
          @click="handleConfirm"
        >
          确定
        </Button>
        <Button
          v-if="!isMacOS"
          size="large"
          :disabled="isSubmitting"
          @click="handleCancel"
        >
          取消
        </Button>
      </div>
    </template>
  </Modal>
</template>

<style scoped lang="scss">
.close-confirmation {
  display: grid;
  justify-items: center;
  color: var(--dw-color-text);
}

.information-icon {
  position: relative;
  display: grid;
  width: 72px;
  height: 72px;
  margin: 12px 0 24px;
  place-items: center;
  border-radius: 50%;
  color: #ff8a1f;
  background: rgb(255 138 31 / 8%);
  font-size: 28px;

  &::before,
  &::after {
    position: absolute;
    border: 1px solid rgb(255 138 31 / 18%);
    border-radius: 50%;
    content: '';
  }

  &::before {
    inset: -12px;
  }

  &::after {
    inset: -24px;
  }
}

.confirmation-title {
  margin: 0 0 24px;
  color: var(--dw-color-text);
  font-size: 17px;
  font-weight: 650;
}

.behavior-options {
  display: flex;
  justify-content: center;
  gap: 32px;
}

.remember-choice {
  justify-self: start;
  margin-top: 32px;
  color: var(--dw-color-text-secondary);
}

.confirmation-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;

  :deep(.ant-btn) {
    width: 100%;
    height: 46px;
  }
}
</style>
