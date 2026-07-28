/**
 * 应用数据目录迁移服务。
 * 负责将运行中的本地数据安全复制到用户选择的新目录；原目录始终保留，防止迁移异常导致数据不可恢复。
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import type Database from 'better-sqlite3'
import type { LocalLogger } from '../logging/localLogger'

const DATA_DIRECTORY_CONFIG_FOLDER = '.desktop-workspace'
const DATA_DIRECTORY_CONFIG_FILE = 'data-directory.json'

interface DataDirectoryConfiguration {
  dataDirectory: string
}

/**
 * 读取独立于业务数据目录的位置配置，以便应用启动前即可确定 Electron 的 userData 路径。
 */
export function resolveDataDirectory(appDataDirectory: string, defaultDataDirectory: string) {
  const configPath = getDataDirectoryConfigPath(appDataDirectory)
  if (!existsSync(configPath)) return defaultDataDirectory

  try {
    const configuration = JSON.parse(
      readFileSync(configPath, 'utf8'),
    ) as Partial<DataDirectoryConfiguration>
    return typeof configuration.dataDirectory === 'string' && path.isAbsolute(configuration.dataDirectory)
      ? path.resolve(configuration.dataDirectory)
      : defaultDataDirectory
  } catch {
    return defaultDataDirectory
  }
}

export class DataDirectoryService {
  constructor(
    private readonly currentDataDirectory: string,
    private readonly databasePath: string,
    private readonly database: Database.Database,
    private readonly appDataDirectory: string,
    private readonly logger: LocalLogger,
  ) {}

  /**
   * 将现有业务数据迁移至空目录。SQLite 使用在线备份 API，避免复制 WAL 文件时得到不完整数据库。
   */
  async migrate(targetDirectory: string) {
    const resolvedTargetDirectory = path.resolve(targetDirectory)
    this.validateTargetDirectory(resolvedTargetDirectory)
    mkdirSync(resolvedTargetDirectory, { recursive: true })

    try {
      this.copySupportingDataDirectories(resolvedTargetDirectory)
      await this.backupDatabase(resolvedTargetDirectory)
      this.saveDataDirectory(resolvedTargetDirectory)
      this.logger.info('data-directory.migrated', {
        targetDirectory: resolvedTargetDirectory,
      })
      return resolvedTargetDirectory
    } catch (error) {
      this.logger.error('data-directory.migration.failed', error, {
        targetDirectory: resolvedTargetDirectory,
      })
      throw error
    }
  }

  private validateTargetDirectory(targetDirectory: string) {
    const sourceDirectory = path.resolve(this.currentDataDirectory)
    if (
      isSameOrNestedPath(sourceDirectory, targetDirectory) ||
      isSameOrNestedPath(targetDirectory, sourceDirectory)
    ) {
      throw new Error('新目录不能与当前数据目录相同，也不能位于其父子目录中。')
    }

    if (!existsSync(targetDirectory)) return
    if (!statSync(targetDirectory).isDirectory()) {
      throw new Error('请选择一个可写入的文件夹。')
    }
    if (readdirSync(targetDirectory).length) {
      throw new Error('请选择空文件夹，避免覆盖其中已有的文件。')
    }
  }

  private copySupportingDataDirectories(targetDirectory: string) {
    // Electron 缓存可能被当前进程占用且无需迁移，业务数据仅包含日志与各类备份快照。
    const directoriesToMigrate = new Set(['backups', 'logs'])
    readdirSync(this.currentDataDirectory, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && directoriesToMigrate.has(entry.name))
      .forEach((entry) => {
        cpSync(
          path.join(this.currentDataDirectory, entry.name),
          path.join(targetDirectory, entry.name),
          { recursive: true, errorOnExist: true, force: false },
        )
      })
  }

  private async backupDatabase(targetDirectory: string) {
    const databaseRelativePath = path.relative(this.currentDataDirectory, this.databasePath)
    if (databaseRelativePath.startsWith('..') || path.isAbsolute(databaseRelativePath)) {
      throw new Error('当前数据库不在应用数据目录中，无法执行目录迁移。')
    }

    const targetDatabasePath = path.join(targetDirectory, databaseRelativePath)
    mkdirSync(path.dirname(targetDatabasePath), { recursive: true })
    await this.database.backup(targetDatabasePath)
  }

  private saveDataDirectory(dataDirectory: string) {
    const configPath = getDataDirectoryConfigPath(this.appDataDirectory)
    mkdirSync(path.dirname(configPath), { recursive: true })
    writeFileSync(
      configPath,
      JSON.stringify({ dataDirectory } satisfies DataDirectoryConfiguration, null, 2),
      'utf8',
    )
  }
}

function getDataDirectoryConfigPath(appDataDirectory: string) {
  return path.join(appDataDirectory, DATA_DIRECTORY_CONFIG_FOLDER, DATA_DIRECTORY_CONFIG_FILE)
}

function isSameOrNestedPath(parentDirectory: string, candidateDirectory: string) {
  const normalizedParent = normalizePath(parentDirectory)
  const normalizedCandidate = normalizePath(candidateDirectory)
  return (
    normalizedParent === normalizedCandidate ||
    normalizedCandidate.startsWith(`${normalizedParent}${path.sep}`)
  )
}

function normalizePath(value: string) {
  const normalizedValue = path.resolve(value)
  return process.platform === 'win32' ? normalizedValue.toLocaleLowerCase() : normalizedValue
}