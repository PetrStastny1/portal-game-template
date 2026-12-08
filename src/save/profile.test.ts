import { deepStrictEqual, equal } from 'node:assert/strict'
import { test } from 'node:test'
import { profileVersion } from './contract.ts'
import { isLocalDate, migrate, migrations } from './profile.ts'

test('there is one migration step for every older profile version', () => {
  equal(migrations.length + 1, profileVersion)
})

test('an older profile goes through every later step in order, a current one through none', () => {
  const steps = [
    (stored: Record<string, unknown>) => ({ ...stored, version: 2, log: [...(stored.log as string[]), '1→2'] }),
    (stored: Record<string, unknown>) => ({ ...stored, version: 3, log: [...(stored.log as string[]), '2→3'] }),
  ]
  deepStrictEqual(migrate({ version: 1, log: [] }, 1, steps), { version: 3, log: ['1→2', '2→3'] })
  deepStrictEqual(migrate({ version: 2, log: [] }, 2, steps), { version: 3, log: ['2→3'] })
  deepStrictEqual(migrate({ version: 3, log: [] }, 3, steps), { version: 3, log: [] })
})

test('local dates are real calendar days written as YYYY-MM-DD', () => {
  for (const date of ['2026-12-08', '2028-02-29', '2026-01-01']) equal(isLocalDate(date), true, date)
  for (const date of ['2026-02-29', '2026-13-01', '2026-1-1', '20261208', 20261208, undefined]) {
    equal(isLocalDate(date), false, String(date))
  }
})
