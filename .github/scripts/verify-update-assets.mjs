import { createHash } from 'node:crypto'
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'

const assetsDirectoryArgument = process.argv[2]

if (!assetsDirectoryArgument) {
  throw new Error('请传入待校验的发布文件目录。')
}

const assetsDirectory = resolve(assetsDirectoryArgument)
const requiredManifests = ['latest.yml', 'latest-mac.yml']

for (const manifestName of requiredManifests) {
  if (!existsSync(resolveAssetPath(manifestName))) {
    throw new Error(`缺少更新描述文件：${manifestName}`)
  }
}

const manifestNames = readdirSync(assetsDirectory)
  .filter((fileName) => /^latest(?:-.+)?\.yml$/.test(fileName))
  .sort()

for (const manifestName of manifestNames) {
  await verifyManifest(manifestName)
}

console.log(`更新发布文件校验通过，共检查 ${manifestNames.length} 个更新描述文件。`)

async function verifyManifest(manifestName) {
  const manifestPath = resolveAssetPath(manifestName)
  const manifestContent = readFileSync(manifestPath, 'utf8')
  const primaryPath = readRootValue(manifestContent, 'path', manifestName)
  const primarySha512 = readRootValue(manifestContent, 'sha512', manifestName)
  assertReleaseNotes(manifestContent, manifestName)
  const entries = readFileEntries(manifestContent, manifestName)
  const primaryEntry = entries.find((entry) => entry.url === primaryPath)

  if (!primaryEntry) {
    throw new Error(`${manifestName} 的 files 列表未包含主更新包：${primaryPath}`)
  }
  if (primaryEntry.sha512 !== primarySha512) {
    throw new Error(`${manifestName} 的主更新包哈希与 files 列表不一致。`)
  }

  for (const entry of entries) {
    await verifyFile(entry, manifestName)
  }

  if (primaryPath.endsWith('.exe') && !existsSync(resolveAssetPath(`${primaryPath}.blockmap`))) {
    throw new Error(`Windows 安装包缺少 blockmap：${primaryPath}.blockmap`)
  }
}

function readRootValue(manifestContent, key, manifestName) {
  const match = manifestContent.match(new RegExp(`^${key}:[\\t ]*(.+)$`, 'm'))
  if (!match) {
    throw new Error(`${manifestName} 缺少根节点 ${key}。`)
  }
  return normalizeScalar(match[1])
}

function assertReleaseNotes(manifestContent, manifestName) {
  const lines = manifestContent.split(/\r?\n/)
  const releaseNotesIndex = lines.findIndex((line) => /^releaseNotes:\s*/.test(line))
  if (releaseNotesIndex < 0) {
    throw new Error(`${manifestName} 缺少当前版本的更新日志。`)
  }

  const rootLine = lines[releaseNotesIndex].match(/^releaseNotes:\s*(.*)$/)
  const inlineValue = normalizeScalar(rootLine?.[1] ?? '')
  if (inlineValue && !/^[>|][+-]?$/.test(inlineValue)) return

  const blockLines = []
  for (const line of lines.slice(releaseNotesIndex + 1)) {
    if (!/^\s/.test(line)) break
    blockLines.push(line)
  }
  if (!blockLines.join('\n').trim()) {
    throw new Error(`${manifestName} 的当前版本更新日志为空。`)
  }
}

function readFileEntries(manifestContent, manifestName) {
  const entries = []
  let currentEntry

  for (const line of manifestContent.split(/\r?\n/)) {
    const urlMatch = line.match(/^\s*-\s+url:\s*(.+)$/)
    if (urlMatch) {
      if (currentEntry) entries.push(assertCompleteEntry(currentEntry, manifestName))
      currentEntry = { url: normalizeScalar(urlMatch[1]) }
      continue
    }

    if (!currentEntry) continue

    const sha512Match = line.match(/^\s+sha512:\s*(.+)$/)
    if (sha512Match) {
      currentEntry.sha512 = normalizeScalar(sha512Match[1])
      continue
    }

    const sizeMatch = line.match(/^\s+size:\s*(\d+)\s*$/)
    if (sizeMatch) {
      currentEntry.size = Number(sizeMatch[1])
    }
  }

  if (currentEntry) entries.push(assertCompleteEntry(currentEntry, manifestName))
  if (entries.length === 0) {
    throw new Error(`${manifestName} 的 files 列表为空。`)
  }
  return entries
}

function assertCompleteEntry(entry, manifestName) {
  if (!entry.url || !entry.sha512 || !Number.isSafeInteger(entry.size)) {
    throw new Error(`${manifestName} 中的文件条目缺少 url、sha512 或 size。`)
  }
  return entry
}

async function verifyFile(entry, manifestName) {
  const filePath = resolveAssetPath(entry.url)
  if (!existsSync(filePath)) {
    throw new Error(`${manifestName} 引用的发布文件不存在：${entry.url}`)
  }

  const actualSize = statSync(filePath).size
  if (actualSize !== entry.size) {
    throw new Error(`${entry.url} 文件大小不一致，期望 ${entry.size}，实际 ${actualSize}。`)
  }

  const actualSha512 = await calculateSha512(filePath)
  if (actualSha512 !== entry.sha512) {
    throw new Error(`${entry.url} 的 SHA-512 与 ${manifestName} 不一致。`)
  }
}

function resolveAssetPath(fileName) {
  const normalizedName = normalizeScalar(fileName)
  const filePath = resolve(assetsDirectory, normalizedName)

  if (dirname(filePath) !== assetsDirectory || basename(filePath) !== normalizedName) {
    throw new Error(`更新描述文件包含不安全的文件路径：${fileName}`)
  }
  return filePath
}

function normalizeScalar(value) {
  const normalizedValue = value.trim()
  const quote = normalizedValue[0]

  if ((quote === '"' || quote === "'") && normalizedValue.endsWith(quote)) {
    return normalizedValue.slice(1, -1)
  }
  return normalizedValue
}

function calculateSha512(filePath) {
  return new Promise((resolveHash, rejectHash) => {
    const hash = createHash('sha512')
    const stream = createReadStream(filePath)

    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('error', rejectHash)
    stream.on('end', () => resolveHash(hash.digest('base64')))
  })
}
