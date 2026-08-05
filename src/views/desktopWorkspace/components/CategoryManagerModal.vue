<template>
  <Modal v-model:open="visible" :width="900" :footer="null" @cancel="emit('close')">
    <section class="category-manager">
      <header>
        <div>
          <h2>分类管理</h2>
          <p>管理你的分类，自定义图标、颜色和排序。</p>
        </div>
        <Button type="primary" @click="startCreate"><PlusOutlined />创建分类</Button>
      </header>
      <p v-if="errorMessage" class="error-message">{{ errorMessage }}</p>
      <section class="category-table">
        <div class="table-heading"><span>名称</span><span>颜色</span><span>数量</span><span>排序</span><span>操作</span></div>
        <article v-for="category in categories" :key="category.id" class="category-row" draggable="true" @dragstart="draggedId = category.id" @dragover.prevent @drop="dropCategory(category.id)">
          <div class="category-name"><span class="category-icon" :style="{ color: category.color }"><component :is="getCategoryIcon(category.icon)" /></span>{{ category.name }}</div>
          <i class="color-dot" :style="{ backgroundColor: category.color }"></i>
          <span>{{ category.itemCount }}</span>
          <MenuOutlined class="drag-handle" />
          <div class="row-actions"><Button size="small" @click="startEdit(category)">编辑</Button><Button size="small" danger @click="remove(category.id)">删除</Button></div>
        </article>
      </section>
      <section class="category-form">
        <h3>{{ editingId ? '编辑分类' : '创建分类' }}</h3>
        <label>名称<Input v-model:value="name" :maxlength="20" placeholder="输入分类名称（最多 20 个字符）" /></label>
        <label>图标</label>
        <div class="icon-options"><button v-for="icon in categoryIconNames" :key="icon" type="button" :class="{ selected: selectedIcon === icon }" @click="selectedIcon = icon"><component :is="getCategoryIcon(icon)" /></button></div>
        <label>颜色</label>
        <div class="color-options"><button v-for="color in colors" :key="color" type="button" :class="{ selected: selectedColor === color }" :style="{ backgroundColor: color }" @click="selectedColor = color"><CheckOutlined v-if="selectedColor === color" /></button></div>
        <footer><Button @click="resetForm">取消</Button><Button type="primary" :loading="isOperating" :disabled="!name.trim()" @click="save">{{ editingId ? '保存' : '创建分类' }}</Button></footer>
      </section>
    </section>
  </Modal>
</template>

<script setup lang="ts">
/** 分类管理窗口：统一完成分类创建、编辑、删除与拖拽排序。 */
import { CheckOutlined, MenuOutlined, PlusOutlined } from '@antdv-next/icons'
import { Button, Input, Modal } from 'antdv-next'
import { computed, ref } from 'vue'
import type { Category, CategoryIconName, CreateCategoryInput, ReorderCategoriesInput, UpdateCategoryInput } from '@shared/items'
import { categoryIconNames } from '@shared/items'
import { getCategoryIcon } from '@/utils/categoryPresentation'

const props = defineProps<{ open: boolean; categories: Category[]; isOperating: boolean; errorMessage: string }>()
const emit = defineEmits<{ close: []; create: [input: CreateCategoryInput]; update: [id: string, input: UpdateCategoryInput]; reorder: [input: ReorderCategoriesInput]; remove: [id: string] }>()
const colors = ['#3978F6', '#4FC18F', '#F4A700', '#7B61E8', '#35BFD3', '#94A3B8']
const visible = computed({ get: () => props.open, set: (open) => { if (!open) emit('close') } })
const name = ref('')
const selectedColor = ref(colors[0])
const selectedIcon = ref<CategoryIconName>('briefcase')
const editingId = ref('')
const draggedId = ref('')
function resetForm() { editingId.value = ''; name.value = ''; selectedColor.value = colors[0]; selectedIcon.value = 'briefcase' }
function startCreate() { resetForm() }
function startEdit(category: Category) { editingId.value = category.id; name.value = category.name; selectedColor.value = category.color; selectedIcon.value = category.icon }
function save() { const input = { name: name.value.trim(), color: selectedColor.value, icon: selectedIcon.value }; if (!input.name) return; if (editingId.value) emit('update', editingId.value, input); else emit('create', input); resetForm() }
function remove(id: string) { emit('remove', id) }
function dropCategory(targetId: string) { const sourceId = draggedId.value; draggedId.value = ''; if (!sourceId || sourceId === targetId) return; const ids = props.categories.map((category) => category.id); const from = ids.indexOf(sourceId); const to = ids.indexOf(targetId); if (from < 0 || to < 0) return; ids.splice(from, 1); ids.splice(to, 0, sourceId); emit('reorder', { categoryIds: ids }) }
</script>

<style scoped lang="scss">
.category-manager { display: grid; gap: 18px; }
.category-manager > header, .category-form footer, .category-name, .row-actions { display: flex; align-items: center; }
.category-manager > header { justify-content: space-between; gap: 16px; }
h2, h3, p { margin: 0; } h2 { font-size: 22px; } header p { margin-top: 6px; color: var(--dw-color-text-secondary); }
.error-message { padding: 10px; border-radius: 8px; color: var(--dw-color-error); background: var(--dw-color-error-soft); }
.category-table { overflow: hidden; border: 1px solid var(--dw-color-border); border-radius: 10px; }.table-heading, .category-row { display: grid; grid-template-columns: minmax(200px, 1fr) 90px 70px 60px 150px; align-items: center; gap: 10px; padding: 0 14px; }.table-heading { min-height: 44px; color: var(--dw-color-text-secondary); background: var(--dw-color-surface-muted); }.category-row { min-height: 62px; border-top: 1px solid var(--dw-color-border); }.category-name { gap: 10px; }.category-icon { display: grid; width: 32px; height: 32px; place-items: center; border-radius: 8px; background: color-mix(in srgb, currentColor 12%, transparent); font-size: 18px; }.color-dot { width: 14px; height: 14px; border-radius: 50%; }.drag-handle { color: var(--dw-color-text-secondary); }.row-actions { gap: 8px; }
.category-form { display: grid; gap: 10px; padding-top: 16px; border-top: 1px solid var(--dw-color-border); }.category-form label { display: grid; gap: 6px; color: var(--dw-color-text-secondary); }.icon-options, .color-options { display: flex; flex-wrap: wrap; gap: 10px; }.icon-options button { display: grid; width: 40px; height: 40px; place-items: center; border: 1px solid var(--dw-color-border); border-radius: 8px; background: var(--dw-color-surface); }.icon-options .selected { border-color: var(--dw-color-primary); color: var(--dw-color-primary); }.color-options button { display: grid; width: 26px; height: 26px; place-items: center; border: 2px solid transparent; border-radius: 50%; color: #fff; }.color-options .selected { box-shadow: 0 0 0 2px var(--dw-color-primary); }.category-form footer { justify-content: flex-end; gap: 10px; }
</style>