/**
 * 本地技术日志。
 * 日志字段会在写入前过滤用户正文和敏感文本，并按日期、大小和总文件数轮转。
 */
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'

type LogLevel = 'info' | 'warn' | 'error'
type LogContext = Record<string, unknown>

const MAX_LOG_FILE_BYTES = 1024 * 1024
const MAX_LOG_FILES = 10
const MAX_DIAGNOSTIC_BYTES = 5 * 1024 * 1024
const SENSITIVE_KEY_PATTERN =
  /(content|title|text|body|source|draft|note|tag|clipboard|password|token)/i

function toDateStamp(date = new Date()) {
  return date.toISOString().slice(0, 10)
}

function sanitizeContext(context: LogContext) {
  return Object.fromEntries(
    Object.entries(context)
      .filter(([key]) => !SENSITIVE_KEY_PATTERN.test(key))
      .map(([key, value]) => {
        if (
          value === null ||
          typeof value === 'boolean' ||
          typeof value === 'number'
        ) {
          return [key, value]
        }
        return [key, typeof value === 'string' ? value.slice(0, 200) : String(value)]
      }),
  )
}

export class LocalLogger {
  readonly directory: string

  constructor(userDataPath: string) {
    this.directory = path.join(userDataPath, 'logs')
  }

  initialize() {
    mkdirSync(this.directory, { recursive: true })
    this.removeExpiredFiles()
  }

  info(event: string, context: LogContext = {}) {
    this.write('info', event, context)
  }

  warn(event: string, context: LogContext = {}) {
    this.write('warn', event, context)
  }

  error(event: string, error: unknown, context: LogContext = {}) {
    this.write('error', event, {
      ...context,
      errorType: error instanceof Error ? error.name : typeof error,
    })
  }

  exportDiagnosticBundle(
    targetPath: string,
    metadata: Record<string, string | number | boolean | null>,
  ) {
    const logFiles = this.listLogFiles()
    let remainingBytes = MAX_DIAGNOSTIC_BYTES
    const logs = logFiles.flatMap((fileName) => {
      if (remainingBytes <= 0) return []
      const filePath = path.join(this.directory, fileName)
      const content = readFileSync(filePath, 'utf8').slice(0, remainingBytes)
      remainingBytes -= Buffer.byteLength(content)
      return [{ fileName, content }]
    })

    writeFileSync(
      targetPath,
      JSON.stringify(
        {
          format: 'desktop-workspace-diagnostics',
          exportedAt: new Date().toISOString(),
          metadata,
          privacy:
            '该文件仅包含应用版本、数据库版本和经过脱敏的技术日志，不包含笔记正文、标题、标签或完整提醒原文。',
          logs,
        },
        null,
        2,
      ),
      'utf8',
    )
  }

  private write(level: LogLevel, event: string, context: LogContext) {
    try {
      mkdirSync(this.directory, { recursive: true })
      let filePath = path.join(this.directory, `${toDateStamp()}.log`)
      if (existsSync(filePath) && statSync(filePath).size >= MAX_LOG_FILE_BYTES) {
        const rotatedPath = path.join(
          this.directory,
          `${toDateStamp()}-${Date.now()}.log`,
        )
        renameSync(filePath, rotatedPath)
      }

      filePath = path.join(this.directory, `${toDateStamp()}.log`)
      appendFileSync(
        filePath,
        `${JSON.stringify({
          timestamp: new Date().toISOString(),
          level,
          event: event.slice(0, 120),
          context: sanitizeContext(context),
        })}\n`,
        'utf8',
      )
      this.removeExpiredFiles()
    } catch {
      // 日志失败不能中断用户正在执行的业务操作。
    }
  }

  private listLogFiles() {
    if (!existsSync(this.directory)) return []
    return readdirSync(this.directory)
      .filter((fileName) => fileName.endsWith('.log'))
      .sort((left, right) => {
        const leftTime = statSync(path.join(this.directory, left)).mtimeMs
        const rightTime = statSync(path.join(this.directory, right)).mtimeMs
        return rightTime - leftTime
      })
  }

  private removeExpiredFiles() {
    this.listLogFiles()
      .slice(MAX_LOG_FILES)
      .forEach((fileName) => unlinkSync(path.join(this.directory, fileName)))
  }
}
