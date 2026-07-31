<template>
  <section class="preview-section" aria-labelledby="theme-preview-heading">
    <div class="preview-heading">
      <div>
        <span class="eyebrow">隔离预览</span>
        <h2 id="theme-preview-heading">{{ modeLabel }}界面效果</h2>
      </div>
      <Tag>{{ variant.shape.density === 'compact' ? '紧凑密度' : '舒适密度' }}</Tag>
    </div>

    <ConfigProvider :theme="themeConfig">
      <div
        class="theme-preview"
        :data-theme="isDark ? 'dark' : 'light'"
        :data-motion="variant.effects.motion ? 'enabled' : 'reduced'"
        :style="previewStyle"
      >
        <aside class="preview-sidebar">
          <div class="preview-brand">
            <span>DW</span>
            <strong>工作台</strong>
          </div>
          <button class="preview-nav active" type="button">今天</button>
          <button class="preview-nav" type="button">全部记录</button>
          <button class="preview-nav" type="button">收藏</button>
        </aside>

        <div class="preview-main">
          <header>
            <div>
              <span>星期五 · 主题预览</span>
              <h3>把今天整理得更清晰</h3>
            </div>
            <Button type="primary">快速记录</Button>
          </header>

          <div class="preview-toolbar">
            <Input placeholder="搜索标题、正文或标签" />
            <Switch checked />
          </div>

          <div class="preview-content">
            <article class="preview-card selected">
              <div>
                <Tag color="processing">进行中</Tag>
                <span class="preview-time">09:30</span>
              </div>
              <strong>整理本周工作记录</strong>
              <p>选中状态、正文层级与边框会跟随当前主题变化。</p>
            </article>
            <article class="preview-card">
              <div>
                <Tag color="success">已完成</Tag>
                <span class="preview-time">14:00</span>
              </div>
              <strong>准备下一阶段计划</strong>
              <p>按钮、标签和输入框由相同的主题语义驱动。</p>
            </article>
          </div>

          <div class="state-row">
            <span class="state-sample hover-state">悬停</span>
            <span class="state-sample focus-state">键盘焦点</span>
            <span class="state-sample disabled-state">禁用状态</span>
            <Tag color="warning">需留意</Tag>
            <Button danger>危险操作</Button>
          </div>
        </div>
      </div>
    </ConfigProvider>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Button, ConfigProvider, Input, Switch, Tag } from 'antdv-next'
import type { ThemeVariant } from '@shared/theme'
import { createAntdvThemeConfig, createThemeCssVariables } from '@/theme/themeAdapters'

const PREVIEW_FONT_FAMILY =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Microsoft YaHei', sans-serif"

const props = defineProps<{
  variant: ThemeVariant
  isDark: boolean
}>()

const modeLabel = computed(() => (props.isDark ? '深色' : '浅色'))
const themeConfig = computed(() =>
  createAntdvThemeConfig(props.variant, props.isDark, PREVIEW_FONT_FAMILY),
)
const previewStyle = computed(() => createThemeCssVariables(props.variant, props.isDark))
</script>

<style scoped lang="scss">
.preview-section {
  display: grid;
  gap: 14px;
}

.preview-heading {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 16px;
}

.eyebrow {
  color: var(--dw-color-primary);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

h2 {
  margin: 4px 0 0;
  color: var(--dw-color-text);
  font-size: 19px;
}

.theme-preview {
  display: grid;
  min-height: 420px;
  overflow: hidden;
  grid-template-columns: 132px minmax(0, 1fr);
  border: 1px solid var(--dw-color-border);
  border-radius: calc(var(--dw-radius) + 6px);
  color: var(--dw-color-text);
  background: var(--dw-color-canvas);
  box-shadow: var(--dw-shadow);
  font-size: var(--dw-font-size);
}

.preview-sidebar {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 10px;
  border-right: 1px solid var(--dw-color-border);
  background: var(--dw-color-surface-muted);
}

.preview-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding: 0 6px;
}

.preview-brand > span {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  border-radius: calc(var(--dw-radius) - 2px);
  color: var(--dw-color-on-accent);
  background: var(--dw-color-primary);
  font-size: 10px;
  font-weight: 800;
}

.preview-brand strong {
  color: var(--dw-color-text);
  font-size: 13px;
}

.preview-nav {
  padding: 8px 10px;
  border: 0;
  border-radius: var(--dw-radius);
  color: var(--dw-color-text-secondary);
  background: transparent;
  text-align: left;
}

.preview-nav:hover {
  background: var(--dw-color-hover);
}

.preview-nav.active {
  color: var(--dw-color-primary);
  background: var(--dw-color-selected);
  font-weight: 650;
}

.preview-main {
  min-width: 0;
  padding: 18px;
}

.preview-main > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.preview-main header span,
.preview-time {
  color: var(--dw-color-text-secondary);
  font-size: 11px;
}

.preview-main h3 {
  margin: 4px 0 0;
  color: var(--dw-color-text);
  font-size: 20px;
}

.preview-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  margin-top: 18px;
}

.preview-content {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 14px;
}

.preview-card {
  display: grid;
  gap: 8px;
  padding: 14px;
  border: 1px solid var(--dw-color-border);
  border-radius: var(--dw-radius);
  background: var(--dw-color-surface);
  box-shadow: var(--dw-shadow-soft);
}

.preview-card.selected {
  border-color: var(--dw-color-primary);
  background: var(--dw-color-selected);
}

.preview-card > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.preview-card strong {
  color: var(--dw-color-text);
  font-size: 13px;
}

.preview-card p {
  margin: 0;
  color: var(--dw-color-text-secondary);
  font-size: 11px;
  line-height: 1.55;
}

.state-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
}

.state-sample {
  padding: 7px 10px;
  border: 1px solid var(--dw-color-border);
  border-radius: var(--dw-radius);
  color: var(--dw-color-text-secondary);
  background: var(--dw-color-surface);
  font-size: 11px;
}

.hover-state {
  background: var(--dw-color-hover);
}

.focus-state {
  border-color: var(--dw-color-focus);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dw-color-focus) 18%, transparent);
}

.disabled-state {
  color: var(--dw-color-text-disabled);
  background: var(--dw-color-surface-disabled);
}

@media (max-width: 780px) {
  .theme-preview {
    grid-template-columns: 1fr;
  }

  .preview-sidebar {
    display: none;
  }

  .preview-content {
    grid-template-columns: 1fr;
  }
}
</style>
