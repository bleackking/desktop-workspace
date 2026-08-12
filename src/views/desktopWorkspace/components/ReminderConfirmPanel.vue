<template>
  <section class="reminder-panel">
    <header class="panel-heading">
      <span class="panel-icon" aria-hidden="true"><BellOutlined /></span>
      <div>
        <h3>提醒</h3>
        <p>用自然语言快速识别，也可以直接选择准确时间。</p>
      </div>
    </header>
    <div class="reminder-field">
      <label><ThunderboltOutlined />智能解析</label>
      <div class="natural-input">
        <Input.TextArea
          v-model:value="reminderText"
          placeholder="例如：明天下午三点提醒我跟进"
          :auto-size="{ minRows: 2 }"
          allow-clear
          @keydown="handleReminderKeydown"
        />
        <div class="natural-input-actions">
          <small>支持换行，Ctrl / ⌘ + Enter 解析</small>
          <Button type="primary" size="small" :loading="isParsing" @click="parseReminder">
            解析
          </Button>
        </div>
      </div>
      <small>确认候选时间后再创建提醒。</small>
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
    <div class="reminder-field manual-row">
      <label><CalendarOutlined />手动选择</label>
      <DatePicker
        v-model:value="manualAt"
        show-time
        value-format="YYYY-MM-DDTHH:mm"
        format="YYYY-MM-DD HH:mm"
        placeholder="请选择提醒时间"
        @change="selectManualTime"
      />
      <div class="manual-presets" aria-label="快捷选择提醒时间">
        <Button
          v-if="isTodayLaterAvailable"
          type="text"
          size="small"
          @click="selectReminderPreset('todayLater')"
        >
          今天稍晚
        </Button>
        <Button type="text" size="small" @click="selectReminderPreset('tomorrowMorning')">
          明天 9:00
        </Button>
        <Button type="text" size="small" @click="selectReminderPreset('sundayEvening')">
          本周日 18:00
        </Button>
      </div>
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
    <footer class="reminder-footer">
      <p v-if="errorMessage" class="message error">{{ errorMessage }}</p>
      <Button type="primary" :disabled="!hasCandidate" :loading="isSaving" @click="saveReminder">
        确认创建提醒
      </Button>
    </footer>
  </section>
</template>

<script setup lang="ts">
/**
 * 提醒确认面板：自然语言解析结果只作为候选，必须由用户明确选择后才创建提醒。
 */
import { BellOutlined, CalendarOutlined, ThunderboltOutlined } from '@antdv-next/icons'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Button, DatePicker, Input } from 'antdv-next'
import type { RecurringReminderAction, ReminderParseResult, ReminderRule } from '@shared/reminders'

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
const recurringRules = ref<ReminderRule[]>([])
const activeRuleId = ref('')
const currentTimestamp = ref(Date.now())
const isRecurringCandidate = computed(() => Boolean(parseResult.value?.recurrence))
const hasCandidate = computed(() => Boolean(selectedAt.value))
const isTodayLaterAvailable = computed(() =>
  Boolean(createTodayLaterDate(new Date(currentTimestamp.value))),
)

type ReminderPreset = 'todayLater' | 'tomorrowMorning' | 'sundayEvening'

let presetClockTimer: ReturnType<typeof setInterval> | undefined

function toLocalDateTime(value: string) {
  const date = new Date(value)
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60 * 1000).toISOString().slice(0, 16)
}

function selectManualTime() {
  if (!manualAt.value) return
  selectedAt.value = new Date(manualAt.value).toISOString()
}

/** 今天稍晚固定顺延两小时，跨过当天时不再提供该预设。 */
function createTodayLaterDate(referenceDate: Date) {
  const targetDate = new Date(referenceDate.getTime() + 2 * 60 * 60 * 1000)
  const isSameDay =
    targetDate.getFullYear() === referenceDate.getFullYear() &&
    targetDate.getMonth() === referenceDate.getMonth() &&
    targetDate.getDate() === referenceDate.getDate()
  if (!isSameDay) return undefined

  targetDate.setSeconds(0, 0)
  return targetDate
}

function createTomorrowMorningDate(referenceDate: Date) {
  const targetDate = new Date(referenceDate)
  targetDate.setDate(targetDate.getDate() + 1)
  targetDate.setHours(9, 0, 0, 0)
  return targetDate
}

/** 当周周日已经超过 18:00 时，自动选择下一周周日。 */
function createSundayEveningDate(referenceDate: Date) {
  const targetDate = new Date(referenceDate)
  const daysUntilSunday = (7 - referenceDate.getDay()) % 7
  targetDate.setDate(targetDate.getDate() + daysUntilSunday)
  targetDate.setHours(18, 0, 0, 0)
  if (targetDate.getTime() <= referenceDate.getTime()) {
    targetDate.setDate(targetDate.getDate() + 7)
  }
  return targetDate
}

function selectReminderPreset(preset: ReminderPreset) {
  const referenceDate = new Date()
  const presetDate =
    preset === 'todayLater'
      ? createTodayLaterDate(referenceDate)
      : preset === 'tomorrowMorning'
        ? createTomorrowMorningDate(referenceDate)
        : createSundayEveningDate(referenceDate)
  if (!presetDate) return

  manualAt.value = toLocalDateTime(presetDate.toISOString())
  selectedAt.value = presetDate.toISOString()
  errorMessage.value = ''
}

async function parseReminder() {
  const text = reminderText.value.trim()
  if (!text) {
    errorMessage.value = '请输入要解析的提醒内容。'
    return
  }

  isParsing.value = true
  errorMessage.value = ''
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

/** 保留回车换行，仅在用户使用组合键时快速触发解析。 */
function handleReminderKeydown(event: KeyboardEvent) {
  if (event.isComposing || event.key !== 'Enter' || (!event.ctrlKey && !event.metaKey)) return
  event.preventDefault()
  void parseReminder()
}

function selectParsedTime(value: string) {
  selectedAt.value = value
  manualAt.value = toLocalDateTime(value)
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

onMounted(() => {
  // 定时刷新“今天稍晚”的可用状态，避免应用长时间打开后显示过期选项。
  presetClockTimer = setInterval(() => {
    currentTimestamp.value = Date.now()
  }, 60_000)
})

onBeforeUnmount(() => {
  if (presetClockTimer) clearInterval(presetClockTimer)
})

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

<style scoped lang="scss">
.reminder-panel {
  display: grid;
  gap: 12px;
  margin-top: 20px;
  padding: 16px;
  border: 1px solid var(--dw-color-border);
  border-radius: 8px;
  background: var(--dw-color-surface);
}

.panel-heading {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.panel-icon {
  display: grid;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  place-items: center;
  border-radius: 8px;
  color: var(--dw-color-primary);
  background: color-mix(in srgb, var(--dw-color-primary) 12%, transparent);
  font-size: 16px;
}

.panel-heading h3,
.panel-heading p {
  margin: 0;
}

.panel-heading h3 {
  color: var(--dw-color-text);
  font-size: 16px;
}

.panel-heading p {
  margin-top: 4px;
  color: var(--dw-color-text-secondary);
  font-size: 12px;
  line-height: 1.5;
}

.reminder-field {
  display: grid;
  gap: 6px;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.reminder-field label {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--dw-color-text);
  font-size: 13px;
  font-weight: 650;
}

.reminder-field label :deep(svg) {
  color: var(--dw-color-primary);
}

.reminder-field small {
  color: var(--dw-color-text-secondary);
  font-size: 11px;
}

.natural-input {
  display: grid;
  gap: 8px;
}

.natural-input-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.natural-input-actions small {
  min-width: 0;
}

.natural-input-actions :deep(.ant-btn) {
  height: 26px;
  flex: 0 0 auto;
  padding-inline: 10px;
  border-radius: 6px;
  font-size: 12px;
}

.natural-input :deep(.ant-input),
.manual-row :deep(.ant-picker) {
  min-width: 0;
  color: var(--dw-color-text);
  background: var(--dw-color-surface-muted);
}

.natural-input :deep(textarea.ant-input) {
  line-height: 1.6;
  resize: none;
}

.parse-result {
  padding: 12px;
  border: 1px solid color-mix(in srgb, var(--dw-color-primary) 22%, var(--dw-color-border));
  border-radius: 8px;
  background: color-mix(in srgb, var(--dw-color-primary) 8%, var(--dw-color-surface));
}

.parse-title,
.parse-warning {
  margin: 0;
}

.parse-title {
  color: var(--dw-color-text);
  font-size: 13px;
  font-weight: 650;
}

.parse-warning {
  margin-top: 5px;
  color: var(--dw-color-warning);
  font-size: 12px;
}

.candidate-list {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 10px;
}

.candidate {
  border-radius: 6px;
  font-size: 12px;
}

.recurrence-preview {
  margin: 8px 0 0;
  color: var(--dw-color-primary);
  font-size: 12px;
}

.recurring-rules {
  display: grid;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--dw-color-border);
  border-radius: 8px;
  background: var(--dw-color-surface);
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
  color: var(--dw-color-text);
  font-size: 13px;
}

.recurring-heading span,
.recurring-rule span {
  color: var(--dw-color-text-secondary);
  font-size: 11px;
}

.recurring-rule {
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--dw-color-border);
}

.recurring-actions {
  display: flex;
  gap: 6px;
}

.manual-row {
  grid-template-columns: minmax(0, 1fr);
  padding-top: 12px;
  border-top: 1px solid var(--dw-color-border);
}

.manual-row :deep(.ant-picker) {
  width: 100%;
}

.manual-presets {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.manual-presets :deep(.ant-btn) {
  height: 24px;
  padding-inline: 12px;
  border-radius: 999px;
  color: var(--dw-color-primary);
  background: var(--dw-color-primary-soft);
  font-size: 11px;
}

.manual-presets :deep(.ant-btn:hover),
.manual-presets :deep(.ant-btn:active),
.manual-presets :deep(.ant-btn:focus-visible) {
  color: var(--dw-color-primary-strong);
  background: color-mix(in srgb, var(--dw-color-primary) 16%, transparent);
}

.reminder-footer {
  display: grid;
  gap: 9px;
}

.reminder-footer :deep(.ant-btn) {
  width: 100%;
  height: 36px;
  font-weight: 650;
}

.message {
  margin: 0;
  padding: 9px 11px;
  border-radius: 8px;
  font-size: 12px;
}

.message.error {
  color: var(--dw-color-error);
  background: var(--dw-color-error-soft);
}

</style>

