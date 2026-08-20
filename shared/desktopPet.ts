/**
 * 桌面宠物在主进程、预加载层与渲染进程之间共享的模型。
 * 设置只保存用户可调外观，窗口坐标由主进程私有保存，避免渲染进程伪造桌面位置。
 */

export const desktopPetActionValues = [
  'idle',
  'walk',
  'run',
  'jump',
  'sleep',
  'wake',
  'happy',
  'think',
  'notify',
  'work',
  'eat-fish',
  'drink-water',
  'play-yarn',
  'stretch',
  'angry',
  'shy',
  'wave',
  'roll',
  'clap',
  'sleepy',
] as const

export type DesktopPetAction = (typeof desktopPetActionValues)[number]
export type DesktopPetMovePhase = 'start' | 'update' | 'end'

export const desktopPetActionLabels: Record<DesktopPetAction, string> = {
  idle: '待机',
  walk: '走路',
  run: '跑步',
  jump: '跳跃',
  sleep: '睡觉',
  wake: '唤醒',
  happy: '开心',
  think: '思考',
  notify: '提醒',
  work: '工作',
  'eat-fish': '吃鱼',
  'drink-water': '喝水',
  'play-yarn': '玩线团',
  stretch: '伸展',
  angry: '生气',
  shy: '害羞',
  wave: '挥手',
  roll: '打滚',
  clap: '鼓掌',
  sleepy: '困倦',
}

/** 8 帧动作使用四列两行图集，其余动作使用三列两行图集。 */
export const desktopPetActionFrameCounts: Record<DesktopPetAction, 6 | 8> = {
  idle: 8,
  walk: 8,
  run: 8,
  jump: 6,
  sleep: 6,
  wake: 6,
  happy: 8,
  think: 8,
  notify: 8,
  work: 8,
  'eat-fish': 8,
  'drink-water': 6,
  'play-yarn': 8,
  stretch: 6,
  angry: 6,
  shy: 6,
  wave: 8,
  roll: 6,
  clap: 6,
  sleepy: 6,
}

/** 这些动作会在用户未操作时低频播放，提醒和负面情绪不会被自动触发。 */
export const desktopPetAmbientActions = [
  'think',
  'sleep',
  'work',
  'eat-fish',
  'drink-water',
  'play-yarn',
  'stretch',
  'happy',
  'shy',
  'wave',
  'roll',
  'clap',
  'sleepy',
] as const satisfies readonly DesktopPetAction[]

/** 左键轻点只选择轻松的互动，避免意外触发生气或提醒状态。 */
export const desktopPetInteractiveActions = [
  'happy',
  'shy',
  'wave',
  'roll',
  'clap',
] as const satisfies readonly DesktopPetAction[]

export interface DesktopPetSettings {
  enabled: boolean
  size: number
  opacity: number
  clickThrough: boolean
}

export interface DesktopPetWindowState {
  x: number
  y: number
  displayId: string | null
}

export interface DesktopPetBounds {
  x: number
  y: number
  width: number
  height: number
}

export const DESKTOP_PET_MIN_SIZE = 120
export const DESKTOP_PET_MAX_SIZE = 240
export const DESKTOP_PET_DEFAULT_SIZE = 176
export const DESKTOP_PET_MIN_OPACITY = 0.6
export const DESKTOP_PET_MAX_OPACITY = 1

export function createDefaultDesktopPetSettings(): DesktopPetSettings {
  return {
    enabled: false,
    size: DESKTOP_PET_DEFAULT_SIZE,
    opacity: 1,
    clickThrough: false,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** 兼容旧设置并过滤异常数据，防止无效数值创建不可见或不可操作的窗口。 */
export function normalizeDesktopPetSettings(
  value: unknown,
  fallback = createDefaultDesktopPetSettings(),
): DesktopPetSettings {
  if (!isRecord(value)) return { ...fallback }

  return {
    enabled: typeof value.enabled === 'boolean' ? value.enabled : fallback.enabled,
    size:
      Number.isInteger(value.size) &&
      Number(value.size) >= DESKTOP_PET_MIN_SIZE &&
      Number(value.size) <= DESKTOP_PET_MAX_SIZE
        ? Number(value.size)
        : fallback.size,
    opacity:
      typeof value.opacity === 'number' &&
      Number.isFinite(value.opacity) &&
      value.opacity >= DESKTOP_PET_MIN_OPACITY &&
      value.opacity <= DESKTOP_PET_MAX_OPACITY
        ? value.opacity
        : fallback.opacity,
    clickThrough:
      typeof value.clickThrough === 'boolean' ? value.clickThrough : fallback.clickThrough,
  }
}

/** 判断宠物窗口是否仍保留足够可见面积，避免多显示器变更后无法找回。 */
export function hasVisibleDesktopPetArea(
  bounds: DesktopPetBounds,
  workAreas: readonly DesktopPetBounds[],
) {
  return workAreas.some((workArea) => {
    const intersectionWidth = Math.max(
      0,
      Math.min(bounds.x + bounds.width, workArea.x + workArea.width) - Math.max(bounds.x, workArea.x),
    )
    const intersectionHeight = Math.max(
      0,
      Math.min(bounds.y + bounds.height, workArea.y + workArea.height) - Math.max(bounds.y, workArea.y),
    )
    return intersectionWidth >= Math.min(80, bounds.width) && intersectionHeight >= Math.min(60, bounds.height)
  })
}

/** 将首次打开或已失效的宠物位置放到主显示器工作区左下角。 */
export function resolveDesktopPetBounds(
  requestedBounds: DesktopPetBounds | null,
  workAreas: readonly DesktopPetBounds[],
  fallbackWorkArea: DesktopPetBounds,
  size: number,
): DesktopPetBounds {
  const width = Math.min(size, fallbackWorkArea.width)
  const height = Math.min(size, fallbackWorkArea.height)
  if (requestedBounds && hasVisibleDesktopPetArea(requestedBounds, workAreas)) {
    return { x: requestedBounds.x, y: requestedBounds.y, width, height }
  }

  const margin = Math.min(24, Math.max(0, Math.floor((fallbackWorkArea.width - width) / 2)))
  return {
    x: fallbackWorkArea.x + margin,
    y: Math.max(fallbackWorkArea.y, fallbackWorkArea.y + fallbackWorkArea.height - height - margin),
    width,
    height,
  }
}
