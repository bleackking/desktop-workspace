/** 截图 IPC 注册与边界校验。 */
import { ipcMain } from 'electron'
import { z } from 'zod'
import { IPC_CHANNELS } from '@shared/ipc'
import type { ScreenshotOutputInput } from '@shared/screenshot'
import type { ScreenshotService } from '../screenshots/screenshotService'

const idSchema = z.string().uuid()
const screenshotOutputMetadataSchema = z
  .object({
    sessionId: idSchema,
    action: z.enum(['copy', 'save', 'pin']),
    format: z.enum(['png', 'jpeg']),
    pixelRatio: z.number().finite().min(0.1).max(10),
  })
  .strict()

function parseScreenshotBytes(value: unknown) {
  if (value instanceof ArrayBuffer) return value

  if (ArrayBuffer.isView(value)) {
    // 兼容热更新前传入的类型化数组，并消除跨上下文原型差异。
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength).slice().buffer
  }

  throw new Error('截图图像数据无效。')
}

const pinOpacitySchema = z.number().finite().min(0.1).max(1)
const pixelColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const pinZoomDirectionSchema = z.enum(['in', 'out'])
const pinMovePhaseSchema = z.enum(['start', 'update', 'end'])
const pinTransformActionSchema = z.enum([
  'rotate-clockwise',
  'rotate-counterclockwise',
  'flip-horizontal',
  'flip-vertical',
  'reset',
])

export function registerScreenshotIpcHandlers(screenshotService: ScreenshotService) {
  ipcMain.handle(IPC_CHANNELS.screenshotStart, () => screenshotService.start())
  ipcMain.handle(IPC_CHANNELS.screenshotSessionGet, (event, sessionId: unknown) =>
    screenshotService.getSessionView(event.sender.id, idSchema.parse(sessionId)),
  )
  ipcMain.handle(IPC_CHANNELS.screenshotFinish, (event, input: unknown) => {
    if (typeof input !== 'object' || input === null || !('bytes' in input)) {
      throw new Error('截图输出数据无效。')
    }
    const rawInput = input as Record<string, unknown>
    const metadata = screenshotOutputMetadataSchema.parse({
      sessionId: rawInput.sessionId,
      action: rawInput.action,
      format: rawInput.format,
      pixelRatio: rawInput.pixelRatio,
    })
    const bytes = parseScreenshotBytes(rawInput.bytes)
    return screenshotService.finish(
      event.sender.id,
      { ...metadata, bytes } satisfies ScreenshotOutputInput,
    )
  })
  ipcMain.handle(IPC_CHANNELS.screenshotCancel, (event, sessionId: unknown) =>
    screenshotService.cancel(event.sender.id, idSchema.parse(sessionId)),
  )
  ipcMain.handle(
    IPC_CHANNELS.screenshotColorCopy,
    (event, sessionId: unknown, color: unknown) =>
      screenshotService.copyPixelColor(
        event.sender.id,
        idSchema.parse(sessionId),
        pixelColorSchema.parse(color),
      ),
  )
  ipcMain.handle(IPC_CHANNELS.screenshotPinGet, (event, pinId: unknown) =>
    screenshotService.getPinView(event.sender.id, idSchema.parse(pinId)),
  )
  ipcMain.handle(IPC_CHANNELS.screenshotPinClose, (event, pinId: unknown) =>
    screenshotService.closePin(event.sender.id, idSchema.parse(pinId)),
  )
  ipcMain.handle(IPC_CHANNELS.screenshotPinHide, (event, pinId: unknown) =>
    screenshotService.hidePin(event.sender.id, idSchema.parse(pinId)),
  )
  ipcMain.handle(
    IPC_CHANNELS.screenshotPinOpacity,
    (event, pinId: unknown, opacity: unknown) =>
      screenshotService.setPinOpacity(
        event.sender.id,
        idSchema.parse(pinId),
        pinOpacitySchema.parse(opacity),
      ),
  )
  ipcMain.handle(
    IPC_CHANNELS.screenshotPinZoom,
    (event, pinId: unknown, direction: unknown) =>
      screenshotService.zoomPin(
        event.sender.id,
        idSchema.parse(pinId),
        pinZoomDirectionSchema.parse(direction),
      ),
  )
  ipcMain.handle(
    IPC_CHANNELS.screenshotPinMove,
    (event, pinId: unknown, phase: unknown) =>
      screenshotService.movePin(
        event.sender.id,
        idSchema.parse(pinId),
        pinMovePhaseSchema.parse(phase),
      ),
  )
  ipcMain.handle(
    IPC_CHANNELS.screenshotPinTransform,
    (event, pinId: unknown, action: unknown) =>
      screenshotService.transformPin(
        event.sender.id,
        idSchema.parse(pinId),
        pinTransformActionSchema.parse(action),
      ),
  )
  ipcMain.handle(
    IPC_CHANNELS.screenshotPinClickThrough,
    (event, pinId: unknown, enabled: unknown) =>
      screenshotService.setPinClickThrough(
        event.sender.id,
        idSchema.parse(pinId),
        z.boolean().parse(enabled),
      ),
  )
}
