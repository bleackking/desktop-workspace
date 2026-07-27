<template>
  <main class="sticky-window">
    <header class="drag-region">
      <span>桌面便签样例</span
      ><Button size="small" type="text" aria-label="关闭便签" @click="handleClose">×</Button>
    </header>
    <p>这是用于验证独立窗口、窗口置顶和最小尺寸的技术样例。</p>
    <span>后续将通过统一 ItemService 同步真实条目内容。</span>
  </main>
</template>

<script setup lang="ts">
/**
 * 桌面便签的 Milestone 0 技术样例。
 * 当前验证无边框、置顶与独立窗口创建；条目同步将在便签模块中实现。
 */
import { Button } from 'antdv-next'

function handleClose() {
  window.close()
}
</script>

<style scoped lang="scss">
.sticky-window {
  height: 100vh;
  padding: 14px 16px;
  background: #fff3b9;
  color: #5f4d17;
}
.drag-region {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 700;
  -webkit-app-region: drag;
}
.drag-region :deep(button) {
  -webkit-app-region: no-drag;
}
.sticky-window p {
  margin: 30px 0 10px;
  font-size: 17px;
  line-height: 1.55;
}
.sticky-window > span {
  color: #8b7330;
  font-size: 12px;
  line-height: 1.5;
}
</style>
