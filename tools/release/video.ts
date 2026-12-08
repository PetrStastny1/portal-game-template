// Records the two preview videos portals ask for (1920x1080 and 1080x1620, 15-20 s, H.264, no sound) from the
// development build. The game is driven only through window.__gameTestControl (docs/plan/API.md, "Testovací háčky"):
// it opens a level and plays its stored solution, so nothing here knows what the game looks like. When the solution
// is shorter than the video, the next level (or the same one again after the last) is played. CrazyGames wants the
// video to START with the static cover, so each video opens with its cover (from `media:covers`) held for a second.
// The recording shows no mouse cursor: Playwright does not draw it and the game is driven without the mouse.
// Usage: PORT=<port> npm run media:video -- [--level <n>] [--headed]   (needs ffmpeg and ffprobe on PATH)

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, type Page } from '@playwright/test'
import { gameConfig } from '../../src/config.ts'
import { startDevServer } from './dev-server.ts'

/** `cover` is the CrazyGames cover of the same proportions (1920x1080 and 800x1200, the 2:3 one, scaled up). */
const formats = [
  { width: 1920, height: 1080, cover: `crazygames/${gameConfig.id}-cover-1920x1080.png` },
  { width: 1080, height: 1620, cover: `crazygames/${gameConfig.id}-cover-800x1200.png` },
]
const coverSeconds = 1
const minSeconds = 15
const maxSeconds = 20
/** Recording targets a little over the minimum, so the cut video never falls below it. */
const targetSeconds = 15.6
/** The first frames after a level opens may still show the loading; they are cut. */
const leadInSeconds = 0.3
const maxBytes = 50 * 1024 * 1024
const outputFolder = 'release/media'

const missingCovers = formats.map(({ cover }) => `${outputFolder}/${cover}`).filter((file) => !existsSync(file))
if (missingCovers.length) {
  console.error(`The video starts with the cover; make it first: npm run media:covers -- --art <artwork>\nMissing: ${missingCovers.join(', ')}`)
  process.exit(2)
}

const levelFlag = process.argv.indexOf('--level')
const startLevel = levelFlag === -1 ? 1 : Number(process.argv[levelFlag + 1])
if (!Number.isInteger(startLevel) || startLevel < 1) {
  console.error('Usage: PORT=<port> npm run media:video -- [--level <n>] [--headed]')
  process.exit(2)
}
const headed = process.argv.includes('--headed')

/** Plays solutions from the start level on until the recording is long enough; returns when the level became playable. */
async function recordGameplay(page: Page, since: number): Promise<{ playableAt: number; seconds: number }> {
  await page.waitForFunction(() => window.__gameTestControl !== undefined)
  await page.evaluate((level) => window.__gameTestControl!.openLevel(level), startLevel)
  const playableAt = (Date.now() - since) / 1000
  const playingFrom = Date.now()
  let level = startLevel
  while ((Date.now() - playingFrom) / 1000 < targetSeconds) {
    await page.evaluate(() => window.__gameTestControl!.playSolution())
    if ((Date.now() - playingFrom) / 1000 >= targetSeconds) break
    // Past the last level the control rejects with a RangeError; the video then starts over from the first level.
    level = await page.evaluate(async (next) => {
      try {
        await window.__gameTestControl!.openLevel(next)
        return next
      } catch (error) {
        if (!(error instanceof RangeError)) throw error
        await window.__gameTestControl!.openLevel(1)
        return 1
      }
    }, level + 1)
  }
  return { playableAt, seconds: (Date.now() - playingFrom) / 1000 }
}

function probe(file: string): { width: number; height: number; seconds: number; streams: string[]; codec: string } {
  const output = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height:format=duration', '-of', 'json', file], {
    encoding: 'utf8',
  })
  const info = JSON.parse(output) as { streams: { codec_type: string; codec_name: string; width?: number; height?: number }[]; format: { duration: string } }
  const video = info.streams.find((stream) => stream.codec_type === 'video')!
  return {
    width: video.width!,
    height: video.height!,
    codec: video.codec_name,
    seconds: Number(info.format.duration),
    streams: info.streams.map((stream) => stream.codec_type),
  }
}

const server = await startDevServer()
const scratch = mkdtempSync(join(tmpdir(), 'preview-video-'))
const browser = await chromium.launch({ headless: !headed })
let failed = false
try {
  mkdirSync(outputFolder, { recursive: true })
  for (const { width, height, cover } of formats) {
    const context = await browser.newContext({
      viewport: { width, height },
      locale: 'en-US',
      recordVideo: { dir: scratch, size: { width, height } },
    })
    const since = Date.now()
    const page = await context.newPage()
    await page.goto(server.url)
    await page.addStyleTag({ content: '*{cursor:none!important}' })
    const { playableAt, seconds } = await recordGameplay(page, since)
    await context.close()
    const recording = await page.video()!.path()

    const start = playableAt + leadInSeconds
    const length = Math.min(seconds - leadInSeconds, maxSeconds - coverSeconds)
    const file = join(outputFolder, `${gameConfig.id}-preview-${width}x${height}.mp4`)
    const encoded = join(scratch, `${width}x${height}.mp4`)
    const scaled = (input: number, name: string) => `[${input}:v]scale=${width}:${height},fps=30,format=yuv420p[${name}]`
    execFileSync('ffmpeg', [
      '-v', 'error', '-y',
      '-loop', '1', '-t', String(coverSeconds), '-i', `${outputFolder}/${cover}`,
      '-ss', start.toFixed(2), '-t', length.toFixed(2), '-i', recording,
      '-filter_complex', `${scaled(0, 'cover')};${scaled(1, 'play')};[cover][play]concat=n=2:v=1:a=0[out]`,
      '-map', '[out]', '-an', '-c:v', 'libx264', '-crf', '20', '-movflags', '+faststart', encoded,
    ])
    renameSync(encoded, file)

    const result = probe(file)
    const size = statSync(file).size
    const problems = [
      result.width !== width || result.height !== height ? `size ${result.width}x${result.height}` : '',
      result.seconds < minSeconds || result.seconds > maxSeconds ? `length ${result.seconds.toFixed(1)} s` : '',
      result.codec !== 'h264' ? `codec ${result.codec}` : '',
      result.streams.some((type) => type !== 'video') ? 'has a non-video stream (sound)' : '',
      size > maxBytes ? `${(size / 1024 / 1024).toFixed(1)} MB` : '',
    ].filter(Boolean)
    console.log(`${problems.length ? 'FAIL' : 'OK  '} ${file}: ${result.width}x${result.height}, ${result.seconds.toFixed(1)} s, ${result.codec}, ${(size / 1024 / 1024).toFixed(1)} MB${problems.length ? ` (${problems.join(', ')})` : ''}`)
    if (problems.length) failed = true
  }
} finally {
  await browser.close()
  server.stop()
  rmSync(scratch, { recursive: true, force: true })
}
if (failed) process.exit(1)
