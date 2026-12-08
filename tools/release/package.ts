// Builds one portal target and copies it to a folder ready for upload (portals take a folder, not a ZIP):
// release/<game id>-<target>-<date>-<commit>/. The copy is checked with release:check.
// Usage: npm run release:package -- <crazygames|crazygames-full|poki> [--no-build]

import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { gameConfig } from '../../src/config.ts'
import { checkReleaseFolder, printReport } from './check.ts'

const targets = ['crazygames', 'crazygames-full', 'poki']

function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8' }).trim()
}

function localDate(): string {
  const now = new Date()
  const pad = (number: number) => String(number).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

const target = process.argv[2]
if (!targets.includes(target)) {
  console.error(`Usage: npm run release:package -- <${targets.join('|')}> [--no-build]`)
  process.exit(2)
}

if (!process.argv.includes('--no-build')) {
  execFileSync('npm', ['run', '--silent', `build:${target.replace('-full', ':full')}`], { stdio: 'inherit' })
}

const source = join('dist', target)
const dirty = git('status', '--porcelain') !== ''
const output = join('release', `${gameConfig.id}-${target}-${localDate()}-${git('rev-parse', '--short', 'HEAD')}${dirty ? '-dirty' : ''}`)
if (existsSync(output)) {
  console.error(`${output} already exists. Remove it first, so a package never mixes two builds.`)
  process.exit(1)
}

mkdirSync('release', { recursive: true })
cpSync(source, output, { recursive: true })
const report = checkReleaseFolder(output)
printReport(report)
if (report.errors.length) process.exit(1)
console.log(`Upload the contents of ${output}/ (index.html is in its root).`)
