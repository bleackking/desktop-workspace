/** 长截图帧拼接工具，使用降采样匹配重叠区域，避免在主线程逐像素比较原图。 */

interface OverlapMatch {
  overlap: number
  score: number
  duplicate: boolean
}

export interface LongScreenshotStitchResult {
  canvas: HTMLCanvasElement
  usedFrameCount: number
  stoppedByDuplicate: boolean
}

const SAMPLE_WIDTH = 160
const MAX_OUTPUT_HEIGHT = 30_000

export async function loadScreenshotImage(dataUrl: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('截图帧解码失败。'))
    image.src = dataUrl
  })
}

function createSample(image: HTMLImageElement) {
  const scale = Math.min(1, SAMPLE_WIDTH / image.naturalWidth)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('无法创建长截图匹配画布。')
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

function compareRows(
  previous: ImageData,
  current: ImageData,
  previousStartY: number,
  currentStartY: number,
  height: number,
) {
  const width = Math.min(previous.width, current.width)
  let difference = 0
  let sampleCount = 0
  for (let y = 0; y < height; y += 3) {
    for (let x = 0; x < width; x += 4) {
      const previousOffset = ((previousStartY + y) * previous.width + x) * 4
      const currentOffset = ((currentStartY + y) * current.width + x) * 4
      difference += Math.abs(previous.data[previousOffset] - current.data[currentOffset])
      difference += Math.abs(previous.data[previousOffset + 1] - current.data[currentOffset + 1])
      difference += Math.abs(previous.data[previousOffset + 2] - current.data[currentOffset + 2])
      sampleCount += 3
    }
  }
  return sampleCount ? difference / sampleCount : Number.POSITIVE_INFINITY
}

function findOverlap(previousImage: HTMLImageElement, currentImage: HTMLImageElement): OverlapMatch {
  const previous = createSample(previousImage)
  const current = createSample(currentImage)
  const comparableHeight = Math.min(previous.height, current.height)
  const fullScore = compareRows(previous, current, 0, 0, comparableHeight)
  if (fullScore < 3.5) {
    return { overlap: previousImage.naturalHeight, score: fullScore, duplicate: true }
  }

  const minimumOverlap = Math.max(8, Math.round(comparableHeight * 0.08))
  const maximumOverlap = Math.max(minimumOverlap, Math.round(comparableHeight * 0.88))
  const step = Math.max(2, Math.round(comparableHeight / 100))
  let bestSampleOverlap = minimumOverlap
  let bestScore = Number.POSITIVE_INFINITY

  for (let overlap = minimumOverlap; overlap <= maximumOverlap; overlap += step) {
    const score = compareRows(
      previous,
      current,
      previous.height - overlap,
      0,
      overlap,
    )
    if (score < bestScore) {
      bestScore = score
      bestSampleOverlap = overlap
    }
  }

  const scale = previousImage.naturalHeight / previous.height
  const fallbackOverlap = Math.round(previousImage.naturalHeight * 0.12)
  return {
    overlap:
      bestScore <= 42 ? Math.round(bestSampleOverlap * scale) : fallbackOverlap,
    score: bestScore,
    duplicate: false,
  }
}

export async function stitchLongScreenshotFrames(
  frameDataUrls: string[],
): Promise<LongScreenshotStitchResult> {
  if (!frameDataUrls.length) throw new Error('没有可拼接的截图帧。')
  const images = await Promise.all(frameDataUrls.map(loadScreenshotImage))
  const segments: { image: HTMLImageElement; cropTop: number; sourceHeight?: number }[] = [
    { image: images[0], cropTop: 0 },
  ]
  let totalHeight = images[0].naturalHeight
  let stoppedByDuplicate = false

  for (let index = 1; index < images.length; index += 1) {
    const previous = images[index - 1]
    const current = images[index]
    const match = findOverlap(previous, current)
    if (match.duplicate) {
      stoppedByDuplicate = true
      break
    }
    const cropTop = Math.min(current.naturalHeight - 1, Math.max(0, match.overlap))
    const remainingHeight = current.naturalHeight - cropTop
    if (totalHeight + remainingHeight > MAX_OUTPUT_HEIGHT) {
      const allowedHeight = MAX_OUTPUT_HEIGHT - totalHeight
      if (allowedHeight > 0) {
        segments.push({ image: current, cropTop, sourceHeight: allowedHeight })
        totalHeight = MAX_OUTPUT_HEIGHT
      }
      break
    }
    segments.push({ image: current, cropTop })
    totalHeight += remainingHeight
  }

  const output = document.createElement('canvas')
  output.width = images[0].naturalWidth
  output.height = totalHeight
  const context = output.getContext('2d')
  if (!context) throw new Error('无法创建长截图输出画布。')

  let targetY = 0
  for (const segment of segments) {
    const sourceHeight =
      segment.sourceHeight ?? segment.image.naturalHeight - segment.cropTop
    context.drawImage(
      segment.image,
      0,
      segment.cropTop,
      segment.image.naturalWidth,
      sourceHeight,
      0,
      targetY,
      output.width,
      sourceHeight,
    )
    targetY += sourceHeight
  }

  return {
    canvas: output,
    usedFrameCount: segments.length,
    stoppedByDuplicate,
  }
}
