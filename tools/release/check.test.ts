import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { checkReleaseFolder, limits } from './check.ts'

const roots: string[] = []
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

const goodFiles = {
  'index.html':
    '<!doctype html><link rel="icon" href="./favicon.svg"><script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script><script type="module" src="./assets/index-a1.js"></script>',
  'assets/index-a1.js': 'const ns="http://www.w3.org/2000/svg";fetch("./assets/data.json");const sep="/";',
  'assets/index-b2.css': 'body{background:url(./bg.svg)}',
  'favicon.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
}

/** Builds a folder from the good files with `changes` applied; a null value removes the file. */
function folderWith(changes: Record<string, string | null> = {}): string {
  const root = mkdtempSync(join(tmpdir(), 'release-check-'))
  roots.push(root)
  for (const [name, content] of Object.entries({ ...goodFiles, ...changes })) {
    if (content === null) continue
    mkdirSync(dirname(join(root, name)), { recursive: true })
    writeFileSync(join(root, name), content)
  }
  return root
}

const errorsOf = (changes: Record<string, string | null>) => checkReleaseFolder(folderWith(changes)).errors

test('a clean folder passes without errors or warnings', () => {
  const report = checkReleaseFolder(folderWith())
  assert.deepEqual(report.errors, [])
  assert.deepEqual(report.warnings, [])
  assert.equal(report.files, 4)
})

test('a missing folder fails', () => {
  assert.match(checkReleaseFolder(join(tmpdir(), 'release-check-missing')).errors[0], /does not exist/)
})

test('a missing index.html in the root fails, even with one in a subfolder', () => {
  assert.match(errorsOf({ 'index.html': null, 'sub/index.html': '<html>' }).join('\n'), /index\.html is missing/)
})

test('absolute paths in HTML, CSS and JS fail', () => {
  assert.match(errorsOf({ 'index.html': '<script src="/assets/x.js"></script>' }).join('\n'), /index\.html: absolute path \/assets\/x\.js/)
  assert.match(errorsOf({ 'assets/index-b2.css': 'a{background:url(/bg.png)}' }).join('\n'), /index-b2\.css: absolute path \/bg\.png/)
  assert.match(errorsOf({ 'assets/index-a1.js': 'load("/assets/sound.mp3")' }).join('\n'), /index-a1\.js: absolute path \/assets\/sound\.mp3/)
})

test('every absolute candidate of a srcset fails, relative ones do not', () => {
  const errors = errorsOf({
    'index.html': '<img srcset="./a.png 1x, /b.png 2x,\n  /c.png 480w" src="./a.png"><link rel="preload" as="image" imagesrcset="/d.webp 2x">',
  }).join('\n')
  assert.match(errors, /absolute path \/b\.png/)
  assert.match(errors, /absolute path \/c\.png/)
  assert.match(errors, /absolute path \/d\.webp/)
  assert.doesNotMatch(errors, /\/a\.png/)
  assert.deepEqual(errorsOf({ 'index.html': '<img srcset="./a.png 1x, assets/b.png 2x" src="./a.png">' }), [])
})

test('absolute paths in SVG, JSON and web manifest files fail', () => {
  assert.match(errorsOf({ 'favicon.svg': '<svg><image xlink:href="/sprite.png"/></svg>' }).join('\n'), /favicon\.svg: absolute path \/sprite\.png/)
  assert.match(errorsOf({ 'assets/levels.json': '{"image":"/assets/level.webp"}' }).join('\n'), /levels\.json: absolute path \/assets\/level\.webp/)
  const manifest = errorsOf({ 'site.webmanifest': '{"start_url": "/", "icons": [{"src": "/icon-192.png"}]}' }).join('\n')
  assert.match(manifest, /site\.webmanifest: absolute path \/(\n|$)/)
  assert.match(manifest, /site\.webmanifest: absolute path \/icon-192\.png/)
  assert.deepEqual(errorsOf({ 'site.webmanifest': '{"start_url": "./", "icons": [{"src": "icon-192.png"}]}' }), [])
})

test('an address outside the official SDK hosts fails, an SDK address does not', () => {
  assert.match(errorsOf({ 'assets/index-a1.js': 'fetch("https://example.com/api")' }).join('\n'), /external address https:\/\/example\.com/)
  assert.deepEqual(errorsOf({ 'assets/index-a1.js': 'import("https://game-cdn.poki.com/scripts/v2/poki-sdk.js")' }), [])
})

test('the development hook, the sound board and source maps fail', () => {
  assert.match(errorsOf({ 'assets/index-a1.js': 'window.__gameTestControl={}' }).join('\n'), /__gameTest/)
  assert.match(errorsOf({ 'sounds.html': '<html>' }).join('\n'), /sounds\.html/)
  assert.match(errorsOf({ 'assets/index-a1.js.map': '{}' }).join('\n'), /source map assets\/index-a1\.js\.map/)
  assert.match(errorsOf({ 'assets/index-a1.js': 'x\n//# sourceMappingURL=index-a1.js.map' }).join('\n'), /refers to a source map/)
})

test('more files than the limit fail', () => {
  const extra = Object.fromEntries(Array.from({ length: limits.maxFiles }, (_, number) => [`assets/f${number}.txt`, 'x']))
  assert.match(errorsOf(extra).join('\n'), /1504 files, the limit is 1500/)
})

test('a size over 20 MB warns and over 50 MB fails', () => {
  const warned = checkReleaseFolder(folderWith({ 'assets/big.bin': 'x'.repeat(limits.warnBytes + 1) }))
  assert.deepEqual(warned.errors, [])
  assert.match(warned.warnings[0], /MB, over 20 MB/)
  assert.match(errorsOf({ 'assets/huge.bin': 'x'.repeat(limits.maxBytes + 1) }).join('\n'), /MB, the limit is 50 MB/)
})

test('a game with its own full screen button fails, the portals provide one', () => {
  assert.match(errorsOf({ 'assets/index-a1.js': 'document.documentElement.requestFullscreen()' }).join('\n'), /Fullscreen API/)
  assert.match(errorsOf({ 'assets/index-a1.js': 'el.webkitRequestFullscreen()' }).join('\n'), /Fullscreen API/)
})

test('fonts and styles from a font service fail, they must be bundled', () => {
  assert.match(errorsOf({ 'index.html': '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito">' }).join('\n'), /external address https:\/\/fonts\.googleapis\.com/)
  assert.match(errorsOf({ 'assets/index-b2.css': '@font-face{font-family:A;src:url(/fonts/a.woff2)}' }).join('\n'), /absolute path \/fonts\/a\.woff2/)
  assert.deepEqual(errorsOf({ 'assets/index-b2.css': '@font-face{font-family:A;src:url(./fonts/a.woff2)}' }), [])
})

test('a library file that only contains the Fullscreen API passes when it is listed, other files still fail', () => {
  const library = 'el.requestFullscreen()'
  const folder = folderWith({ 'assets/three-a1.js': library, 'assets/index-a1.js': library })
  const errors = checkReleaseFolder(folder, ['assets/three-a1.js']).errors
  assert.equal(errors.length, 1)
  assert.match(errors[0], /^assets\/index-a1\.js: .*gameConfig\.fullscreenAllowedFiles/)
})
