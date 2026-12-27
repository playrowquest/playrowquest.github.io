// Publishes dist/, or the folder given, as the only commit of the gh-pages branch.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()
const [folder = 'dist', remote = 'origin'] = process.argv.slice(2)
const origin = git(['remote', 'get-url', remote])
const identity = ['user.name', 'user.email'].map(k => [k, git(['config', k])])
const dir = mkdtempSync(join(tmpdir(), 'rowquest-pages-'))
try {
  cpSync(folder, dir, { recursive: true })
  writeFileSync(join(dir, '.nojekyll'), '')
  git(['init', '-q', '-b', 'gh-pages'], dir)
  for (const [k, v] of identity) git(['config', k, v], dir)
  git(['add', '-A'], dir)
  git(['commit', '-q', '-m', 'Publish RowQuest'], dir)
  git(['push', '-q', '--force', origin, 'gh-pages'], dir)
  console.log('Published to the gh-pages branch.')
} finally { rmSync(dir, { recursive: true, force: true }) }
