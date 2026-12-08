// Checks a portal build folder before it is uploaded: what the portals reject (absolute paths, too many or too large
// files, source maps) and what must never ship (development hooks, the sound board).
// Usage: npm run release:check [folder…]   default: dist/crazygames dist/crazygames-full dist/poki

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import { gameConfig } from '../../src/config.ts'

export const limits = {
  maxFiles: 1500,
  maxBytes: 50 * 1024 * 1024,
  warnBytes: 20 * 1024 * 1024,
}

/** Hosts a portal build may load from: the official SDK scripts, plus XML namespaces that are never fetched. */
const allowedHosts = ['sdk.crazygames.com', 'game-cdn.poki.com', 'www.w3.org']

const textExtensions = new Set(['.html', '.css', '.js', '.mjs', '.svg', '.json', '.webmanifest'])
const assetExtensions = 'js|mjs|css|html|json|png|jpe?g|webp|avif|gif|svg|ico|mp3|ogg|wav|m4a|mp4|webm|woff2?|ttf|otf|wasm|glb|gltf|bin'

export interface ReleaseReport {
  folder: string
  files: number
  bytes: number
  errors: string[]
  warnings: string[]
}

function listFiles(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
}

const isAbsolutePath = (path: string) => path.startsWith('/') && !path.startsWith('//')

/**
 * Absolute paths and foreign hosts in one text file: `/x.png`, `url(/x)`, `src="/x"` (also `xlink:href` in SVG),
 * every candidate of `srcset="a.png 1x, /b.png 2x"`, `"src": "/x"` or `"start_url": "/"` in a manifest, `https://…`.
 */
function pathProblems(text: string): string[] {
  const problems = new Set<string>()
  for (const match of text.matchAll(/\b(?:src|href|action|poster|data)\s*=\s*["'](\/(?!\/)[^"']*)["']/g)) problems.add(`absolute path ${match[1]}`)
  for (const match of text.matchAll(/\b(?:srcset|imagesrcset)\s*=\s*(["'])(.*?)\1/gs)) {
    for (const candidate of match[2].split(',')) {
      const url = candidate.trim().split(/\s+/)[0]
      if (isAbsolutePath(url)) problems.add(`absolute path ${url}`)
    }
  }
  for (const match of text.matchAll(/"(?:src|href|url|start_url|scope|action)"\s*:\s*"(\/(?!\/)[^"]*)"/g)) problems.add(`absolute path ${match[1]}`)
  for (const match of text.matchAll(/url\(\s*["']?(\/(?!\/)[^"')\s]*)/g)) problems.add(`absolute path ${match[1]}`)
  for (const match of text.matchAll(new RegExp(`["'\`](/[\\w@.~-][\\w@.~/-]*\\.(?:${assetExtensions}))(?:\\?[^"'\`]*)?["'\`]`, 'g'))) {
    problems.add(`absolute path ${match[1]}`)
  }
  for (const match of text.matchAll(/(?:https?:)?\/\/([a-z0-9.-]+\.[a-z]{2,})(?::\d+)?\/?[^\s"'`)<>]*/gi)) {
    const host = match[1].toLowerCase()
    if (!allowedHosts.includes(host)) problems.add(`external address ${match[0]}`)
  }
  return [...problems]
}

export function checkReleaseFolder(folder: string, fullscreenAllowedFiles: readonly string[] = gameConfig.fullscreenAllowedFiles): ReleaseReport {
  const report: ReleaseReport = { folder, files: 0, bytes: 0, errors: [], warnings: [] }
  let isFolder = false
  try {
    isFolder = statSync(folder).isDirectory()
  } catch {
    // reported below
  }
  if (!isFolder) {
    report.errors.push('the folder does not exist')
    return report
  }

  const files = listFiles(folder)
  report.files = files.length
  for (const file of files) {
    const name = relative(folder, file).split('\\').join('/')
    const size = statSync(file).size
    report.bytes += size
    if (name === 'sounds.html') report.errors.push('sounds.html is the development sound board and must not ship')
    if (name.endsWith('.map')) report.errors.push(`source map ${name}`)
    if (!textExtensions.has(extname(name))) continue
    const text = readFileSync(file, 'utf8')
    if (text.includes('__gameTest')) report.errors.push(`${name}: contains the development hook __gameTest`)
    if (/requestFullscreen/i.test(text) && !fullscreenAllowedFiles.includes(name)) {
      report.errors.push(`${name}: mentions the Fullscreen API; the portals provide the full screen button. If a bundled library only contains it, list the file in gameConfig.fullscreenAllowedFiles in src/config.ts`)
    }
    if (/\/\/[#@]\s*sourceMappingURL=/.test(text)) report.errors.push(`${name}: refers to a source map`)
    for (const problem of pathProblems(text)) report.errors.push(`${name}: ${problem}`)
  }

  if (!files.some((file) => relative(folder, file) === 'index.html')) report.errors.push('index.html is missing in the root of the folder')
  if (report.files > limits.maxFiles) report.errors.push(`${report.files} files, the limit is ${limits.maxFiles}`)
  const megabytes = (report.bytes / 1024 / 1024).toFixed(1)
  if (report.bytes > limits.maxBytes) report.errors.push(`${megabytes} MB, the limit is ${limits.maxBytes / 1024 / 1024} MB`)
  else if (report.bytes > limits.warnBytes) report.warnings.push(`${megabytes} MB, over ${limits.warnBytes / 1024 / 1024} MB (the limit for the mobile main page is 20 MB)`)
  return report
}

export function printReport(report: ReleaseReport): void {
  const megabytes = (report.bytes / 1024 / 1024).toFixed(2)
  console.log(`${report.errors.length ? 'FAIL' : 'OK  '} ${report.folder} (${report.files} files, ${megabytes} MB)`)
  for (const warning of report.warnings) console.log(`     warning: ${warning}`)
  for (const error of report.errors) console.log(`     error: ${error}`)
}

if (import.meta.main) {
  const folders = process.argv.length > 2 ? process.argv.slice(2) : ['dist/crazygames', 'dist/crazygames-full', 'dist/poki']
  const reports = folders.map((folder) => checkReleaseFolder(folder))
  for (const report of reports) printReport(report)
  if (reports.some((report) => report.errors.length)) process.exit(1)
}
