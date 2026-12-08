// `npm run levels:generate`: builds every registered campaign and writes its levels.json.

import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildCampaign } from './campaign.ts'
import { campaigns } from './campaigns.ts'

for (const { settings } of campaigns) {
  const levels = buildCampaign(settings)
  writeFileSync(settings.file, `${JSON.stringify(levels, null, 2)}\n`)
  process.stdout.write(`${settings.name}: ${levels.length} levels -> ${fileURLToPath(settings.file)}\n`)
}
