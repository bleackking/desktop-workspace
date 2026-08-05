/** 分类图标映射，供分类管理和选择控件统一展示。 */
import {
  BookOutlined,
  BulbOutlined,
  CoffeeOutlined,
  FlagOutlined,
  FolderOutlined,
  InboxOutlined,
  StarOutlined,
} from '@antdv-next/icons'
import type { Component } from 'vue'
import type { CategoryIconName } from '@shared/items'

const categoryIconComponents: Record<CategoryIconName, Component> = {
  briefcase: InboxOutlined,
  book: BookOutlined,
  coffee: CoffeeOutlined,
  folder: FolderOutlined,
  bulb: BulbOutlined,
  star: StarOutlined,
  flag: FlagOutlined,
}

export function getCategoryIcon(icon: CategoryIconName) {
  return categoryIconComponents[icon]
}