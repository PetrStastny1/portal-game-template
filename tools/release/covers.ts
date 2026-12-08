// Makes the two cover sets the portals ask for from one piece of artwork WITHOUT any text: CrazyGames covers carry the
// game's name (and nothing else, nothing in the top left corner where the portal puts its "New" label), the Poki cover
// is a square without text. The artwork is a striking character or object, not a screenshot; the tool only crops it.
// Usage: npm run media:covers -- --art <image file> [--focus <x>,<y>]   (focus: 0-100 percent of the artwork that stays visible)

import { mkdirSync, readFileSync } from 'node:fs'
import { extname } from 'node:path'
import { chromium } from '@playwright/test'
import { gameConfig } from '../../src/config.ts'

export interface CoverSize {
  /** Folder under release/media and the portal it is for. */
  portal: 'crazygames' | 'poki'
  width: number
  height: number
  /** CrazyGames covers show the game's name, Poki covers no text at all. */
  title: boolean
}

export const coverSizes: readonly CoverSize[] = [
  { portal: 'crazygames', width: 1920, height: 1080, title: true },
  { portal: 'crazygames', width: 800, height: 1200, title: true },
  { portal: 'crazygames', width: 800, height: 800, title: true },
  // Poki asks for at least 628x628; a larger square survives the portal's own scaling better.
  { portal: 'poki', width: 1024, height: 1024, title: false },
]

const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)

/** One full-bleed picture; the title, when asked for, sits bottom centre, large, on a soft shade for contrast. */
export function coverHtml(size: CoverSize, artUrl: string, name: string, focus = '50% 50%'): string {
  const title = size.title
    ? `<h1>${escapeHtml(name)}</h1>`
    : ''
  const fontSize = Math.round(Math.min(size.width, size.height) * 0.13)
  return `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;width:${size.width}px;height:${size.height}px;overflow:hidden}
body{background:url(${artUrl}) ${focus}/cover no-repeat;position:relative;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
h1{position:absolute;left:5%;right:5%;bottom:6%;margin:0;text-align:center;font-size:${fontSize}px;line-height:1.05;font-weight:900;color:#fff;
-webkit-text-stroke:${Math.round(fontSize / 14)}px #1b2a4a;paint-order:stroke fill;text-shadow:0 ${Math.round(fontSize / 12)}px ${Math.round(fontSize / 6)}px rgb(0 0 0/.35)}
</style>${title}`
}

const mimeTypes: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' }

if (import.meta.main) {
  const flag = (name: string) => {
    const index = process.argv.indexOf(name)
    return index === -1 ? undefined : process.argv[index + 1]
  }
  const art = flag('--art')
  const mime = art ? mimeTypes[extname(art).toLowerCase()] : undefined
  if (!art || !mime) {
    console.error('Usage: npm run media:covers -- --art <png|jpg|webp|svg file with the artwork, without text> [--focus <x>,<y>]')
    process.exit(2)
  }
  const [x = 50, y = 50] = (flag('--focus')?.split(',') ?? []).map(Number)
  if (![x, y].every((percent) => Number.isFinite(percent) && percent >= 0 && percent <= 100)) {
    console.error('--focus needs two numbers from 0 to 100, for example --focus 70,40')
    process.exit(2)
  }
  const artUrl = `data:${mime};base64,${readFileSync(art).toString('base64')}`
  const browser = await chromium.launch()
  try {
    for (const size of coverSizes) {
      const folder = `release/media/${size.portal}`
      mkdirSync(folder, { recursive: true })
      const page = await browser.newPage({ viewport: { width: size.width, height: size.height } })
      await page.setContent(coverHtml(size, artUrl, gameConfig.name, `${x}% ${y}%`))
      const file = `${folder}/${gameConfig.id}-cover-${size.width}x${size.height}.png`
      await page.screenshot({ path: file })
      await page.close()
      console.log(`OK   ${file}`)
    }
  } finally {
    await browser.close()
  }
}
