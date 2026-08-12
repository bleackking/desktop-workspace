<template>
  <section class="drag-guide" aria-label="拖拽待办使用说明">
    <h3>拖拽待办使用说明</h3>

    <div class="guide-step">
      <p><b>1.</b> 从左侧「待安排」中拖拽待办</p>
      <div class="guide-pending-card">
        <i></i>
        <span>整理资料</span>
        <DragOutlined />
      </div>
    </div>

    <div class="guide-step">
      <p><b>2.</b> 拖放到日历的时间段</p>
      <div class="guide-calendar">
        <strong>周三 8/12</strong>
        <div class="guide-time-grid">
          <span>14:00</span>
          <span>15:00</span>
          <span>16:00</span>
          <div class="guide-drop-target"><DragOutlined /> 放在这里</div>
          <DownOutlined class="guide-arrow" />
        </div>
      </div>
    </div>

    <div class="guide-step">
      <p><b>3.</b> 自动创建为日程安排</p>
      <div class="guide-result">
        <i></i>
        <span><strong>整理资料</strong><small>15:00 - 16:30</small></span>
      </div>
    </div>

    <span class="guide-success"><CheckOutlined /></span>
  </section>
</template>

<script setup lang="ts">
/** 日历拖拽说明卡：用轻量示意展示从待安排列表到时间网格的完整操作。 */
import { CheckOutlined, DownOutlined, DragOutlined } from '@antdv-next/icons'
</script>

<style scoped lang="scss">
.drag-guide {
  position: relative;
  width: 260px;
  padding: 6px 6px 10px;
  color: var(--dw-color-text);
}

.drag-guide h3 {
  margin: 0 0 18px;
  font-size: 14px;
  font-weight: 700;
}

.guide-step + .guide-step {
  margin-top: 17px;
}

.guide-step p {
  margin: 0 0 9px;
  font-size: 12px;
  line-height: 1.5;
}

.guide-step b {
  margin-right: 4px;
}

.guide-pending-card,
.guide-result {
  display: flex;
  height: 38px;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border: 1px solid color-mix(in srgb, #8a66dc 18%, var(--dw-color-border));
  border-radius: 7px;
  color: #7951ce;
  background: color-mix(in srgb, #8a66dc 7%, var(--dw-color-surface));
  box-shadow: 0 5px 16px color-mix(in srgb, #8a66dc 8%, transparent);
  font-size: 12px;
}

.guide-pending-card i,
.guide-result i {
  width: 7px;
  height: 7px;
  flex: 0 0 7px;
  border-radius: 50%;
  background: #9a67e9;
}

.guide-pending-card svg {
  margin-left: auto;
  color: var(--dw-color-text-tertiary);
  font-size: 16px;
}

.guide-calendar > strong {
  display: block;
  margin-bottom: 7px;
  font-size: 11px;
  text-align: center;
}

.guide-time-grid {
  position: relative;
  display: grid;
  height: 86px;
  grid-template-rows: repeat(3, 1fr);
  padding-left: 46px;
  background: repeating-linear-gradient(
    to bottom,
    transparent 0,
    transparent 27px,
    var(--dw-color-border-secondary) 28px
  );
}

.guide-time-grid::before,
.guide-time-grid::after {
  position: absolute;
  top: 0;
  bottom: 0;
  border-left: 1px solid var(--dw-color-border-secondary);
  content: '';
}

.guide-time-grid::before { left: 46px; }
.guide-time-grid::after { right: 40px; }

.guide-time-grid > span {
  position: relative;
  left: -46px;
  color: var(--dw-color-text-tertiary);
  font-size: 9px;
}

.guide-drop-target {
  position: absolute;
  right: 10px;
  bottom: 5px;
  left: 56px;
  z-index: 1;
  display: flex;
  height: 28px;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 1px dashed #9866ea;
  border-radius: 5px;
  color: #8254d7;
  background: color-mix(in srgb, #9866ea 6%, var(--dw-color-surface));
  font-size: 9px;
}

.guide-arrow {
  position: absolute;
  right: 70px;
  bottom: 29px;
  z-index: 2;
  color: #9866ea;
  font-size: 13px;
}

.guide-result {
  height: 52px;
}

.guide-result span {
  display: grid;
  gap: 2px;
}

.guide-result strong {
  font-size: 12px;
}

.guide-result small {
  color: #8b72bd;
  font-size: 10px;
}

.guide-success {
  position: absolute;
  right: 2px;
  bottom: -3px;
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  border-radius: 50%;
  color: white;
  background: var(--dw-color-success);
  box-shadow: 0 6px 14px color-mix(in srgb, var(--dw-color-success) 25%, transparent);
}
</style>
