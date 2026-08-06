<template>
  <section
    class="category-manager-window"
    :class="{ 'has-theme-background': themeBackgroundUrl }"
    :style="windowBackgroundStyle"
  >
    <AppTitleBar hide-brand hide-resize-controls seamless />
    <main class="content">
      <header class="page-header">
        <div>
          <h1>分类管理</h1>
          <p>创建、调整和整理你的分类。</p>
        </div>
        <Button type="primary" @click="startCreate"><PlusOutlined />创建分类</Button>
      </header>
      <Alert v-if="errorMessage" type="error" show-icon :message="errorMessage" />
      <section class="category-table" aria-label="分类列表">
        <div v-subtle-scrollbar="{ horizontal: true }" class="table-scroll-area dw-scrollable">
          <div class="table-heading" role="row">
            <span>名称</span><span>颜色</span><span>数量</span><span>排序</span><span>操作</span>
          </div>
          <div v-if="isLoading || !categories.length" class="table-empty">
            {{ isLoading ? '正在读取分类…' : '还没有分类，创建一个开始整理吧。' }}
          </div>
          <template v-else>
            <article
              v-for="category in categories"
              :key="category.id"
              class="category-row"
              :class="{ dragging: draggedId === category.id }"
              :draggable="!isOperating"
              @dragstart="startDrag(category.id)"
              @dragend="draggedId = ''"
              @dragover.prevent
              @drop="dropCategory(category.id)"
            >
              <div class="category-name">
                <span class="category-icon" :style="{ color: category.color }"
                  ><component :is="getCategoryIcon(category.icon)" /></span
                ><span>{{ category.name }}</span>
              </div>
              <div class="category-color">
                <i :style="{ backgroundColor: category.color }" /><code>{{ category.color }}</code>
              </div>
              <span>{{ category.itemCount }}</span>
              <MenuOutlined class="drag-handle" aria-label="拖动调整排序" />
              <div class="row-actions">
                <Button
                  size="small"
                  color="primary"
                  variant="outlined"
                  :disabled="isOperating"
                  @click="startEdit(category)"
                  >编辑</Button
                ><Button size="small" danger :disabled="isOperating" @click="remove(category.id)"
                  >删除</Button
                >
              </div>
            </article>
          </template>
        </div>
      </section>
      <section class="category-form" aria-labelledby="category-form-title">
        <div class="form-heading">
          <div>
            <h2 id="category-form-title">{{ editingId ? '编辑分类' : '创建分类' }}</h2>
            <p>{{ editingId ? '更新名称、图标或颜色。' : '为新分类设置名称、图标和颜色。' }}</p>
          </div>
          <Button v-if="editingId" type="text" :disabled="isOperating" @click="resetForm"
            >取消编辑</Button
          >
        </div>
        <label class="form-field"
          ><span>名称</span
          ><Input
            v-model:value="name"
            :maxlength="20"
            :disabled="isOperating"
            placeholder="输入分类名称（最多 20 个字符）"
        /></label>
        <div class="form-field">
          <span>图标</span>
          <div class="icon-options" aria-label="分类图标">
            <button
              v-for="icon in categoryIconNames"
              :key="icon"
              type="button"
              :class="{ selected: selectedIcon === icon }"
              :disabled="isOperating"
              @click="selectedIcon = icon"
            >
              <component :is="getCategoryIcon(icon)" />
            </button>
          </div>
        </div>
        <div class="form-field">
          <span>颜色</span>
          <div class="color-control">
            <ColorPicker
              :value="selectedColor"
              format="hex"
              :presets="colorPresets"
              :disabled="isOperating"
              disabled-alpha
              show-text
              @change-complete="selectedColor = $event.toHexString()"
            /><small>可从调色盘、色相条或十六进制色值自由选择。</small>
          </div>
        </div>
        <footer class="form-actions">
          <Button :disabled="isOperating" @click="resetForm">重置</Button
          ><Button type="primary" :loading="isOperating" :disabled="!name.trim()" @click="save">{{
            editingId ? '保存分类' : '创建分类'
          }}</Button>
        </footer>
      </section>
    </main>
  </section>
</template>

<script setup lang="ts">
/** 分类管理独立窗口：通过分类 IPC 维护数据，并同步其他已打开的应用窗口。 */
import { Alert, Button, ColorPicker, Input } from 'antdv-next'
import { MenuOutlined, PlusOutlined } from '@antdv-next/icons'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type {
  Category,
  CategoryIconName,
  CreateCategoryInput,
  ReorderCategoriesInput,
} from '@shared/items'
import { categoryIconNames } from '@shared/items'
import { useApplicationStore } from '@/stores/application'
import { getCategoryIcon } from '@/utils/categoryPresentation'
import AppTitleBar from '@/views/desktopWorkspace/components/AppTitleBar.vue'

const applicationStore = useApplicationStore()
const themeBackgroundUrl = computed(() => applicationStore.themeBackgroundUrl)
/** 分类窗口直接消费应用级背景数据，确保与主窗口同时刷新外观。 */
const windowBackgroundStyle = computed(() =>
  themeBackgroundUrl.value ? { backgroundImage: `url("${themeBackgroundUrl.value}")` } : {},
)
const defaultColor = '#3978F6'
const colorPresets = [
  { label: '常用颜色', colors: ['#3978F6', '#4FC18F', '#F4A700', '#7B61E8', '#35BFD3', '#94A3B8'] },
]
const categories = ref<Category[]>([])
const name = ref('')
const selectedColor = ref(defaultColor)
const selectedIcon = ref<CategoryIconName>('briefcase')
const editingId = ref('')
const draggedId = ref('')
const isLoading = ref(true)
const isOperating = ref(false)
const errorMessage = ref('')
let removeCategoriesChangedListener: (() => void) | undefined

function resetForm() {
  editingId.value = ''
  name.value = ''
  selectedColor.value = defaultColor
  selectedIcon.value = 'briefcase'
}
function startCreate() {
  resetForm()
}
function startEdit(category: Category) {
  editingId.value = category.id
  name.value = category.name
  selectedColor.value = category.color
  selectedIcon.value = category.icon
}
function startDrag(categoryId: string) {
  if (!isOperating.value) draggedId.value = categoryId
}
function createCategoryInput(): CreateCategoryInput {
  return { name: name.value.trim(), color: selectedColor.value, icon: selectedIcon.value }
}
async function loadCategories() {
  isLoading.value = true
  errorMessage.value = ''
  try {
    categories.value = await window.desktopWorkspace.organization.listCategories()
  } catch {
    errorMessage.value = '分类加载失败，请关闭窗口后重新打开。'
  } finally {
    isLoading.value = false
  }
}
async function runOperation(operation: () => Promise<void>) {
  isOperating.value = true
  errorMessage.value = ''
  try {
    await operation()
  } catch {
    errorMessage.value = '分类未能保存，请稍后重试。'
  } finally {
    isOperating.value = false
  }
}
async function save() {
  const input = createCategoryInput()
  if (!input.name) return
  await runOperation(async () => {
    if (editingId.value)
      await window.desktopWorkspace.organization.updateCategory(editingId.value, input)
    else await window.desktopWorkspace.organization.createCategory(input)
    resetForm()
  })
}
async function remove(categoryId: string) {
  await runOperation(async () => {
    await window.desktopWorkspace.organization.removeCategory(categoryId)
    if (editingId.value === categoryId) resetForm()
  })
}
async function dropCategory(targetId: string) {
  const sourceId = draggedId.value
  draggedId.value = ''
  if (!sourceId || sourceId === targetId || isOperating.value) return
  const categoryIds = categories.value.map((category) => category.id)
  const sourceIndex = categoryIds.indexOf(sourceId)
  const targetIndex = categoryIds.indexOf(targetId)
  if (sourceIndex < 0 || targetIndex < 0) return
  categoryIds.splice(sourceIndex, 1)
  categoryIds.splice(targetIndex, 0, sourceId)
  const input: ReorderCategoriesInput = { categoryIds }
  await runOperation(async () => {
    await window.desktopWorkspace.organization.reorderCategories(input)
  })
}
onMounted(() => {
  removeCategoriesChangedListener = window.desktopWorkspace.organization.onCategoriesChanged(
    (updatedCategories) => {
      categories.value = updatedCategories
    },
  )
  void loadCategories()
})
onBeforeUnmount(() => removeCategoriesChangedListener?.())
</script>

<style scoped lang="scss">
.category-manager-window {
  display: flex;
  width: 100%;
  height: 100vh;
  flex-direction: column;
  overflow: hidden;
  color: var(--dw-color-text);
  background: var(--dw-color-canvas);
  background-position: center;
  background-repeat: no-repeat;
  background-size: cover;
}

/* 该窗口只保留关闭按钮，压低标题栏高度，避免顶部留白过大。 */
.category-manager-window :deep(.title-bar) {
  height: 40px;
  flex: 0 0 40px;
}

.has-theme-background :deep(.title-bar) {
  border-color: color-mix(in srgb, var(--dw-color-border) 72%, transparent);
  background: color-mix(in srgb, var(--dw-color-surface) 28%, transparent);
}

.has-theme-background .category-table,
.has-theme-background .category-form {
  background-color: color-mix(in srgb, var(--dw-color-surface) 30%, transparent);
}
.content {
  display: grid;
  min-width: 0;
  min-height: 0;
  flex: 1 1 auto;
  grid-template-columns: minmax(0, 1.45fr) minmax(310px, 0.85fr);
  grid-template-rows: auto minmax(0, 1fr);
  gap: 20px;
  padding: 4px 28px 28px;
  overflow: hidden;
}

.page-header {
  grid-column: 1 / -1;
}
.page-header,
.form-heading,
.form-actions,
.category-name,
.category-color,
.row-actions,
.color-control {
  display: flex;
  align-items: center;
}
.page-header,
.form-heading {
  justify-content: space-between;
  gap: 20px;
}
h1,
h2,
p {
  margin: 0;
}
.page-header h1 {
  font-size: 22px;
}
.page-header p,
.form-heading p,
.color-control small {
  margin-top: 4px;
  color: var(--dw-color-text-secondary);
  font-size: 13px;
  line-height: 1.55;
}
.category-table,
.category-form {
  border: 1px solid var(--dw-color-border);
  border-radius: 10px;
  background: var(--dw-color-surface);
}
.category-table {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  overflow: hidden;
  container-type: inline-size;
}
.table-scroll-area {
  min-width: 0;
  min-height: 0;
  flex: 1 1 auto;
  overflow: auto;
}
.table-heading,
.category-row {
  box-sizing: border-box;
  min-width: 348px;
  display: grid;
  grid-template-columns: minmax(72px, 1fr) 76px 32px 32px 92px;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
}
.table-heading {
  position: sticky;
  top: 0;
  z-index: 1;
  min-height: 44px;
  color: var(--dw-color-text-secondary);
  background: var(--dw-color-surface-muted);
  font-size: 13px;
}
.category-row {
  min-height: 64px;
  border-top: 1px solid var(--dw-color-border);
}
.category-row.dragging {
  opacity: 0.45;
}
.category-name {
  min-width: 0;
  gap: 10px;
  font-weight: 600;
}
.category-name > span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.category-icon {
  display: grid;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  place-items: center;
  border-radius: 8px;
  background: color-mix(in srgb, currentColor 12%, transparent);
  font-size: 18px;
}
.category-color {
  gap: 8px;
}
.category-color i {
  width: 14px;
  height: 14px;
  border: 1px solid color-mix(in srgb, var(--dw-color-text) 12%, transparent);
  border-radius: 50%;
}
.category-color code {
  color: var(--dw-color-text-secondary);
  font-size: 12px;
}
.drag-handle {
  color: var(--dw-color-text-secondary);
  cursor: grab;
}
.row-actions {
  gap: 8px;
}
.table-empty {
  display: grid;
  min-height: 112px;
  place-items: center;
  color: var(--dw-color-text-secondary);
}
.category-form {
  display: grid;
  min-width: 0;
  min-height: 0;
  align-content: start;
  gap: 16px;
  padding: 20px;
  overflow: auto;
}
.form-field {
  display: grid;
  gap: 8px;
}
.form-field > span {
  color: var(--dw-color-text-secondary);
  font-size: 13px;
}
.icon-options {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.icon-options button {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  border: 1px solid var(--dw-color-border);
  border-radius: 8px;
  color: var(--dw-color-text-secondary);
  background: var(--dw-color-surface);
  cursor: pointer;
}
.icon-options button:hover:not(:disabled),
.icon-options button.selected {
  border-color: var(--dw-color-primary);
  color: var(--dw-color-primary);
  background: var(--dw-color-primary-soft);
}
.icon-options button:disabled {
  cursor: not-allowed;
}
.color-control {
  flex-wrap: wrap;
  gap: 12px;
}
.form-actions {
  justify-content: flex-end;
  gap: 10px;
}
@container (min-width: 500px) {
  .table-heading,
  .category-row {
    grid-template-columns: minmax(120px, 1fr) 104px 44px 44px 108px;
    gap: 8px;
    padding: 0 20px 0 12px;
  }
}
@media (max-width: 820px) {
  .content {
    grid-template-columns: minmax(0, 1.25fr) minmax(280px, 0.75fr);
    padding: 4px 20px 20px;
  }
}
</style>
