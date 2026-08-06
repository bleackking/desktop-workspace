<template>
  <div class="data-safety-settings">

    <section class="data-card automatic-backup-card">
      <div class="card-copy">
        <strong>自动备份</strong>
        <span> 默认关闭。选择频率和保留份数后开启，应用会在本地备份目录生成完整 JSON 快照。 </span>
        <span> 最近自动备份：{{ formatDateTime(dataStatus?.recentAutomaticBackupAt) }} </span>
      </div>
      <div class="automatic-backup-controls">
        <Select
          :value="settings?.automaticBackupFrequency"
          placeholder="选择频率"
          :disabled="settings?.automaticBackupEnabled"
          allow-clear
          :options="[
            { value: 'daily', label: '每天' },
            { value: 'weekly', label: '每周' },
            { value: 'monthly', label: '每月' },
          ]"
          @change="handleBackupFrequencyChange"
        />
        <InputNumber
          :value="settings?.automaticBackupRetention"
          :min="1"
          :max="100"
          :step="1"
          placeholder="保留份数"
          :disabled="settings?.automaticBackupEnabled"
          @change="handleBackupRetentionChange"
        />
        <label class="automatic-backup-toggle">
          <span>启用</span>
          <Switch
            :checked="settings?.automaticBackupEnabled"
            :disabled="!automaticBackupConfigured && !settings?.automaticBackupEnabled"
            @change="handleAutomaticBackupToggle"
          />
        </label>
      </div>
    </section>

    <section class="data-card">
      <div class="card-copy">
        <strong>完整 JSON 备份</strong>
        <span>包含条目、分类、标签、提醒、应用设置和便签窗口状态。</span>
      </div>
      <div class="card-actions">
        <Button
          type="primary"
          :loading="activeOperation === 'export'"
          :disabled="Boolean(activeOperation && activeOperation !== 'export')"
          @click="exportBackup"
        >
          导出备份
        </Button>
        <Button
          danger
          :loading="activeOperation === 'select'"
          :disabled="Boolean(activeOperation && activeOperation !== 'select')"
          @click="selectRestoreFile"
        >
          从备份恢复
        </Button>
      </div>
    </section>

    <section class="data-card">
      <div class="card-copy">
        <strong>Markdown 批量导出</strong>
        <span> 将所有未删除条目分别导出为 Markdown 文件，保留标题、分类、标签和时间元数据。 </span>
      </div>
      <Button
        :loading="activeOperation === 'markdown'"
        :disabled="Boolean(activeOperation && activeOperation !== 'markdown')"
        @click="exportMarkdown"
      >
        导出全部 Markdown
      </Button>
    </section>

    <section class="data-card">
      <div class="card-copy">
        <strong>本地数据目录</strong>
        <code>{{ dataStatus?.dataDirectory || '正在读取…' }}</code>
      </div>
      <div class="card-actions">
        <Button :disabled="Boolean(activeOperation)" @click="dataDirectoryModalOpen = true">
          更改目录
        </Button>
        <Button
          :loading="activeOperation === 'open-data'"
          :disabled="Boolean(activeOperation && activeOperation !== 'open-data')"
          @click="openDirectory('data')"
        >
          打开目录
        </Button>
      </div>
    </section>

    <section class="data-card">
      <div class="card-copy">
        <strong>恢复前快照目录</strong>
        <code>{{ dataStatus?.backupDirectory || '正在读取…' }}</code>
        <span> 最近快照：{{ formatDateTime(dataStatus?.recentBackupAt, '尚无快照') }} </span>
      </div>
      <Button
        :loading="activeOperation === 'open-backup'"
        :disabled="Boolean(activeOperation && activeOperation !== 'open-backup')"
        @click="openDirectory('backup')"
      >
        打开目录
      </Button>
    </section>

    <section class="data-card diagnostics-card">
      <div class="card-copy">
        <strong>脱敏诊断日志</strong>
        <span>仅包含迁移、提醒调度、快捷键和错误类型，不记录正文、标题、标签或完整提醒原文。</span>
      </div>
      <Button
        :loading="activeOperation === 'diagnostics'"
        :disabled="Boolean(activeOperation && activeOperation !== 'diagnostics')"
        @click="exportDiagnostics"
      >
        导出诊断日志
      </Button>
    </section>

    <Alert
      class="privacy-alert"
      type="info"
      show-icon
      title="隐私说明"
      description="所有业务数据默认仅保存在本机，不上传正文、标题、标签或提醒原文。备份文件由你自行保管，请避免发送给不受信任的人。"
    />

    <Modal
      v-model:open="restoreModalOpen"
      centered
      title="确认覆盖当前数据"
      ok-text="生成快照并恢复"
      cancel-text="取消"
      :ok-button-props="{ danger: true }"
      :confirm-loading="activeOperation === 'restore'"
      :mask="{ blur: false, closable: false }"
      transition-name="dw-dialog-fade"
      :keyboard="activeOperation !== 'restore'"
      @ok="restoreBackup"
      @cancel="selectedBackup = undefined"
    >
      <div v-if="selectedBackup" class="restore-confirmation">
        <Alert
          type="warning"
          show-icon
          title="恢复会覆盖当前工作台数据"
          description="应用会先把当前完整数据保存到备份目录；恢复过程在单一事务中执行，失败时会自动回滚。"
        />
        <dl>
          <div>
            <dt>备份文件</dt>
            <dd>{{ selectedBackup.fileName }}</dd>
          </div>
          <div>
            <dt>导出时间</dt>
            <dd>{{ formatDateTime(selectedBackup.exportedAt) }}</dd>
          </div>
          <div>
            <dt>数据版本</dt>
            <dd>{{ selectedBackup.schemaVersion }}</dd>
          </div>
          <div>
            <dt>内容概览</dt>
            <dd>
              {{ selectedBackup.counts.items }} 个条目，
              {{ selectedBackup.counts.reminders }} 个提醒，
              {{ selectedBackup.counts.stickyWindows }} 个便签配置
            </dd>
          </div>
        </dl>
      </div>
    </Modal>
    <Modal
      v-model:open="dataDirectoryModalOpen"
      centered
      title="确认更改本地数据目录"
      ok-text="选择新目录"
      cancel-text="取消"
      :confirm-loading="activeOperation === 'change-data-directory'"
      :mask="{ blur: false, closable: false }"
      transition-name="dw-dialog-fade"
      :keyboard="activeOperation !== 'change-data-directory'"
      @ok="chooseDataDirectory"
    >
      <Alert
        type="warning"
        show-icon
        title="迁移完成后应用将自动重启"
        description="数据库、日志、恢复快照与自动备份会复制到你选择的空文件夹。原目录不会删除，可在确认新目录可用后手动清理。"
      />
    </Modal>
  </div>
</template>

<script setup lang="ts">
/**
 * 数据与安全设置。
 * 文件读写全部由主进程处理，本组件只负责展示状态、备份策略、风险确认和操作结果。
 */
import { computed, onMounted, ref } from 'vue'
import { Alert, Button, InputNumber, Modal, Select, Switch } from 'antdv-next'
import type { BackupPreview, DataOperationResult, DataSafetyStatus } from '@shared/dataSafety'
import type { AutomaticBackupFrequency, UpdateApplicationSettingsInput } from '@shared/settings'
import { useApplicationStore } from '@/stores/application'

type OperationNotice = {
  type: 'info' | 'warning' | 'error'
  message: string
}

const dataStatus = ref<DataSafetyStatus>()
const applicationStore = useApplicationStore()
const selectedBackup = ref<BackupPreview>()
const operationNotice = ref<OperationNotice>()
const restoreModalOpen = ref(false)
const dataDirectoryModalOpen = ref(false)
const activeOperation = ref<
  | 'export'
  | 'markdown'
  | 'select'
  | 'restore'
  | 'diagnostics'
  | 'open-data'
  | 'open-backup'
  | 'change-data-directory'
  | ''
>('')

const settings = computed(() => applicationStore.settingsSnapshot?.settings)
const automaticBackupConfigured = computed(
  () =>
    Boolean(settings.value?.automaticBackupFrequency) &&
    Boolean(settings.value?.automaticBackupRetention),
)
function formatDateTime(value: string | null | undefined, emptyText = '尚无自动备份') {
  if (!value) return emptyText
  return new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function showOperationResult(result: DataOperationResult<unknown>) {
  if (result.status === 'success') {
    operationNotice.value = undefined
    return
  }

  operationNotice.value = {
    type: result.status === 'cancelled' ? 'info' : 'error',
    message: result.message,
  }
}

async function loadStatus() {
  try {
    dataStatus.value = await window.desktopWorkspace.dataSafety.getStatus()
  } catch {
    operationNotice.value = {
      type: 'error',
      message: '无法读取本地数据状态，请导出诊断日志后重试。',
    }
  }
}

async function updateAutomaticBackupSetting(input: UpdateApplicationSettingsInput) {
  try {
    await applicationStore.updateSettings(input)
    await loadStatus()
  } catch {
    operationNotice.value = {
      type: 'error',
      message: '自动备份设置保存失败，请稍后重试。',
    }
  }
}

function handleBackupFrequencyChange(value: unknown) {
  const frequency: AutomaticBackupFrequency | null =
    value === 'daily' || value === 'weekly' || value === 'monthly' ? value : null
  void updateAutomaticBackupSetting({ automaticBackupFrequency: frequency })
}

function handleBackupRetentionChange(value: unknown) {
  const retention =
    typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 100
      ? value
      : null
  void updateAutomaticBackupSetting({ automaticBackupRetention: retention })
}

function handleAutomaticBackupToggle(value: unknown) {
  const enabled = Boolean(value)
  if (enabled && !automaticBackupConfigured.value) {
    operationNotice.value = {
      type: 'warning',
      message: '请先选择备份频率，并填写 1–100 的保留份数。',
    }
    return
  }
  void updateAutomaticBackupSetting({ automaticBackupEnabled: enabled })
}
async function exportBackup() {
  activeOperation.value = 'export'
  try {
    const result = await window.desktopWorkspace.dataSafety.exportBackup()
    showOperationResult(result)
    if (result.status === 'success') await loadStatus()
  } finally {
    activeOperation.value = ''
  }
}

async function selectRestoreFile() {
  activeOperation.value = 'select'
  try {
    const result = await window.desktopWorkspace.dataSafety.selectRestoreFile()
    showOperationResult(result)
    if (result.status === 'success' && result.data) {
      selectedBackup.value = result.data
      restoreModalOpen.value = true
    }
  } finally {
    activeOperation.value = ''
  }
}

async function restoreBackup() {
  if (!selectedBackup.value) return
  activeOperation.value = 'restore'
  try {
    const result = await window.desktopWorkspace.dataSafety.restore(
      selectedBackup.value.selectionId,
    )
    showOperationResult(result)
    if (result.status === 'success') {
      restoreModalOpen.value = false
      selectedBackup.value = undefined
      await loadStatus()
    }
  } finally {
    activeOperation.value = ''
  }
}

async function exportMarkdown() {
  activeOperation.value = 'markdown'
  try {
    const result = await window.desktopWorkspace.dataSafety.exportAllMarkdown()
    showOperationResult(result)
  } finally {
    activeOperation.value = ''
  }
}

async function exportDiagnostics() {
  activeOperation.value = 'diagnostics'
  try {
    showOperationResult(await window.desktopWorkspace.dataSafety.exportDiagnostics())
  } finally {
    activeOperation.value = ''
  }
}

async function openDirectory(type: 'data' | 'backup') {
  activeOperation.value = type === 'data' ? 'open-data' : 'open-backup'
  try {
    const result =
      type === 'data'
        ? await window.desktopWorkspace.dataSafety.openDataDirectory()
        : await window.desktopWorkspace.dataSafety.openBackupDirectory()
    showOperationResult(result)
  } finally {
    activeOperation.value = ''
  }
}

/**
 * 目录迁移由主进程执行，避免渲染进程获得文件系统权限；成功后主进程会立即重启应用。
 */
async function chooseDataDirectory() {
  activeOperation.value = 'change-data-directory'
  try {
    const result = await window.desktopWorkspace.dataSafety.chooseDataDirectory()
    showOperationResult(result)
    if (result.status !== 'success') dataDirectoryModalOpen.value = false
  } finally {
    activeOperation.value = ''
  }
}
onMounted(loadStatus)
</script>

<style scoped lang="scss">
.data-safety-settings {
  display: grid;
  gap: 0;
}

.data-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 20px;
  padding: 18px 8px;
  border: 0;
  border-bottom: 1px solid var(--dw-color-border);
  border-radius: 0;
  background: transparent;
}

.card-copy {
  display: grid;
  min-width: 0;
  gap: 4px;
}

.card-copy strong {
  color: var(--dw-color-text);
  font-size: 14px;
}

.card-copy span {
  color: var(--dw-color-text-secondary);
  font-size: 12px;
  line-height: 1.5;
}

.card-copy code {
  width: fit-content;
  padding: 3px 6px;
  overflow-wrap: anywhere;
  border-radius: 4px;
  color: var(--dw-color-text-secondary);
  background: var(--dw-color-surface-muted);
  font-size: 12px;
}

.card-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.automatic-backup-controls {
  display: grid;
  grid-template-columns: minmax(120px, 140px) minmax(96px, 120px) auto;
  align-items: center;
  gap: 10px;
}

.automatic-backup-controls :deep(.ant-input-number) {
  width: 100%;
}

.automatic-backup-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--dw-color-text-secondary);
  font-size: 12px;
}

.privacy-alert {
  margin-top: 16px;
}

.restore-confirmation {
  display: grid;
  gap: 18px;
}

.restore-confirmation dl {
  display: grid;

  gap: 10px;
  margin: 0;
}

.restore-confirmation dl > div {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  gap: 12px;
}

.restore-confirmation dt {
  color: var(--dw-color-text-secondary);
}

.restore-confirmation dd {
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--dw-color-text);
}

@media (max-width: 900px) {
  .data-card {
    grid-template-columns: 1fr;
  }

  .card-actions {
    justify-content: flex-start;
  }

  .automatic-backup-controls {
    grid-template-columns: minmax(0, 1fr);
    justify-items: start;
  }
}
</style>

