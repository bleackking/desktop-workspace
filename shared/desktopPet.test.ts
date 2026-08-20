import { describe, expect, it } from 'vitest'
import {
  DESKTOP_PET_DEFAULT_SIZE,
  createDefaultDesktopPetSettings,
  desktopPetActionFrameCounts,
  desktopPetActionValues,
  normalizeDesktopPetSettings,
  resolveDesktopPetBounds,
} from './desktopPet'

describe('desktop pet settings', () => {
  it('uses a disabled default for installations without pet settings', () => {
    expect(createDefaultDesktopPetSettings()).toEqual({
      enabled: false,
      size: DESKTOP_PET_DEFAULT_SIZE,
      opacity: 1,
      clickThrough: false,
    })
  })

  it('keeps only valid persisted values and falls back for malformed legacy settings', () => {
    expect(
      normalizeDesktopPetSettings({
        enabled: true,
        size: 176,
        opacity: 0.8,
        clickThrough: true,
      }),
    ).toEqual({ enabled: true, size: 176, opacity: 0.8, clickThrough: true })

    expect(
      normalizeDesktopPetSettings({
        enabled: 'yes',
        size: 999,
        opacity: 0.2,
        clickThrough: 'true',
      }),
    ).toEqual(createDefaultDesktopPetSettings())
  })
})

describe('desktop pet animation and bounds', () => {
  it('contains the confirmed complete action catalog', () => {
    expect(desktopPetActionValues).toHaveLength(20)
    expect(desktopPetActionValues).toContain('notify')
    expect(desktopPetActionValues).toContain('clap')
    expect(desktopPetActionFrameCounts.idle).toBe(8)
    expect(desktopPetActionFrameCounts.clap).toBe(6)
    const totalFrameCount = Object.values(desktopPetActionFrameCounts).reduce(
      (total, count) => total + count,
      0,
    )
    expect(totalFrameCount).toBe(140)
  })

  it('returns the work-area lower-left fallback when a saved position is no longer visible', () => {
    const workArea = { x: 0, y: 0, width: 1280, height: 720 }
    expect(
      resolveDesktopPetBounds(
        { x: -900, y: -600, width: 176, height: 176 },
        [workArea],
        workArea,
        176,
      ),
    ).toEqual({ x: 24, y: 520, width: 176, height: 176 })
  })
})
