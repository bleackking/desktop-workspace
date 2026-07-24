<script setup lang="ts">
/**
 * 提醒确认面板：自然语言解析结果只作为候选，必须由用户明确选择后才创建提醒。
 */
import { computed, ref } from 'vue'
import { Button, DatePicker, Input } from 'antdv-next'
import type { ReminderParseResult } from '../../../../shared/reminders'

const props = defineProps<{ itemId: string }>()
const emit = defineEmits<{ created: [] }>()

const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'
const reminderText = ref('')
const manualAt = ref('')
const parseResult = ref<ReminderParseResult>()
const selectedAt = ref('')
const isParsing = ref(false)
const isSaving = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const hasCandidate = computed(() => Boolean(selectedAt.value))

function toLocalDateTime(value: string) {
  const date = new Date(value)
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60 * 1000).toISOString().slice(0, 16)
}

function selectManualTime() {
  if (!manualAt.value) return
  selectedAt.value = new Date(manualAt.value).toISOString()
  successMessage.value = ''
}

async function parseReminder() {
  const text = reminderText.value.trim()
  if (!text) {
    errorMessage.value = '请输入要解析的提醒内容。'
    return
  }

  isParsing.value = true
  errorMessage.value = ''
  successMessage.value = ''
  selectedAt.value = ''
  try {
    const result = await window.desktopWorkspace.reminders.parse({ text, timezone })
    parseResult.value = result
    if (!result.matched) errorMessage.value = '没有识别到明确时间，请改用手动设置。'
  } catch {
    errorMessage.value = '提醒解析失败，请稍后重试。'
  } finally {
    isParsing.value = false
  }
}

function selectParsedTime(value: string) {
  selectedAt.value = value
  manualAt.value = toLocalDateTime(value)
  successMessage.value = ''
}

async function saveReminder() {
  if (!selectedAt.value) {
    errorMessage.value = '请先选择一个提醒时间。'
    return
  }

  isSaving.value = true
  errorMessage.value = ''
  try {
    await window.desktopWorkspace.reminders.create({
      itemId: props.itemId,
      scheduledAt: selectedAt.value,
      timezone,
      sourceText: reminderText.value.trim() || undefined,
    })
    successMessage.value = `已设置 ${new Date(selectedAt.value).toLocaleString('zh-CN')} 的提醒。`
    reminderText.value = ''
    parseResult.value = undefined
    selectedAt.value = ''
    emit('created')
  } catch {
    errorMessage.value = '保存提醒失败，请稍后重试。'
  } finally {
    isSaving.value = false
  }
}
</script>

<template>
  <section class="reminder-panel">
    <div class="panel-heading">
      <div>
        <h3>提醒</h3>
        <p>解析结果需要确认后才会保存。</p>
      </div>
    </div>
    <div class="natural-input">
      <Input
        v-model:value="reminderText"
        placeholder="例如：明天下午三点提醒我跟进"
        @press-enter="parseReminder"
      /><Button :loading="isParsing" @click="parseReminder">解析</Button>
    </div>
    <div v-if="parseResult" class="parse-result">
      <p class="parse-title">{{ parseResult.title || '提醒事项' }}</p>
      <p v-if="parseResult.warnings.length" class="parse-warning">
        {{ parseResult.warnings.join('；') }}
      </p>
      <div class="candidate-list">
        <Button
          v-for="candidate in parseResult.alternatives"
          :key="candidate.scheduledAt"
          class="candidate"
          :type="selectedAt === candidate.scheduledAt ? 'primary' : 'default'"
          size="small"
          @click="selectParsedTime(candidate.scheduledAt)"
          >{{ candidate.label }}</Button
        ><Button
          v-if="parseResult.scheduledAt"
          class="candidate"
          :type="selectedAt === parseResult.scheduledAt ? 'primary' : 'default'"
          size="small"
          @click="selectParsedTime(parseResult.scheduledAt)"
          >使用 {{ new Date(parseResult.scheduledAt).toLocaleString('zh-CN') }}</Button
        >
      </div>
    </div>
    <div class="manual-row">
      <label>手动时间</label
      ><DatePicker
        v-model:value="manualAt"
        show-time
        value-format="YYYY-MM-DDTHH:mm"
        format="YYYY-MM-DD HH:mm"
        placeholder="请选择提醒时间"
        @change="selectManualTime"
      />
    </div>
    <p v-if="errorMessage" class="message error">{{ errorMessage }}</p>
    <p v-if="successMessage" class="message success">{{ successMessage }}</p>
    <Button type="primary" :disabled="!hasCandidate" :loading="isSaving" @click="saveReminder"
      >确认创建提醒</Button
    >
  </section>
</template>

<style scoped lang="scss">
.reminder-panel {
  display: grid;
  gap: 12px;
  margin-top: 18px;
  padding: 16px;
  border: 1px solid #dce5f0;
  border-radius: 10px;
  background: #fafcff;
}
.panel-heading {
  display: flex;
  justify-content: space-between;
}
.panel-heading h3,
.panel-heading p {
  margin: 0;
}
.panel-heading h3 {
  color: #22314a;
  font-size: 16px;
}
.panel-heading p {
  margin-top: 4px;
  color: #8a96a7;
  font-size: 12px;
}
.natural-input {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
}
.natural-input :deep(.ant-input),
.manual-row :deep(.ant-picker) {
  min-width: 0;
  color: #334155;
}
.parse-result {
  padding: 10px;
  border-radius: 7px;
  background: #f0f5ff;
}
.parse-title,
.parse-warning {
  margin: 0;
}
.parse-title {
  color: #40506a;
  font-size: 13px;
}
.parse-warning {
  margin-top: 4px;
  color: #a27000;
  font-size: 12px;
}
.candidate-list {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 9px;
}
.candidate {
  font-size: 12px;
}
.manual-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  color: #7c899a;
  font-size: 13px;
}
.manual-row :deep(.ant-picker) {
  width: 100%;
}
.message {
  margin: 0;
  font-size: 12px;
}
.message.error {
  color: #df4f4f;
}
.message.success {
  color: #319563;
}
</style>
