/**
 * 备份恢复核心流程测试。
 * 验证无效备份不改写当前数据，以及有效备份能在事务中恢复核心条目。
 */
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { LocalLogger } from '../logging/localLogger'
import { MemoryDatabase } from './testing/memoryDatabase'
import { DataSafetyError, DataSafetyService } from './dataSafetyService'

const temporaryDirectories: string[] = []

function createFixture() {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'desktop-workspace-backup-'))
  temporaryDirectories.push(directory)
  const database = new MemoryDatabase()
  const logger = new LocalLogger(directory)
  logger.initialize()
  const service = new DataSafetyService(
    database.asConnection(),
    path.join(directory, 'desktop-workspace.db'),
    directory,
    '0.1.0-test',
    4,
    logger,
  )
  return { database, directory, service }
}

afterEach(() => {
  temporaryDirectories.splice(0).forEach((directory) => {
    rmSync(directory, { recursive: true, force: true })
  })
})

describe('DataSafetyService', () => {
  it('从有效备份恢复条目并保留恢复前快照', () => {
    const { database, directory, service } = createFixture()
    const itemId = database.insertItem('备份中的标题')
    const backupPath = path.join(directory, 'backup.json')
    service.exportBackup(backupPath)

    database.setItemTitle(itemId, '恢复前的标题')
    const preview = service.selectRestoreFile(backupPath)
    const result = service.restoreSelected(preview.selectionId)

    expect(database.getItemTitle(itemId)).toBe('备份中的标题')
    expect(readFileSync(result.snapshotPath, 'utf8')).toContain('恢复前的标题')
  })

  it('损坏 JSON 不会改写当前条目', () => {
    const { database, directory, service } = createFixture()
    const itemId = database.insertItem('保持不变')
    const backupPath = path.join(directory, 'invalid.json')
    writeFileSync(backupPath, '{"format":', 'utf8')

    expect(() => service.selectRestoreFile(backupPath)).toThrow(DataSafetyError)
    expect(database.getItemTitle(itemId)).toBe('保持不变')
  })
})
