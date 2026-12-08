// Takes the screenshots for the portal form and the store pages: title, level select and a level, each at 1920x1080
// and 1080x1620, from the development build. The level opens through window.__gameTestControl; the title and the
// level select are the template's own screens, reached through their buttons.
// Usage: PORT=<port> npm run media:screens -- [--level <n>] [--headed]

import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { gameConfig } from '../../src/config.ts'
import { startDevServer } from './dev-server.ts'

const formats = [
  { width: 1920, height: 1080 },
  { width: 1080, height: 1620 },
]
const outputFolder = 'release/media'
const levelFlag = process.argv.indexOf('--level')
const level = levelFlag === -1 ? 1 : Number(process.argv[levelFlag + 1])
if (!Number.isInteger(level) || level < 1) {
  console.error('Usage: PORT=<port> npm run media:screens -- [--level <n>] [--headed]')
  process.exit(2)
}

/** A returning player who has won level 1 today: the title screen opens without the daily reward window. */
const today = '2026-01-01'
const storedProfile = {
  version: 1,
  settings: { music: true, effects: true, vibration: true },
  results: { 1: { stars: 3, best: 1 } },
  unlockedLevel: 2,
  coins: 0,
  firstVisit: today,
  game: null,
}

const server = await startDevServer()
const browser = await chromium.launch({ headless: !process.argv.includes('--headed') })
try {
  mkdirSync(outputFolder, { recursive: true })
  for (const { width, height } of formats) {
    const context = await browser.newContext({ viewport: { width, height }, locale: 'en-US' })
    const page = await context.newPage()
    await page.addInitScript(
      ({ key, profile, date }) => {
        localStorage.setItem(key, JSON.stringify(profile))
        window.__gameTestToday = date
      },
      { key: `${gameConfig.id}.profile`, profile: storedProfile, date: today },
    )
    const shoot = async (name: string) => {
      const file = `${outputFolder}/${gameConfig.id}-${name}-${width}x${height}.png`
      await page.screenshot({ path: file })
      console.log(`OK   ${file}`)
    }
    await page.goto(server.url)
    await page.getByRole('heading', { name: gameConfig.name }).waitFor()
    await shoot('title')
    await page.getByRole('button', { name: 'Levels' }).click()
    await page.getByRole('region', { name: 'Select a level' }).waitFor()
    await shoot('levels')
    await page.evaluate((target) => window.__gameTestControl!.openLevel(target), level)
    await shoot(`level-${level}`)
    await context.close()
  }
} finally {
  await browser.close()
  server.stop()
}
