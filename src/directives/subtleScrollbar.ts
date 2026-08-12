import type { Directive } from 'vue'

type ScrollAxis = 'horizontal' | 'vertical'

interface SubtleScrollbarOptions {
  horizontal?: boolean
  verticalOffset?: number
}

interface ScrollbarAxisState {
  axis: ScrollAxis
  track: HTMLDivElement
  thumb: HTMLDivElement
  isDragging: boolean
  isThumbHovered: boolean
  scrollStart: number
  pointerStart: number
  thumbSize: number
  trackOffset: number
  handleThumbEnter: () => void
  handleThumbLeave: () => void
  handlePointerMove: (event: PointerEvent) => void
  handlePointerUp: () => void
  handlePointerDown: (event: PointerEvent) => void
}

interface SubtleScrollbarState {
  scrollbars: ScrollbarAxisState[]
  resizeObserver: ResizeObserver
  mutationObserver: MutationObserver
  hideTimer?: ReturnType<typeof setTimeout>
  isHovered: boolean
  handleScroll: () => void
  handleMouseEnter: () => void
  handleMouseLeave: () => void
  handleDocumentScroll: () => void
}

const MIN_THUMB_SIZE = 28
const TRACK_INSET = 4
const SCROLLBAR_THICKNESS = 6
const SCROLLBAR_OFFSET = 7

function getScrollMetrics(element: HTMLElement, axis: ScrollAxis) {
  const visibleSize = axis === 'vertical' ? element.clientHeight : element.clientWidth
  const contentSize = axis === 'vertical' ? element.scrollHeight : element.scrollWidth

  return {
    contentSize,
    maximumScroll: Math.max(contentSize - visibleSize, 0),
    scrollOffset: axis === 'vertical' ? element.scrollTop : element.scrollLeft,
    visibleSize,
  }
}

/** 同步指定方向滚动条的位置与滑块尺寸。 */
function updateScrollbar(element: HTMLElement, scrollbar: ScrollbarAxisState) {
  const { axis } = scrollbar
  const { contentSize, maximumScroll, scrollOffset, visibleSize } = getScrollMetrics(element, axis)
  const canScroll = maximumScroll > 1

  scrollbar.track.hidden = !canScroll
  if (!canScroll) {
    scrollbar.track.classList.remove('is-visible')
    return
  }

  const elementRect = element.getBoundingClientRect()
  const trackSize = Math.max(
    (axis === 'vertical' ? elementRect.height : elementRect.width) - TRACK_INSET * 2,
    0,
  )
  const thumbSize = Math.min(
    trackSize,
    Math.max(MIN_THUMB_SIZE, (visibleSize / contentSize) * trackSize),
  )
  const availableTrackSize = Math.max(trackSize - thumbSize, 0)
  const thumbOffset = maximumScroll ? (scrollOffset / maximumScroll) * availableTrackSize : 0

  scrollbar.thumbSize = thumbSize
  if (axis === 'vertical') {
    scrollbar.track.style.top = `${elementRect.top + TRACK_INSET}px`
    scrollbar.track.style.left = `${elementRect.right - SCROLLBAR_OFFSET + scrollbar.trackOffset}px`
    scrollbar.track.style.width = `${SCROLLBAR_THICKNESS}px`
    scrollbar.track.style.height = `${trackSize}px`
    scrollbar.thumb.style.width = '100%'
    scrollbar.thumb.style.height = `${thumbSize}px`
    scrollbar.thumb.style.transform = `translateY(${thumbOffset}px)`
    return
  }

  scrollbar.track.style.top = `${elementRect.bottom - SCROLLBAR_OFFSET}px`
  scrollbar.track.style.left = `${elementRect.left + TRACK_INSET}px`
  scrollbar.track.style.width = `${trackSize}px`
  scrollbar.track.style.height = `${SCROLLBAR_THICKNESS}px`
  scrollbar.thumb.style.width = `${thumbSize}px`
  scrollbar.thumb.style.height = '100%'
  scrollbar.thumb.style.transform = `translateX(${thumbOffset}px)`
}

function updateScrollbars(element: HTMLElement, state: SubtleScrollbarState) {
  state.scrollbars.forEach((scrollbar) => updateScrollbar(element, scrollbar))
}

function showScrollbars(state: SubtleScrollbarState) {
  if (state.hideTimer) clearTimeout(state.hideTimer)
  state.scrollbars.forEach((scrollbar) => scrollbar.track.classList.add('is-visible'))
}

function scheduleScrollbarHide(state: SubtleScrollbarState) {
  if (state.hideTimer) clearTimeout(state.hideTimer)
  state.hideTimer = setTimeout(() => {
    const isDragging = state.scrollbars.some((scrollbar) => scrollbar.isDragging)
    const isThumbHovered = state.scrollbars.some((scrollbar) => scrollbar.isThumbHovered)
    if (!isDragging && !state.isHovered && !isThumbHovered) {
      state.scrollbars.forEach((scrollbar) => scrollbar.track.classList.remove('is-visible'))
    }
  }, 180)
}

function createScrollbarAxis(
  element: HTMLElement,
  state: SubtleScrollbarState,
  axis: ScrollAxis,
  options?: SubtleScrollbarOptions,
): ScrollbarAxisState {
  const track = document.createElement('div')
  const thumb = document.createElement('div')
  const scrollbar = {} as ScrollbarAxisState

  track.className = `dw-custom-scrollbar-track is-${axis}`
  thumb.className = 'dw-custom-scrollbar-thumb'
  track.setAttribute('aria-hidden', 'true')
  track.append(thumb)
  document.body.append(track)

  scrollbar.axis = axis
  scrollbar.track = track
  scrollbar.thumb = thumb
  scrollbar.isDragging = false
  scrollbar.isThumbHovered = false
  scrollbar.scrollStart = 0
  scrollbar.pointerStart = 0
  scrollbar.thumbSize = MIN_THUMB_SIZE
  // 纵向滚动条允许按使用场景微调位置，避免遮挡紧贴容器边缘的内容。
  scrollbar.trackOffset = axis === 'vertical' ? (options?.verticalOffset ?? 0) : 0
  scrollbar.handleThumbEnter = () => {
    scrollbar.isThumbHovered = true
    showScrollbars(state)
  }
  scrollbar.handleThumbLeave = () => {
    scrollbar.isThumbHovered = false
    scheduleScrollbarHide(state)
  }
  scrollbar.handlePointerMove = (event) => {
    if (!scrollbar.isDragging) return

    const { maximumScroll } = getScrollMetrics(element, axis)
    const trackSize = axis === 'vertical' ? track.clientHeight : track.clientWidth
    const availableTrackSize = trackSize - scrollbar.thumbSize
    if (maximumScroll <= 0 || availableTrackSize <= 0) return

    const pointerPosition = axis === 'vertical' ? event.clientY : event.clientX
    const scrollOffset =
      ((pointerPosition - scrollbar.pointerStart) / availableTrackSize) * maximumScroll
    const nextOffset = Math.min(Math.max(scrollbar.scrollStart + scrollOffset, 0), maximumScroll)
    if (axis === 'vertical') element.scrollTop = nextOffset
    else element.scrollLeft = nextOffset
  }
  scrollbar.handlePointerUp = () => {
    scrollbar.isDragging = false
    document.removeEventListener('pointermove', scrollbar.handlePointerMove)
    document.removeEventListener('pointerup', scrollbar.handlePointerUp)
    scheduleScrollbarHide(state)
  }
  scrollbar.handlePointerDown = (event) => {
    event.preventDefault()
    scrollbar.isDragging = true
    scrollbar.scrollStart = axis === 'vertical' ? element.scrollTop : element.scrollLeft
    scrollbar.pointerStart = axis === 'vertical' ? event.clientY : event.clientX
    showScrollbars(state)
    document.addEventListener('pointermove', scrollbar.handlePointerMove)
    document.addEventListener('pointerup', scrollbar.handlePointerUp)
  }

  thumb.addEventListener('pointerdown', scrollbar.handlePointerDown)
  thumb.addEventListener('mouseenter', scrollbar.handleThumbEnter)
  thumb.addEventListener('mouseleave', scrollbar.handleThumbLeave)

  return scrollbar
}

/**
 * 低调自定义滚动条：默认处理纵向滚动，传入 horizontal 后同时处理横向滚动。
 * 滑块只在滚动区域悬停或正在滚动时显示，保持与主窗口一致的交互节奏。
 */
export const subtleScrollbar: Directive<HTMLElement, SubtleScrollbarOptions | undefined> = {
  mounted(element, binding) {
    const state = {} as SubtleScrollbarState
    const axes: ScrollAxis[] = binding.value?.horizontal ? ['vertical', 'horizontal'] : ['vertical']

    state.scrollbars = axes.map((axis) => createScrollbarAxis(element, state, axis, binding.value))
    state.isHovered = false
    state.handleMouseEnter = () => {
      state.isHovered = true
      updateScrollbars(element, state)
      showScrollbars(state)
    }
    state.handleMouseLeave = () => {
      state.isHovered = false
      scheduleScrollbarHide(state)
    }
    state.handleScroll = () => {
      updateScrollbars(element, state)
      showScrollbars(state)
      scheduleScrollbarHide(state)
    }
    state.handleDocumentScroll = () => updateScrollbars(element, state)
    state.resizeObserver = new ResizeObserver(() => updateScrollbars(element, state))
    state.mutationObserver = new MutationObserver(() => {
      requestAnimationFrame(() => updateScrollbars(element, state))
    })

    element.addEventListener('mouseenter', state.handleMouseEnter)
    element.addEventListener('mouseleave', state.handleMouseLeave)
    element.addEventListener('scroll', state.handleScroll, { passive: true })
    document.addEventListener('scroll', state.handleDocumentScroll, true)
    state.resizeObserver.observe(element)
    state.mutationObserver.observe(element, { childList: true, subtree: true })

    ;(
      element as HTMLElement & { __subtleScrollbarState?: SubtleScrollbarState }
    ).__subtleScrollbarState = state
    requestAnimationFrame(() => updateScrollbars(element, state))
  },
  unmounted(element) {
    const state = (element as HTMLElement & { __subtleScrollbarState?: SubtleScrollbarState })
      .__subtleScrollbarState
    if (!state) return

    if (state.hideTimer) clearTimeout(state.hideTimer)
    state.resizeObserver.disconnect()
    state.mutationObserver.disconnect()
    state.scrollbars.forEach((scrollbar) => {
      scrollbar.thumb.removeEventListener('pointerdown', scrollbar.handlePointerDown)
      scrollbar.thumb.removeEventListener('mouseenter', scrollbar.handleThumbEnter)
      scrollbar.thumb.removeEventListener('mouseleave', scrollbar.handleThumbLeave)
      document.removeEventListener('pointermove', scrollbar.handlePointerMove)
      document.removeEventListener('pointerup', scrollbar.handlePointerUp)
      scrollbar.track.remove()
    })
    element.removeEventListener('mouseenter', state.handleMouseEnter)
    element.removeEventListener('mouseleave', state.handleMouseLeave)
    element.removeEventListener('scroll', state.handleScroll)
    document.removeEventListener('scroll', state.handleDocumentScroll, true)
    delete (element as HTMLElement & { __subtleScrollbarState?: SubtleScrollbarState })
      .__subtleScrollbarState
  },
}
