/**
 * 按钮点击反馈：彩色粒子迸发 + 快乐工作风格弹跳。
 * 通过文档级事件委托触发；下拉菜单等菜单项不触发。
 * 弹跳使用 Web Animations API，避免 Vue 重写 class 时中断动画。
 */

const BURST_COLORS = [
  '#ff4d4f',
  '#faad14',
  '#52c41a',
  '#1890ff',
  '#722ed1',
  '#eb2f96',
  '#13c2c2',
  '#fa8c16',
  '#a0d911',
  '#2f54eb',
] as const

const DOT_COUNT = 16
const MIN_DISTANCE = 30
const MAX_DISTANCE = 70
const MIN_SIZE = 4
const MAX_SIZE = 10
const CLEANUP_DELAY_MS = 850

/** 对齐 antdv-next 快乐工作特效 antWaveTargetEffect 关键帧。 */
const POP_KEYFRAMES: Keyframe[] = [
  { transform: 'scale(1)', offset: 0 },
  { transform: 'scale(1.1)', offset: 0.1 },
  { transform: 'scale(0.94)', offset: 0.35 },
  { transform: 'scale(1.05)', offset: 0.6 },
  { transform: 'scale(0.97)', offset: 0.85 },
  { transform: 'scale(1)', offset: 1 },
]

const POP_ANIMATION_OPTIONS: KeyframeAnimationOptions = {
  duration: 450,
  easing: 'ease-in-out',
  fill: 'none',
}

const BUTTON_SELECTOR =
  'button, .ant-btn, input[type="button"], input[type="submit"], input[type="reset"]'

/** 下拉菜单、上下文菜单等菜单区域，点击不触发按钮特效。 */
const MENU_EXCLUSION_SELECTOR = [
  '.ant-dropdown-menu',
  '.ant-dropdown-menu-submenu',
  '.ant-menu',
  '.ant-select-dropdown',
  '[role="menu"]',
  '[role="menubar"]',
  '[role="menuitem"]',
].join(', ')

const activePopAnimations = new WeakMap<HTMLElement, Animation>()

/** 判断点击目标是否为可交互按钮（排除下拉菜单内项）。 */
function resolveBurstButton(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null

  const button = target.closest(BUTTON_SELECTOR)
  if (!(button instanceof HTMLElement)) return null
  if (button.closest(MENU_EXCLUSION_SELECTOR)) return null
  if (button.hasAttribute('disabled')) return null
  if (button.getAttribute('aria-disabled') === 'true') return null
  if (button.classList.contains('ant-btn-disabled')) return null
  if (button instanceof HTMLButtonElement && button.disabled) return null
  if (button instanceof HTMLInputElement && button.disabled) return null

  return button
}

/** 系统偏好减少动效时不播放，避免干扰。 */
function shouldReduceMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * 在指定视口坐标播放迸发特效。
 * @param clientX 点击的页面 X 坐标
 * @param clientY 点击的页面 Y 坐标
 */
export function playButtonBurstEffect(clientX: number, clientY: number) {
  if (shouldReduceMotion()) return

  const container = document.createElement('div')
  container.className = 'dw-burst-container'
  container.style.left = `${clientX}px`
  container.style.top = `${clientY}px`
  document.body.appendChild(container)

  for (let index = 0; index < DOT_COUNT; index += 1) {
    const angle = (360 / DOT_COUNT) * index + (Math.random() - 0.5) * 18
    const radian = (angle * Math.PI) / 180
    const distance = MIN_DISTANCE + Math.random() * (MAX_DISTANCE - MIN_DISTANCE)
    const moveX = Math.cos(radian) * distance
    const moveY = Math.sin(radian) * distance
    const size = MIN_SIZE + Math.random() * (MAX_SIZE - MIN_SIZE)
    const color = BURST_COLORS[Math.floor(Math.random() * BURST_COLORS.length)]!
    const delay = Math.random() * 0.08

    const dot = document.createElement('div')
    dot.className = 'dw-burst-dot'
    dot.style.setProperty('--size', `${size}px`)
    dot.style.setProperty('--color', color)
    dot.style.setProperty('--move-x', `${moveX}px`)
    dot.style.setProperty('--move-y', `${moveY}px`)
    dot.style.setProperty('--delay', `${delay}s`)
    container.appendChild(dot)
    requestAnimationFrame(() => {
      dot.classList.add('is-active')
    })
  }

  window.setTimeout(() => container.remove(), CLEANUP_DELAY_MS)
}

/** 播放按钮弹跳缩放；不依赖 class，避免选中态更新时被动画打断。 */
function playButtonPopEffect(button: HTMLElement) {
  if (shouldReduceMotion()) return
  if (typeof button.animate !== 'function') return

  activePopAnimations.get(button)?.cancel()

  const animation = button.animate(POP_KEYFRAMES, POP_ANIMATION_OPTIONS)
  activePopAnimations.set(button, animation)
  void animation.finished
    .catch(() => undefined)
    .finally(() => {
      if (activePopAnimations.get(button) === animation) {
        activePopAnimations.delete(button)
      }
    })
}

/** 安装全局按钮点击反馈监听，返回清理函数。 */
export function installGlobalButtonBurstEffect(options?: { isEnabled?: () => boolean }) {
  const handleClick = (event: MouseEvent) => {
    if (event.button !== 0) return
    if (options?.isEnabled && !options.isEnabled()) return
    const button = resolveBurstButton(event.target)
    if (!button) return
    playButtonPopEffect(button)
    playButtonBurstEffect(event.clientX, event.clientY)
  }

  // 使用捕获阶段，确保在按钮 stopPropagation 前仍能触发特效。
  document.addEventListener('click', handleClick, true)

  return () => {
    document.removeEventListener('click', handleClick, true)
  }
}
