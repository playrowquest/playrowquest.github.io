import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve, dirname, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { lineId, SPOKEN, VOICES } from '../../src/content/spoken'
import { RELEASES, VERSION } from '../../src/content/releases'

const root = resolve('src')
const files = (dir: string): string[] => readdirSync(dir).flatMap(f => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : []
})
const all = files(root).map(p => ({ path: relative(root, p).split(sep).join('/'), full: p, text: readFileSync(p, 'utf8') }))

const ALLOWED: Record<string, string[]> = {
  content: ['content', 'domain'],
  domain: ['domain', 'content'],
  application: ['application', 'domain', 'content'],
  infrastructure: ['infrastructure', 'application', 'domain', 'content'],
  ui: ['ui', 'application', 'domain', 'content'],
}

describe('releases', () => {
  it('keeps the version shown to players equal to the package version, newest first', () => {
    expect(VERSION).toBe(JSON.parse(readFileSync('package.json', 'utf8')).version)
    const order = RELEASES.map(r => r.version.split('.').reduce((a, n) => a * 100 + Number(n), 0))
    expect(order).toEqual([...order].sort((a, b) => b - a))
  })
})

describe('architecture', () => {
  it('imports only point inward', () => {
    const bad: string[] = []
    for (const f of all) {
      const layer = f.path.split('/')[0]!
      const allowed = ALLOWED[layer]
      if (!allowed) continue
      for (const [, target] of f.text.matchAll(/(?:from|import)\s+'(\.[^']+)'/g)) {
        const to = relative(root, resolve(dirname(f.full), target!)).split(sep)[0]!
        if (!allowed.includes(to)) bad.push(`${f.path} -> ${target}`)
      }
      if (layer === 'domain' || layer === 'content') {
        if (/from '(?!\.)/.test(f.text)) bad.push(`${f.path} imports a package`)
        if (/\b(Date\.now|Math\.random|new Date\(\)|(window|document|navigator)\.)/.test(f.text)) bad.push(`${f.path} is not pure`)
      }
    }
    expect(bad).toEqual([])
  })
  it('never writes to a Bluetooth device', () => {
    expect(all.filter(f => /writeValue|\.writeDescriptor/.test(f.text)).map(f => f.path)).toEqual([])
  })
  it('never builds HTML or code from text, and contacts nobody', () => {
    const risky = /dangerouslySetInnerHTML|innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function|\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|https?:\/\/(?!localhost)[a-z]/
    // The only outside links lead to this project's own code, and open only when pressed.
    expect(all.filter(f => risky.test(f.path === 'ui/screens/HowItWorks.tsx' ? f.text.replace('https://github.com/playrowquest/', '') : f.path === 'infrastructure/audio/voice.ts' ? f.text.replace('fetch(file)', '') : f.text)).map(f => f.path)).toEqual([])
  })
  it('only points curious players to files that exist', () => {
    const page = all.find(f => f.path === 'ui/screens/HowItWorks.tsx')!.text
    const named = [...page.matchAll(/['"]((?:src|tests)\/[\w/.-]+\.tsx?)['"]/g)].map(m => m[1]!)
    expect(named.length).toBeGreaterThan(20)
    expect(named.filter(f => !statSync(f, { throwIfNoEntry: false }))).toEqual([])
  })
  it('contains no oscillator loop, melody or media track', () => {
    expect(all.filter(f => /<audio|new Audio\(|\.mp3|\.ogg|speechSynthesis/.test(f.text)).map(f => f.path)).toEqual(['infrastructure/audio/voice.ts'])
  })
  it('has a recording of every spoken line in every voice, and nothing else', () => {
    for (const v of VOICES) expect(readdirSync(`public/voice/${v.id}`).sort()).toEqual(SPOKEN.map(l => `${lineId(l)}.mp3`).sort())
    expect(readdirSync('public/voice').sort()).toEqual(VOICES.map(v => v.id).sort())
  })
})
