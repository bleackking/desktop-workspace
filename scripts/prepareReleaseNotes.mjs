/**
 * 为 electron-builder 准备当前版本的更新日志。
 * docs/release-notes 是唯一来源，生成文件仅供构建更新元数据使用。
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const projectDirectory = resolve(scriptDirectory, '..')
const packageFilePath = resolve(projectDirectory, 'package.json')
const packageMetadata = JSON.parse(await readFile(packageFilePath, 'utf8'))
const applicationVersion =
  typeof packageMetadata.version === 'string' ? packageMetadata.version.trim() : ''

if (!applicationVersion) {
  throw new Error('package.json 缺少有效的应用版本号。')
}

const releaseNotesSourcePath = resolve(
  projectDirectory,
  'docs',
  'release-notes',
  `${applicationVersion}.md`,
)
const releaseNotesTargetPath = resolve(projectDirectory, 'build', 'release-notes.md')

let releaseNotes
try {
  releaseNotes = await readFile(releaseNotesSourcePath, 'utf8')
} catch {
  throw new Error(`缺少当前版本更新日志：docs/release-notes/${applicationVersion}.md`)
}

if (!releaseNotes.trim()) {
  throw new Error(`当前版本更新日志为空：docs/release-notes/${applicationVersion}.md`)
}

await mkdir(dirname(releaseNotesTargetPath), { recursive: true })
await writeFile(releaseNotesTargetPath, releaseNotes, 'utf8')