// `npm run levels:check`: every registered levels.json is exactly what `levels:generate` writes from the campaign
// settings. Kept out of `npm test` because it builds the whole campaign again.

import { isDeepStrictEqual } from 'node:util'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildCampaign } from './campaign.ts'
import { campaigns } from './campaigns.ts'

let stale = 0
for (const { settings } of campaigns) {
  const delivered: unknown = JSON.parse(readFileSync(settings.file, 'utf8'))
  const generated: unknown = JSON.parse(JSON.stringify(buildCampaign(settings)))
  const matches = isDeepStrictEqual(delivered, generated)
  if (!matches) stale += 1
  process.stdout.write(
    `${settings.name}: ${fileURLToPath(settings.file)} ${matches ? 'matches' : 'differs from'} levels:generate\n`,
  )
}
if (stale > 0) {
  process.stderr.write('Run `npm run levels:generate` and commit the result, or restore the campaign settings.\n')
  process.exitCode = 1
}
