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
        <span>应用更新</span>
        <span class="update-channel">稳定版</span>
      </div>
    </template>

    <section class="update-dialog">
      <div :class="['update-icon', updateStatus.phase]" aria-hidden="true">
        <CheckCircleFilled
          v-if="updateStatus.phase === 'downloaded' || updateStatus.phase === 'installing'"
        />
        <CloudDownloadOutlined v-else />
      </div>

      <h2>{{ dialogTitle }}</h2>
      <p class="update-description">{{ dialogDescription }}</p>

      <div class="version-comparison">
        <div>
          <span>当前版本</span>
          <strong>v{{ updateStatus.currentVersion }}</strong>
        </div>
        <span class="version-arrow">→</span>
        <div>
          <span>最新版本</span>
          <strong>v{{ updateStatus.availableVersion || '—' }}</strong>
        </div>
      </div>

      <section v-if="updateStatus.availableVersion" class="release-notes-panel">
        <h3>本次更新内容</h3>
        <article
          class="release-notes-content"
          aria-label="本次更新内容"
          @click="handleReleaseNotesLink"
          v-html="renderedReleaseNotes"
        ></article>
      </section>

      <div v-if="updateStatus.phase === 'downloading'" class="download-progress">
        <div class="progress-heading">
          <span>下载进度</span>
          <strong>{{ progressPercent }}%</strong>
        </div>
        <Progress
          :percent="progressPercent"
          status="active"
          :show-info="false"
          :stroke-width="9"
          stroke-color="var(--dw-color-primary)"
        />
        <p>{{ downloadSizeText }}</p>
      </div>
    </section>

    <template #footer>
      <div class="update-actions">
        <template v-if="updateStatus.phase === 'available'">
          <Button size="large" @click="handleDismiss">稍后更新</Button>
          <Button type="primary" size="large" :loading="isStartingDownload" @click="handleDownload">
            下载更新
          </Button>
        </template>

        <Button v-else-if="updateStatus.phase === 'downloading'" size="large" disabled>
          正在下载…
        </Button>

        <Button
          v-else-if="updateStatus.phase === 'downloaded' || updateStatus.phase === 'installing'"
          type="primary"
          size="large"
          disabled
        >
          正在安装并重启…
        </Button>

        <template v-else>
          <Button size="large" @click="handleDismiss">关闭</Button>
          <Button type="primary" size="large" :loading="isRetrying" @click="handleRetry">
            重新检查
          </Button>
        </template>
      </div>
    </template>
  </Modal>
</template>

<script setup lang="ts">
/** 更新确认弹窗：用户确认下载后，自动衔接静默安装与应用重启。 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { CheckCircleFilled, CloudDownloadOutlined } from '@antdv-next/icons'
import { Button, Modal, Progress, type ModalProps } from 'antdv-next'
import type { ApplicationUpdateStatus } from '@shared/ipc'
import { isSafeExternalUrl, renderMarkdown } from '@/utils/markdown'

const updateStatus = ref<ApplicationUpdateStatus>({
  phase: 'idle',
  currentVersion: '',
})
const isDismissed = ref(false)
const isStartingDownload = ref(false)
const isRetrying = ref(false)
const hasStartedDownload = ref(false)
const emit = defineEmits<{
  install: []
}>()
const progressPercent = computed(() => Math.round(updateStatus.value.progressPercent ?? 0))
const renderedReleaseNotes = computed(() =>
  renderMarkdown(updateStatus.value.releaseNotes?.trim() || '本次更新暂未提供详细说明。'),
)
const canDismiss = computed(
  () => !['downloading', 'downloaded', 'installing'].includes(updateStatus.value.phase),
)
const isVisible = computed(() => {
  if (isDismissed.value) return false
  if (
    ['available', 'downloading', 'downloaded', 'installing'].includes(updateStatus.value.phase)
  ) {
    return true
  }
  return updateStatus.value.phase === 'error' && hasStartedDownload.value
})
const dialogTitle = computed(() => {
  if (updateStatus.value.phase === 'available') {
    return `发现新版本 v${updateStatus.value.availableVersion}`
  }
  if (updateStatus.value.phase === 'downloading') return '正在下载新版本'
  if (updateStatus.value.phase === 'downloaded') return '新版本已下载完成，正在准备安装'
  if (updateStatus.value.phase === 'installing') return '正在静默安装新版本'
  return '更新暂未完成'
})
const dialogDescription = computed(() => {
  if (updateStatus.value.phase === 'available') {
    return '确认下载后，应用将在下载完成时静默安装并自动重启。'
  }
  if (updateStatus.value.phase === 'downloading') {
    return '下载将在后台继续进行，完成后应用会自动保存内容并重启。'
  }
  if (
    updateStatus.value.phase === 'downloaded' ||
    updateStatus.value.phase === 'installing'
  ) {
    return `正在安装 v${updateStatus.value.availableVersion}，完成后应用将自动重新打开。`
  }
  return updateStatus.value.errorMessage || '暂时无法完成更新，请稍后重试。'
})
const downloadSizeText = computed(() => {
  const transferred = formatBytes(updateStatus.value.transferredBytes)
  const total = formatBytes(updateStatus.value.totalBytes)
  return transferred && total ? `${transferred} / ${total}` : '正在计算剩余下载量…'
})
const modalStyles: ModalProps['styles'] = {
  mask: { background: 'var(--dw-color-overlay)' },
  container: {
    overflow: 'hidden',
    padding: 0,
    border: '1px solid var(--dw-color-border)',
    borderRadius: '16px',
    background: 'var(--dw-color-surface-elevated)',
    boxShadow: 'var(--dw-shadow-strong)',
  },
  header: { margin: 0, padding: '22px 28px 14px', background: 'var(--dw-color-surface-elevated)' },
  body: { padding: '2px 28px 0', background: 'var(--dw-color-surface-elevated)' },
  footer: { margin: 0, padding: '24px 28px 28px', background: 'var(--dw-color-surface-elevated)' },
}
let removeUpdateStatusListener: (() => void) | undefined
let hasReceivedUpdateStatusEvent = false

function formatBytes(value?: number) {
  if (!value || value < 0) return ''
  const units = ['B', 'KB', 'MB', 'GB']
  const unitIndex = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1)
  const amount = value / 1024 ** unitIndex
  return `${amount >= 10 || unitIndex === 0 ? amount.toFixed(0) : amount.toFixed(1)} ${units[unitIndex]}`
}

function applyUpdateStatus(status: ApplicationUpdateStatus) {
  updateStatus.value = status
  if (status.phase === 'available' && !hasStartedDownload.value) isDismissed.value = false
  if (status.phase === 'downloaded' && hasStartedDownload.value) {
    hasStartedDownload.value = false
    emit('install')
  }
}

function handleStatusChanged(status: ApplicationUpdateStatus) {
  hasReceivedUpdateStatusEvent = true
  applyUpdateStatus(status)
}

async function handleReleaseNotesLink(event: MouseEvent) {
  const target = event.target as HTMLElement
  const anchor = target.closest('a')
  const href = anchor?.getAttribute('href') ?? ''
  if (!anchor) return
  event.preventDefault()
  if (isSafeExternalUrl(href)) {
    await window.desktopWorkspace.app.openExternal(href)
  }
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


onMounted(async () => {
  removeUpdateStatusListener = window.desktopWorkspace.app.onUpdateStatusChanged(handleStatusChanged)
  const initialStatus = await window.desktopWorkspace.app.getUpdateStatus()
  // 读取快照期间若已收到实时事件，以事件状态为准，避免较旧快照覆盖最新状态。
  if (!hasReceivedUpdateStatusEvent) applyUpdateStatus(initialStatus)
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
  color: var(--dw-color-primary-strong);
  background: var(--dw-color-primary-soft);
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
  color: var(--dw-color-primary);
  background: linear-gradient(145deg, var(--dw-color-primary-soft), transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dw-color-primary) 11%, transparent);
  font-size: 32px;
}

.update-icon.downloaded,
.update-icon.installing {
  color: var(--dw-color-success);
  background: linear-gradient(145deg, var(--dw-color-success-soft), transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dw-color-success) 14%, transparent);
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

  div:last-child { text-align: right; }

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
  color: var(--dw-color-primary);
  font-size: 18px;
}

.release-notes-panel {
  width: 100%;
  margin-top: 18px;
  overflow: hidden;
  border: 1px solid var(--dw-color-border);
  border-radius: 12px;
  background: var(--dw-color-surface-muted);
  text-align: left;

  > h3 {
    margin: 0;
    padding: 13px 16px;
    border-bottom: 1px solid var(--dw-color-border);
    color: var(--dw-color-text);
    font-size: 14px;
    font-weight: 700;
  }
}

.release-notes-content {
  max-height: 220px;
  padding: 14px 16px;
  overflow: auto;
  color: var(--dw-color-text-secondary);
  font-size: 13px;
  line-height: 1.7;

  :deep(h1),
  :deep(h2),
  :deep(h3) {
    margin: 16px 0 8px;
    color: var(--dw-color-text);
    font-size: 14px;
  }

  :deep(h1:first-child),
  :deep(h2:first-child),
  :deep(h3:first-child),
  :deep(p:first-child) {
    margin-top: 0;
  }

  :deep(p),
  :deep(ul),
  :deep(ol) {
    margin: 8px 0;
  }

  :deep(ul),
  :deep(ol) {
    padding-left: 22px;
  }

  :deep(a) {
    color: var(--dw-color-primary);
  }

  :deep(table) {
    width: 100%;
    border-collapse: collapse;
  }

  :deep(th),
  :deep(td) {
    padding: 6px 8px;
    border: 1px solid var(--dw-color-border);
  }
}

.download-progress {
  width: 100%;
  margin-top: 18px;
  padding: 16px 18px 14px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--dw-color-primary) 6%, transparent);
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

  strong { color: var(--dw-color-primary-strong); }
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
