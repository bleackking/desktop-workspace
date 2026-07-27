import type { Directive } from 'vue'

/**
 * 低调自定义滚动条指令：隐藏系统滚动条，避免 Windows 原生箭头干扰，
 * 并在滚动区域悬停或滚动时显示可拖动的细滑块。
 */
interface SubtleScrollbarState {
  track: HTMLDivElement
  thumb: HTMLDivElement
  resizeObserver: ResizeObserver
  hideTimer?: ReturnType<typeof setTimeout>
  isDragging: boolean
  isHovered: boolean
  isThumbHovered: boolean
  scrollStartTop: number
  pointerStartY: number
  thumbHeight: number
  handleScroll: () => void
  handleMouseEnter: () => void
  handleMouseLeave: () => void
  handleThumbEnter: () => void
  handleThumbLeave: () => void
  handleDocumentScroll: () => void
  handlePointerMove: (event: PointerEvent) => void
  handlePointerUp: () => void
  handlePointerDown: (event: PointerEvent) => void
}

const MIN_THUMB_HEIGHT = 28
const TRACK_INSET = 4
const SCROLLBAR_OFFSET = 7

function updateScrollbar(element: HTMLElement, state: SubtleScrollbarState) {
  const maximumScrollTop = element.scrollHeight - element.clientHeight
  const canScroll = maximumScrollTop > 1

  state.track.hidden = !canScroll
  if (!canScroll) return

  const elementRect = element.getBoundingClientRect()
  const trackHeight = Math.max(elementRect.height - TRACK_INSET * 2, 0)
  const thumbHeight = Math.min(
    trackHeight,
    Math.max(MIN_THUMB_HEIGHT, (element.clientHeight / element.scrollHeight) * trackHeight),
  )
  const availableTrackHeight = Math.max(trackHeight - thumbHeight, 0)
  const thumbOffset = maximumScrollTop
    ? (element.scrollTop / maximumScrollTop) * availableTrackHeight
    : 0

  state.thumbHeight = thumbHeight
  state.track.style.top = `${elementRect.top + TRACK_INSET}px`
  state.track.style.left = `${elementRect.right - SCROLLBAR_OFFSET}px`
  state.track.style.height = `${trackHeight}px`
  state.thumb.style.height = `${thumbHeight}px`
  state.thumb.style.transform = `translateY(${thumbOffset}px)`
}

function showScrollbar(state: SubtleScrollbarState) {
  if (state.hideTimer) clearTimeout(state.hideTimer)
  state.track.classList.add('is-visible')
}

function scheduleScrollbarHide(state: SubtleScrollbarState) {
  if (state.hideTimer) clearTimeout(state.hideTimer)
  state.hideTimer = setTimeout(() => {
    if (!state.isDragging && !state.isHovered && !state.isThumbHovered) {
      state.track.classList.remove('is-visible')
    }
  }, 180)
}

/** 自定义滚动条仅处理垂直滚动，避免原生箭头出现在桌面工作区。 */
export const subtleScrollbar: Directive<HTMLElement, void> = {
  mounted(element) {
    const track = document.createElement('div')
    const thumb = document.createElement('div')

    track.className = 'dw-custom-scrollbar-track'
    thumb.className = 'dw-custom-scrollbar-thumb'
    track.setAttribute('aria-hidden', 'true')
    track.append(thumb)
    document.body.append(track)

    const state = {} as SubtleScrollbarState
    state.track = track
    state.thumb = thumb
    state.isDragging = false
    state.isHovered = false
    state.isThumbHovered = false
    state.scrollStartTop = 0
    state.pointerStartY = 0
    state.thumbHeight = MIN_THUMB_HEIGHT
    state.handleMouseEnter = () => {
      state.isHovered = true
      updateScrollbar(element, state)
      showScrollbar(state)
    }
    state.handleMouseLeave = () => {
      state.isHovered = false
      scheduleScrollbarHide(state)
    }
    state.handleThumbEnter = () => {
      state.isThumbHovered = true
      showScrollbar(state)
    }
    state.handleThumbLeave = () => {
      state.isThumbHovered = false
      scheduleScrollbarHide(state)
    }
    state.handleScroll = () => {
      updateScrollbar(element, state)
      showScrollbar(state)
      scheduleScrollbarHide(state)
    }
    state.handleDocumentScroll = () => updateScrollbar(element, state)
    state.handlePointerMove = (event) => {
      if (!state.isDragging) return

      const maximumScrollTop = element.scrollHeight - element.clientHeight
      const trackHeight = state.track.getBoundingClientRect().height
      const availableTrackHeight = trackHeight - state.thumbHeight
      if (maximumScrollTop <= 0 || availableTrackHeight <= 0) return

      const scrollOffset = ((event.clientY - state.pointerStartY) / availableTrackHeight) * maximumScrollTop
      element.scrollTop = Math.min(
        Math.max(state.scrollStartTop + scrollOffset, 0),
        maximumScrollTop,
      )
    }
    state.handlePointerUp = () => {
      state.isDragging = false
      document.removeEventListener('pointermove', state.handlePointerMove)
      document.removeEventListener('pointerup', state.handlePointerUp)
      scheduleScrollbarHide(state)
    }
    state.handlePointerDown = (event) => {
      event.preventDefault()
      state.isDragging = true
      state.scrollStartTop = element.scrollTop
      state.pointerStartY = event.clientY
      showScrollbar(state)
      document.addEventListener('pointermove', state.handlePointerMove)
      document.addEventListener('pointerup', state.handlePointerUp)
    }
    state.resizeObserver = new ResizeObserver(() => updateScrollbar(element, state))

    thumb.addEventListener('pointerdown', state.handlePointerDown)
    thumb.addEventListener('mouseenter', state.handleThumbEnter)
    thumb.addEventListener('mouseleave', state.handleThumbLeave)
    element.addEventListener('mouseenter', state.handleMouseEnter)
    element.addEventListener('mouseleave', state.handleMouseLeave)
    element.addEventListener('scroll', state.handleScroll, { passive: true })
    document.addEventListener('scroll', state.handleDocumentScroll, true)
    state.resizeObserver.observe(element)

    ;(element as HTMLElement & { __subtleScrollbarState?: SubtleScrollbarState }).__subtleScrollbarState = state
    requestAnimationFrame(() => updateScrollbar(element, state))
  },
  unmounted(element) {
    const state = (element as HTMLElement & { __subtleScrollbarState?: SubtleScrollbarState })
      .__subtleScrollbarState
    if (!state) return

    if (state.hideTimer) clearTimeout(state.hideTimer)
    state.resizeObserver.disconnect()
    state.thumb.removeEventListener('pointerdown', state.handlePointerDown)
    state.thumb.removeEventListener('mouseenter', state.handleThumbEnter)
    state.thumb.removeEventListener('mouseleave', state.handleThumbLeave)
    element.removeEventListener('mouseenter', state.handleMouseEnter)
    element.removeEventListener('mouseleave', state.handleMouseLeave)
    element.removeEventListener('scroll', state.handleScroll)
    document.removeEventListener('scroll', state.handleDocumentScroll, true)
    document.removeEventListener('pointermove', state.handlePointerMove)
    document.removeEventListener('pointerup', state.handlePointerUp)
    state.track.remove()
    delete (element as HTMLElement & { __subtleScrollbarState?: SubtleScrollbarState })
      .__subtleScrollbarState
  },
}