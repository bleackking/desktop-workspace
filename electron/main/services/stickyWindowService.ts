/**
 * 桌面便签状态服务。
 * 窗口管理器通过该服务恢复和更新状态，不直接访问数据库。
 */
import type { StickyWindowState, UpdateStickyWindowInput } from '../../../shared/stickyWindows'
import { StickyWindowRepository } from '../repositories/stickyWindowRepository'

export class StickyWindowService {
  constructor(private readonly repository: StickyWindowRepository) {}

  get(itemId: string): StickyWindowState {
    return this.repository.getByItemId(itemId) ?? this.repository.createDefault(itemId)
  }

  listOpen(): StickyWindowState[] {
    return this.repository.listOpen()
  }

  updateAppearance(itemId: string, input: UpdateStickyWindowInput): StickyWindowState {
    const current = this.get(itemId)
    return this.repository.save({ ...current, ...input })
  }

  saveWindowState(
    itemId: string,
    input: Pick<
      StickyWindowState,
      'x' | 'y' | 'width' | 'height' | 'displayId' | 'alwaysOnTop' | 'opacity' | 'isOpen'
    >,
  ): StickyWindowState {
    const current = this.get(itemId)
    return this.repository.save({ ...current, ...input })
  }
}
