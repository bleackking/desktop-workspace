import { BrowserWindow } from 'electron'
import { APPLICATION_NAME } from './applicationIdentity'

/** 将值安全地嵌入内联脚本，避免文本意外终止 script 标签。 */
function serializeInlineScriptValue(value: unknown): string {
  return (JSON.stringify(value) ?? 'null')
    .replace(/</g, '\\u003C')
    .replace(/>/g, '\\u003E')
    .replace(/&/g, '\\u0026')
}

function serializeInlineScriptString(value: string): string {
  return serializeInlineScriptValue(value)
}

function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(1, Math.max(0, value))
}

export interface StartupFeedbackUpdate {
  message?: string
  progress?: number
}

function createStartupFeedbackHtml(applicationName: string): string {
  const serializedApplicationName = serializeInlineScriptString(applicationName)

  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'"
    />
    <title>桌面工作台正在启动</title>
    <style>
      :root {
        color-scheme: dark;
        font-family: "Microsoft YaHei UI", "Microsoft YaHei", sans-serif;
        background: #020a12;
        color: #f4f8ff;
      }
      * {
        box-sizing: border-box;
      }
      html,
      body {
        width: 100%;
        height: 100%;
        margin: 0;
      }
      body {
        position: relative;
        display: grid;
        place-items: center;
        overflow: hidden;
        background:
          radial-gradient(circle at 50% 40%, rgba(23, 119, 151, 0.24), transparent 36%),
          radial-gradient(circle at 50% 54%, rgba(16, 53, 85, 0.2), transparent 60%),
          linear-gradient(180deg, #020a12 0%, #03111b 100%);
      }
      body::before {
        position: absolute;
        inset: 0;
        background:
          linear-gradient(120deg, transparent 0 48%, rgba(67, 238, 240, 0.025) 48.2%, transparent 48.5%),
          linear-gradient(300deg, transparent 0 58%, rgba(76, 125, 255, 0.02) 58.2%, transparent 58.5%);
        content: "";
        pointer-events: none;
      }
      main {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        width: 100%;
        height: 100%;
        padding: 39px 42px 31px;
        text-align: center;
      }
      .brand-mark {
        display: grid;
        width: 112px;
        height: 112px;
        place-items: center;
        filter: drop-shadow(0 0 13px rgba(67, 238, 240, 0.28));
        animation: mark-breathe 2.4s ease-in-out infinite;
      }
      .brand-mark svg {
        width: 112px;
        height: 112px;
        overflow: visible;
      }
      .mark-frame {
        fill: rgba(4, 23, 35, 0.18);
        stroke: url(#mark-stroke);
        stroke-width: 1.15;
      }
      .mark-orbit {
        fill: none;
        stroke: rgba(67, 238, 240, 0.48);
        stroke-linecap: round;
        stroke-width: 1;
      }
      .mark-core {
        fill: rgba(28, 130, 184, 0.12);
        stroke: url(#core-stroke);
        stroke-linecap: round;
        stroke-linejoin: round;
        stroke-width: 1.65;
      }
      .mark-detail {
        fill: none;
        stroke: rgba(154, 249, 250, 0.8);
        stroke-linecap: round;
        stroke-width: 1.1;
      }
      .mark-node {
        fill: #43eef0;
        filter: url(#node-glow);
      }
      h1 {
        margin: 11px 0 0;
        color: #f4f8ff;
        font-size: 24px;
        font-weight: 700;
        letter-spacing: 0.035em;
        line-height: 1.2;
        text-shadow: 0 0 18px rgba(67, 238, 240, 0.15);
      }
      #startup-message {
        min-height: 18px;
        margin: 8px 0 0;
        color: #91a5b8;
        font-size: 13px;
        font-weight: 400;
        letter-spacing: 0.02em;
        line-height: 1.4;
      }
      .progress {
        position: absolute;
        bottom: 31px;
        left: 50%;
        width: 232px;
        height: 8px;
        overflow: visible;
        transform: translateX(-50%);
      }
      .progress-svg {
        display: block;
        width: 232px;
        height: 8px;
        overflow: visible;
      }
      .progress-track-fill {
        fill: #061822;
      }
      .progress-track-outline {
        fill: none;
        stroke: rgba(46, 96, 121, 0.55);
        stroke-width: 0.65;
        vector-effect: non-scaling-stroke;
      }
      .progress-fill-group {
        transform: scaleX(0);
        transform-origin: left center;
        transform-box: view-box;
        visibility: hidden;
        filter: drop-shadow(0 0 2px rgba(56, 240, 247, 0.24));
        transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
      }
      .progress[data-state="running"] .progress-fill-group,
      .progress[data-state="complete"] .progress-fill-group {
        visibility: visible;
      }
      .progress-fill-base {
        fill: url(#progress-fill-gradient);
      }
      .progress-shimmer-motion {
        transform: translate3d(-38px, 0, 0);
        transform-box: view-box;
      }
      .progress-shimmer {
        fill: url(#progress-shimmer-gradient);
        opacity: 0.44;
      }
      .progress-leading-edge {
        fill: #bbfff8;
        opacity: 0.82;
      }
      .progress[data-state="running"] .progress-shimmer-motion {
        animation: progress-shimmer 1.45s linear infinite;
      }
      .progress[data-state="running"] .progress-leading-edge {
        animation: progress-edge-breathe 1.1s ease-in-out infinite;
      }
      .progress[data-state="complete"] .progress-leading-edge {
        opacity: 0.96;
      }
      @keyframes progress-shimmer {
        from {
          transform: translate3d(-38px, 0, 0);
        }
        to {
          transform: translate3d(270px, 0, 0);
        }
      }
      @keyframes progress-edge-breathe {
        0%,
        100% {
          opacity: 0.5;
        }
        50% {
          opacity: 1;
        }
      }
      @keyframes mark-breathe {
        0%,
        100% {
          opacity: 0.88;
          transform: translateY(0) scale(0.985);
        }
        50% {
          opacity: 1;
          transform: translateY(-2px) scale(1);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .brand-mark {
          animation: none;
        }
        .brand-mark {
          opacity: 1;
          transform: none;
        }
        .progress-fill-group {
          transition: none;
        }
        .progress[data-state="running"] .progress-shimmer-motion,
        .progress[data-state="running"] .progress-leading-edge {
          animation: none;
        }
      }
      @media (forced-colors: active) {
        body {
          background: Canvas;
          color: CanvasText;
        }
        .brand-mark {
          filter: none;
        }
        .mark-frame,
        .mark-orbit,
        .mark-core,
        .mark-detail {
          stroke: CanvasText;
        }
        .mark-node {
          fill: Highlight;
        }
        #startup-message {
          color: GrayText;
        }
        .progress-track-fill {
          fill: Canvas;
        }
        .progress-track-outline {
          stroke: ButtonText;
        }
        .progress-fill-base {
          fill: Highlight;
        }
        .progress-shimmer-motion,
        .progress-leading-edge {
          display: none;
        }
        .progress-fill-group {
          box-shadow: none;
          filter: none;
        }
      }
    </style>
  </head>
  <body>
    <main>
      <div class="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 112 112" role="presentation">
          <defs>
            <linearGradient id="mark-stroke" x1="12" y1="15" x2="100" y2="96" gradientUnits="userSpaceOnUse">
              <stop offset="0" stop-color="#4c7dff" />
              <stop offset="0.55" stop-color="#43eef0" />
              <stop offset="1" stop-color="#8cfaff" />
            </linearGradient>
            <linearGradient id="core-stroke" x1="30" y1="32" x2="83" y2="81" gradientUnits="userSpaceOnUse">
              <stop offset="0" stop-color="#8cfaff" />
              <stop offset="0.6" stop-color="#43eef0" />
              <stop offset="1" stop-color="#4c7dff" />
            </linearGradient>
            <filter id="node-glow" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="1.8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <rect class="mark-frame" x="17" y="17" width="78" height="78" rx="17" transform="rotate(45 56 56)" />
          <path class="mark-orbit" d="M26 37 56 20l30 17M26 75l30 17 30-17" />
          <path class="mark-orbit" d="M37 26 20 56l17 30M75 26l17 30-17 30" opacity="0.55" />
          <path class="mark-core" d="M36 39h22c10 0 18 7 18 17s-8 17-18 17H36V39Z" />
          <path class="mark-detail" d="M44 47v18h13c5 0 9-4 9-9s-4-9-9-9H44ZM29 56h8M75 56h8" />
          <circle class="mark-node" cx="29" cy="32" r="1.7" />
          <circle class="mark-node" cx="83" cy="80" r="1.7" opacity="0.72" />
          <circle class="mark-node" cx="78" cy="26" r="1.2" opacity="0.8" />
        </svg>
      </div>
      <h1 id="application-name"></h1>
      <p id="startup-message" role="status" aria-live="polite" aria-atomic="true">正在准备本地数据…</p>
      <div
        id="startup-progress"
        class="progress"
        data-state="empty"
        role="progressbar"
        aria-label="正在启动"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow="0"
        aria-valuetext="启动进度 0%"
        aria-busy="true"
      >
        <svg
          class="progress-svg"
          viewBox="0 0 232 8"
          role="presentation"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <linearGradient id="progress-fill-gradient" x1="0" y1="0" x2="232" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0" stop-color="#08a8e8" />
              <stop offset="0.35" stop-color="#17d9ea" />
              <stop offset="0.7" stop-color="#65f7ec" />
              <stop offset="1" stop-color="#bbfff8" />
            </linearGradient>
            <linearGradient id="progress-shimmer-gradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stop-color="#bbfff8" stop-opacity="0" />
              <stop offset="0.5" stop-color="#ffffff" stop-opacity="0.82" />
              <stop offset="1" stop-color="#bbfff8" stop-opacity="0" />
            </linearGradient>
            <clipPath id="progress-segments" clipPathUnits="userSpaceOnUse">
              <path d="M4 0H31L27 8H0Z M33 0H68L64 8H29Z M70 0H111L107 8H66Z M113 0H159L155 8H109Z M161 0H198L194 8H157Z M200 0H228Q232 0 232 4Q232 8 228 8H196Z" />
            </clipPath>
          </defs>
          <g class="progress-segment-mask" clip-path="url(#progress-segments)">
            <rect class="progress-track-fill" x="0" y="0" width="232" height="8" />
            <g id="progress-fill-group" class="progress-fill-group">
              <rect class="progress-fill-base" x="0" y="0" width="232" height="8" />
              <g class="progress-shimmer-motion">
                <rect class="progress-shimmer" x="-38" y="0" width="38" height="8" />
              </g>
              <rect class="progress-leading-edge" x="228" y="0" width="4" height="8" />
            </g>
          </g>
          <path
            class="progress-track-outline"
            d="M4 0H31L27 8H0Z M33 0H68L64 8H29Z M70 0H111L107 8H66Z M113 0H159L155 8H109Z M161 0H198L194 8H157Z M200 0H228Q232 0 232 4Q232 8 228 8H196Z"
          />
        </svg>
      </div>
    </main>
    <script>
      const applicationName = ${serializedApplicationName}
      let currentProgress = 0
      const applicationNameElement = document.getElementById('application-name')
      if (applicationNameElement) applicationNameElement.textContent = applicationName
      const progressElement = document.getElementById('startup-progress')
      if (progressElement) progressElement.setAttribute('aria-label', '正在启动：' + applicationName)
      const progressFillGroupElement = document.getElementById('progress-fill-group')
      const clampProgress = (value) => {
        if (!Number.isFinite(value)) return 0
        return Math.min(1, Math.max(0, value))
      }
      const renderProgress = () => {
        const progressPercent = Math.round(currentProgress * 100)
        const progressState = currentProgress <= 0
          ? 'empty'
          : currentProgress >= 1
            ? 'complete'
            : 'running'
        if (progressElement) {
          progressElement.setAttribute('aria-valuenow', String(progressPercent))
          progressElement.setAttribute('aria-valuetext', '启动进度 ' + progressPercent + '%')
          progressElement.setAttribute('aria-busy', currentProgress >= 1 ? 'false' : 'true')
          progressElement.setAttribute('data-state', progressState)
        }
        // 只渲染主进程给出的真实进度，流光和呼吸动画不会改变数值。
        if (progressFillGroupElement) {
          progressFillGroupElement.style.transform = 'scaleX(' + currentProgress + ')'
        }
      }
      window.updateStartupState = (state) => {
        if (!state || typeof state !== 'object') return
        const messageElement = document.getElementById('startup-message')
        if (typeof state.message === 'string' && messageElement) {
          messageElement.textContent = state.message
        }
        if (typeof state.progress === 'number' && Number.isFinite(state.progress)) {
          currentProgress = Math.max(currentProgress, clampProgress(state.progress))
          renderProgress()
        }
      }
    </script>
  </body>
</html>`
}

const STARTUP_FEEDBACK_HTML = createStartupFeedbackHtml(APPLICATION_NAME)

export interface StartupFeedbackController {
  update(update: StartupFeedbackUpdate): void
  show(): void
  focus(): void
  close(): void
}

/** 创建不触碰用户数据的启动提示，并允许主进程安全更新阶段文案。 */
export function createStartupFeedback(): StartupFeedbackController {
  const feedbackWindow = new BrowserWindow({
    width: 500,
    height: 340,
    center: true,
    show: true,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    movable: false,
    skipTaskbar: true,
    backgroundColor: '#020A12',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      devTools: false,
    },
  })

  let currentMessage = '正在准备本地数据…'
  let currentProgress = 0
  let lastDeliveredMessage: string | undefined
  let lastDeliveredProgressPercent: number | undefined
  let isPageReady = false
  let isClosed = false

  const applyState = (force = false) => {
    if (isClosed || feedbackWindow.isDestroyed()) return
    feedbackWindow.setTitle(currentMessage)
    if (!isPageReady) return
    const progressPercent = Math.round(currentProgress * 100)
    if (
      !force &&
      lastDeliveredMessage === currentMessage &&
      lastDeliveredProgressPercent === progressPercent
    ) {
      return
    }
    lastDeliveredMessage = currentMessage
    lastDeliveredProgressPercent = progressPercent
    const serializedState = serializeInlineScriptValue({
      message: currentMessage,
      progress: currentProgress,
    })
    void feedbackWindow.webContents
      .executeJavaScript(`window.updateStartupState(${serializedState})`, true)
      .catch(() => undefined)
  }

  feedbackWindow.webContents.on('did-finish-load', () => {
    isPageReady = true
    applyState(true)
  })
  feedbackWindow.on('closed', () => {
    isClosed = true
  })
  void feedbackWindow
    .loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(STARTUP_FEEDBACK_HTML)}`)
    .catch(() => undefined)

  return {
    update(update) {
      if (typeof update.message === 'string') currentMessage = update.message
      if (typeof update.progress === 'number' && Number.isFinite(update.progress)) {
        currentProgress = Math.max(currentProgress, clampProgress(update.progress))
      }
      applyState()
    },
    show() {
      if (isClosed || feedbackWindow.isDestroyed()) return
      if (!feedbackWindow.isVisible()) feedbackWindow.show()
    },
    focus() {
      if (isClosed || feedbackWindow.isDestroyed()) return
      feedbackWindow.show()
      feedbackWindow.focus()
    },
    close() {
      if (isClosed || feedbackWindow.isDestroyed()) return
      feedbackWindow.close()
    },
  }
}
