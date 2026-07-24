<script setup lang="ts">
/**
 * 快速记录窗口的 Milestone 0 技术样例。
 * 当前只验证独立窗口与键盘焦点能力，解析与保存将在对应业务里程碑接入。
 */
import { onMounted, ref } from 'vue'
import { Button, Input } from 'antdv-next'

const draft = ref('')
const inputRef = ref<{ focus: () => void }>()

onMounted(() => inputRef.value?.focus())
</script>

<template>
  <main class="capture-window">
    <div class="drag-region">
      <span class="window-title">快速记录</span><span class="shortcut">Ctrl + Alt + Space</span>
    </div>
    <Input
      ref="inputRef"
      v-model:value="draft"
      :bordered="false"
      placeholder="记下一件事，或输入“明天下午三点提醒我开会”"
    />
    <footer>
      <span>Milestone 0：窗口与焦点技术样例</span
      ><Button type="primary" size="small" disabled>保存</Button>
    </footer>
  </main>
</template>

<style scoped lang="scss">
.capture-window {
  display: flex;
  height: 100vh;
  flex-direction: column;
  padding: 18px 20px;
  background: #fff;
}
.drag-region {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--dw-color-text-secondary);
  font-size: 13px;
  -webkit-app-region: drag;
}
.window-title {
  color: var(--dw-color-text);
  font-weight: 650;
}
.shortcut {
  padding: 3px 7px;
  border-radius: 4px;
  background: #f0f3f8;
}
.capture-window :deep(.ant-input) {
  flex: 1;
  min-height: 80px;
  padding: 16px 0;
  color: var(--dw-color-text);
  font-size: 18px;
  line-height: 1.6;
}
.capture-window footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #96a1b2;
  font-size: 12px;
}
</style>
