<script setup lang="ts">
/**
 * 提醒确认面板：自然语言解析结果只作为候选，必须由用户明确选择后才创建提醒。
 */
import { computed, ref, watch } from 'vue'
import { Button, DatePicker, Input } from 'antdv-next'
import type {
  RecurringReminderAction,
  ReminderParseResult,
  ReminderRule,
} from '../../../../shared/reminders'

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
const recurringRules = ref<ReminderRule[]>([])
const activeRuleId = ref('')
const isRecurringCandidate = computed(() => Boolean(parseResult.value?.recurrence))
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

function getSelectedRecurrence() {
  const recurrence = parseResult.value?.recurrence
  if (!recurrence || !selectedAt.value) return undefined

  const timeParts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(selectedAt.value))
  const hour = Number(timeParts.find((part) => part.type === 'hour')?.value)
  const minute = Number(timeParts.find((part) => part.type === 'minute')?.value)

  return {
    ...recurrence,
    hour,
    minute,
    startAt: selectedAt.value,
  }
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
      recurrence: getSelectedRecurrence(),
    })
    successMessage.value = isRecurringCandidate.value
      ? '重复提醒已创建，完成当前一次不会停止后续提醒。'
      : `已设置 ${new Date(selectedAt.value).toLocaleString('zh-CN')} 的提醒。`
    reminderText.value = ''
    parseResult.value = undefined
    selectedAt.value = ''
    await loadRules()
    emit('created')
  } catch {
    errorMessage.value = '保存提醒失败，请稍后重试。'
  } finally {
    isSaving.value = false
  }
}

async function loadRules() {
  recurringRules.value = (await window.desktopWorkspace.reminders.listRules(props.itemId)).filter(
    (rule) => rule.kind === 'recurring',
  )
}

async function updateRecurringRule(ruleId: string, action: RecurringReminderAction) {
  activeRuleId.value = ruleId
  errorMessage.value = ''
  try {
    await window.desktopWorkspace.reminders.updateRecurring(ruleId, action)
    successMessage.value =
      action === 'pause'
        ? '重复提醒已暂停。'
        : action === 'resume'
          ? '重复提醒已恢复，并重新计算下一次时间。'
          : '重复提醒已停止。'
    await loadRules()
    emit('created')
  } catch {
    errorMessage.value = '无法更新重复提醒，请稍后重试。'
  } finally {
    activeRuleId.value = ''
  }
}

function formatRecurrence(rule: ReminderRule) {
  const recurrence = rule.recurrence
  if (!recurrence) return '重复提醒'
  const time = `${String(recurrence.hour).padStart(2, '0')}:${String(recurrence.minute).padStart(
    2,
    '0',
  )}`
  if (recurrence.frequency === 'daily') return `每天 ${time}`
  if (recurrence.frequency === 'weekly') {
    const labels = ['日', '一', '二', '三', '四', '五', '六']
    return `每周${(recurrence.byWeekday ?? []).map((day) => `周${labels[day]}`).join('、')} ${time}`
  }
  return recurrence.isLastDayOfMonth
    ? `每月最后一天 ${time}`
    : `每月 ${(recurrence.byMonthDay ?? []).join('、')} 号 ${time}`
}

function cancelRecurringRule(ruleId: string) {
  if (!window.confirm('停止后不会再创建后续提醒，确认停止重复吗？')) {
    return
  }
  void updateRecurringRule(ruleId, 'cancel')
}
watch(
  () => props.itemId,
  () => {
    reminderText.value = ''
    parseResult.value = undefined
    selectedAt.value = ''
    void loadRules()
  },
  { immediate: true },
)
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
      <p v-if="parseResult.recurrence" class="recurrence-preview">
        将创建重复提醒，下一次触发后会自动安排后续实例。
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
    <section v-if="recurringRules.length" class="recurring-rules">
      <div class="recurring-heading">
        <strong>当前重复提醒</strong>
        <span>暂停不会删除规则，可随时恢复。</span>
      </div>
      <div v-for="rule in recurringRules" :key="rule.id" class="recurring-rule">
        <div>
          <strong>{{ formatRecurrence(rule) }}</strong>
          <span>
            {{ rule.status === 'paused' ? '已暂停' : '下次' }}
            <template v-if="rule.status !== 'paused' && rule.nextTriggerAt">
              {{ new Date(rule.nextTriggerAt).toLocaleString('zh-CN') }}
            </template>
          </span>
        </div>
        <div class="recurring-actions">
          <Button
            v-if="rule.status === 'active'"
            size="small"
            :loading="activeRuleId === rule.id"
            @click="updateRecurringRule(rule.id, 'pause')"
          >
            暂停
          </Button>
          <Button
            v-else
            size="small"
            :loading="activeRuleId === rule.id"
            @click="updateRecurringRule(rule.id, 'resume')"
          >
            恢复
          </Button>
          <Button
            danger
            size="small"
            :disabled="activeRuleId === rule.id"
            @click="cancelRecurringRule(rule.id)"
          >
            停止重复
          </Button>
        </div>
      </div>
    </section>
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
.recurrence-preview {
  margin: 8px 0 0;
  color: #315fba;
  font-size: 12px;
}

.recurring-rules {
  display: grid;
  gap: 8px;
  padding: 12px;
  border: 1px solid #dce5f0;
  border-radius: 8px;
  background: #fff;
}

.recurring-heading,
.recurring-rule,
.recurring-rule > div:first-child {
  display: grid;
}

.recurring-heading,
.recurring-rule > div:first-child {
  gap: 3px;
}

.recurring-heading strong,
.recurring-rule strong {
  color: #334155;
  font-size: 13px;
}

.recurring-heading span,
.recurring-rule span {
  color: #7c899a;
  font-size: 11px;
}

.recurring-rule {
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding-top: 8px;
  border-top: 1px solid #edf1f6;
}

.recurring-actions {
  display: flex;
  gap: 6px;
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
