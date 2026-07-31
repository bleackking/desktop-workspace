<template>
  <section class="scheme-section" aria-labelledby="theme-scheme-heading">
    <div class="section-heading">
      <div>
        <span class="eyebrow">主题方案</span>
        <h2 id="theme-scheme-heading">选择工作台气质</h2>
      </div>
      <Button type="primary" :disabled="disabled || !canCreate" @click="$emit('create')">
        <template #icon><PlusOutlined /></template>
        新建主题
      </Button>
    </div>

    <div class="scheme-grid">
      <article
        v-for="scheme in schemes"
        :key="scheme.id"
        :class="[
          'scheme-card',
          {
            active: scheme.id === activeId,
            selected: scheme.id === selectedId,
          },
        ]"
      >
        <button
          class="scheme-select"
          type="button"
          :disabled="disabled"
          :aria-pressed="scheme.id === selectedId"
          @click="$emit('select', scheme.id)"
        >
          <span class="scheme-colors" aria-hidden="true">
            <i :style="{ background: scheme.light.colors.canvas }" />
            <i :style="{ background: scheme.light.colors.primary }" />
            <i :style="{ background: scheme.dark.colors.canvas }" />
            <i :style="{ background: scheme.dark.colors.primary }" />
          </span>
          <span class="scheme-copy">
            <strong>{{ scheme.name }}</strong>
            <span>{{ scheme.isBuiltIn ? '内置主题' : '自定义主题' }}</span>
          </span>
          <Tag v-if="scheme.id === activeId" color="processing">正在使用</Tag>
        </button>

        <div class="scheme-actions">
          <Button
            type="text"
            size="small"
            :disabled="disabled"
            @click="$emit('edit', scheme.id)"
          >
            <template #icon><EditOutlined /></template>
            {{ scheme.isBuiltIn ? '创建副本' : '编辑' }}
          </Button>
          <Button
            type="text"
            size="small"
            :disabled="disabled || !canCreate"
            @click="$emit('duplicate', scheme.id)"
          >
            <template #icon><CopyOutlined /></template>
            复制
          </Button>
          <Button
            v-if="!scheme.isBuiltIn"
            danger
            type="text"
            size="small"
            :disabled="disabled"
            @click="$emit('remove', scheme.id)"
          >
            <template #icon><DeleteOutlined /></template>
            删除
          </Button>
        </div>
      </article>
    </div>

    <p v-if="!canCreate" class="limit-tip">最多可保存 20 个自定义主题。</p>
  </section>
</template>

<script setup lang="ts">
import { CopyOutlined, DeleteOutlined, EditOutlined, PlusOutlined } from '@antdv-next/icons'
import { Button, Tag } from 'antdv-next'
import type { ThemeScheme } from '@shared/theme'

defineProps<{
  schemes: readonly ThemeScheme[]
  activeId: string
  selectedId: string
  canCreate: boolean
  disabled: boolean
}>()

defineEmits<{
  select: [schemeId: string]
  create: []
  duplicate: [schemeId: string]
  edit: [schemeId: string]
  remove: [schemeId: string]
}>()
</script>

<style scoped lang="scss">
.scheme-section {
  display: grid;
  gap: 16px;
}

.section-heading {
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

.scheme-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.scheme-card {
  overflow: hidden;
  border: 1px solid var(--dw-color-border);
  border-radius: calc(var(--dw-radius) + 4px);
  background: var(--dw-color-surface);
  transition:
    border-color var(--dw-motion-fast),
    box-shadow var(--dw-motion-fast);
}

.scheme-card.selected {
  border-color: var(--dw-color-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dw-color-primary) 10%, transparent);
}

.scheme-card.active {
  background: color-mix(in srgb, var(--dw-color-primary) 3%, var(--dw-color-surface));
}

.scheme-select {
  display: grid;
  width: 100%;
  grid-template-columns: 64px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 14px;
  border: 0;
  color: inherit;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.scheme-select:disabled {
  cursor: wait;
  opacity: 0.66;
}

.scheme-colors {
  display: grid;
  width: 64px;
  height: 42px;
  overflow: hidden;
  grid-template-columns: repeat(2, 1fr);
  border: 1px solid var(--dw-color-border-secondary);
  border-radius: 8px;
}

.scheme-colors i {
  display: block;
}

.scheme-copy {
  display: grid;
  min-width: 0;
  gap: 3px;
}

.scheme-copy strong {
  overflow: hidden;
  color: var(--dw-color-text);
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scheme-copy span,
.limit-tip {
  color: var(--dw-color-text-secondary);
  font-size: 12px;
}

.scheme-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 8px 10px;
  border-top: 1px solid var(--dw-color-border-secondary);
}

.limit-tip {
  margin: 0;
}

@media (max-width: 780px) {
  .scheme-grid {
    grid-template-columns: 1fr;
  }
}
</style>
