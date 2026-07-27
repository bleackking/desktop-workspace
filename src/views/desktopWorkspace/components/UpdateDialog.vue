<template>
  <Modal
    :open="isVisible"
    centered
    destroy-on-hidden
    :width="520"
    :closable="canDismiss"
    :keyboard="canDismiss"
    :mask="{ enabled: true, blur: true, closable: canDismiss }"
    :styles="modalStyles"
    @cancel="handleDismiss"
  >
    <template #title>
      <div class="update-dialog-title">
        <span>????</span>
        <span class="update-channel">???</span>
      </div>
    </template>

    <section class="update-dialog">
      <div :class="['update-icon', updateStatus.phase]" aria-hidden="true">
        <CheckCircleFilled v-if="updateStatus.phase === 'downloaded'" />
        <CloudDownloadOutlined v-else />
      </div>

      <template v-if="updateStatus.phase === 'available'">
        <h2>????? v{{ updateStatus.availableVersion }}</h2>
        <p class="update-description">?????????????????????????</p>
      </template>

      <template v-else-if="updateStatus.phase === 'downloading'">
        <h2>???????</h2>
        <p class="update-description">???????????????????</p>
      </template>

      <template v-else-if="updateStatus.phase === 'downloaded'">
        <h2>????????</h2>
        <p class="update-description">???????? v{{ updateStatus.availableVersion }}???????????</p>
      </template>

      <template v-else>
        <h2>??????</h2>
        <p class="update-description">{{ updateStatus.errorMessage }}</p>
      </template>

      <div class="version-comparison">
        <div>
          <span>????</span>
          <strong>v{{ updateStatus.currentVersion }}</strong>
        </div>
        <span class="version-arrow">?</span>
        <div>
          <span>????</span>
          <strong>v{{ updateStatus.availableVersion || '?' }}</strong>
        </div>
      </div>

      <div v-if="updateStatus.phase === 'downloading'" class="download-progress">
        <div class="progress-heading">
          <span>????</span>
          <strong>{{ progressPercent }}%</strong>
        </div>
        <Progress
          :percent="progressPercent"
          status="active"
          :show-info="false"
          :stroke-width="9"
          stroke-color="#3574f6"
        />
        <p>{{ downloadSizeText }}</p>
      </div>
    </section>

    <template #footer>
      <div class="update-actions">
        <template v-if="updateStatus.phase === 'available'">
          <Button size="large" @click="handleDismiss">????</Button>
          <Button type="primary" size="large" :loading="isStartingDownload" @click="handleDownload">
            ????
          </Button>
        </template>

        <Button v-else-if="updateStatus.phase === 'downloading'" size="large" disabled>
          ?????
        </Button>

        <template v-else-if="updateStatus.phase === 'downloaded'">
          <Button size="large" @click="handleDismiss">????</Button>
          <Button type="primary" size="large" @click="handleInstall">?????</Button>
        </template>

        <template v-else>
          <Button size="large" @click="handleDismiss">??</Button>
          <Button type="primary" size="large" :loading="isRetrying" @click="handleRetry">????</Button>
        </template>
      </div>
    </template>
  </Modal>
</template>

<script setup lang="ts">
/** ??????????????????????????????? */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { CheckCircleFilled, CloudDownloadOutlined } from '@antdv-next/icons'
import { Button, Modal, Progress, type ModalProps } from 'antdv-next'
import type { ApplicationUpdateStatus } from '@shared/ipc'

const updateStatus = ref<ApplicationUpdateStatus>({
  phase: 'idle',
  currentVersion: '',
})
const isDismissed = ref(false)
const isStartingDownload = ref(false)
const isRetrying = ref(false)
const hasStartedDownload = ref(false)
const progressPercent = computed(() => Math.round(updateStatus.value.progressPercent ?? 0))
const canDismiss = computed(() => updateStatus.value.phase !== 'downloading')
const isVisible = computed(() => {
  if (isDismissed.value) return false
  if (['available', 'downloading', 'downloaded'].includes(updateStatus.value.phase)) return true
  return updateStatus.value.phase === 'error' && hasStartedDownload.value
})
const downloadSizeText = computed(() => {
  const transferred = formatBytes(updateStatus.value.transferredBytes)
  const total = formatBytes(updateStatus.value.totalBytes)
  return transferred && total ? `${transferred} / ${total}` : '??????????'
})
const modalStyles: ModalProps['styles'] = {
  mask: {
    background: 'rgb(6 12 22 / 58%)',
  },
  container: {
    overflow: 'hidden',
    padding: 0,
    border: '1px solid var(--dw-color-border)',
    borderRadius: '16px',
    background: 'var(--dw-color-surface)',
    boxShadow: '0 24px 64px rgb(0 0 0 / 30%)',
  },
  header: {
    margin: 0,
    padding: '22px 28px 14px',
    background: 'var(--dw-color-surface)',
  },
  body: {
    padding: '2px 28px 0',
    background: 'var(--dw-color-surface)',
  },
  footer: {
    margin: 0,
    padding: '24px 28px 28px',
    background: 'var(--dw-color-surface)',
  },
}
let removeUpdateStatusListener: (() => void) | undefined

function formatBytes(value?: number) {
  if (!value || value < 0) return ''
  const units = ['B', 'KB', 'MB', 'GB']
  const unitIndex = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1)
  const amount = value / 1024 ** unitIndex
  return `${amount >= 10 || unitIndex === 0 ? amount.toFixed(0) : amount.toFixed(1)} ${units[unitIndex]}`
}

function handleStatusChanged(status: ApplicationUpdateStatus) {
  updateStatus.value = status
  if (status.phase === 'available' && !hasStartedDownload.value) isDismissed.value = false
  if (status.phase === 'downloaded') hasStartedDownload.value = false
}

function handleDismiss() {
  if (!canDismiss.value) return
  isDismissed.value = true
}

async function handleDownload() {
  isStartingDownload.value = true
  hasStartedDownload.value = true
  try {
    await window.desktopWorkspace.app.downloadUpdate()
  } finally {
    isStartingDownload.value = false
  }
}

async function handleRetry() {
  isRetrying.value = true
  hasStartedDownload.value = false
  try {
    await window.desktopWorkspace.app.checkForUpdates()
  } finally {
    isRetrying.value = false
  }
}

async function handleInstall() {
  await window.desktopWorkspace.app.installUpdate()
}

onMounted(async () => {
  updateStatus.value = await window.desktopWorkspace.app.getUpdateStatus()
  removeUpdateStatusListener = window.desktopWorkspace.app.onUpdateStatusChanged(handleStatusChanged)
})

onBeforeUnmount(() => {
  removeUpdateStatusListener?.()
})
</script>

<style scoped lang="scss">
.update-dialog-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--dw-color-text);
  font-size: 18px;
  font-weight: 700;
}

.update-channel {
  padding: 3px 8px;
  border-radius: 999px;
  color: #2765e7;
  background: rgb(53 116 246 / 10%);
  font-size: 12px;
  font-weight: 600;
}

.update-dialog {
  display: grid;
  justify-items: center;
  color: var(--dw-color-text);
  text-align: center;
}

.update-icon {
  display: grid;
  width: 76px;
  height: 76px;
  margin: 10px 0 22px;
  place-items: center;
  border-radius: 26px;
  color: #3574f6;
  background: linear-gradient(145deg, rgb(69 134 255 / 18%), rgb(53 116 246 / 6%));
  box-shadow: inset 0 0 0 1px rgb(53 116 246 / 11%);
  font-size: 32px;
}

.update-icon.downloaded {
  color: #19a974;
  background: linear-gradient(145deg, rgb(25 169 116 / 18%), rgb(25 169 116 / 6%));
  box-shadow: inset 0 0 0 1px rgb(25 169 116 / 14%);
}

h2 {
  margin: 0;
  color: var(--dw-color-text);
  font-size: 20px;
  line-height: 1.45;
}

.update-description {
  max-width: 390px;
  margin: 10px 0 22px;
  color: var(--dw-color-text-secondary);
  font-size: 14px;
  line-height: 1.7;
}

.version-comparison {
  display: grid;
  width: 100%;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 10px;
  padding: 14px 18px;
  border: 1px solid var(--dw-color-border);
  border-radius: 12px;
  background: var(--dw-color-surface-muted);
  text-align: left;

  div:last-child {
    text-align: right;
  }

  span:not(.version-arrow) {
    display: block;
    margin-bottom: 4px;
    color: var(--dw-color-text-secondary);
    font-size: 12px;
  }

  strong {
    color: var(--dw-color-text);
    font-size: 15px;
  }
}

.version-arrow {
  color: #4b80ed;
  font-size: 18px;
}

.download-progress {
  width: 100%;
  margin-top: 18px;
  padding: 16px 18px 14px;
  border-radius: 12px;
  background: rgb(53 116 246 / 6%);
  text-align: left;

  p {
    margin: 8px 0 0;
    color: var(--dw-color-text-secondary);
    font-size: 12px;
  }
}

.progress-heading {
  display: flex;
  justify-content: space-between;
  margin-bottom: 10px;
  color: var(--dw-color-text-secondary);
  font-size: 13px;

  strong {
    color: #2765e7;
  }
}

.update-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;

  :deep(.ant-btn) {
    width: 100%;
    height: 46px;
  }
}
</style>
