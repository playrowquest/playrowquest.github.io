import { DEFAULT_AVATAR, randomAvatar } from '../../src/content/avatar'
import { describe, expect, it } from 'vitest'
import { PROTOCOLS } from '../../src/domain/bluetooth/names'
import { parseHeartRate } from '../../src/domain/bluetooth/heartRate'
import { FrameCorrector, quirkFor } from '../../src/domain/bluetooth/quirks'
import { random } from '../../src/domain/game/random'
import { GameEngine } from '../../src/domain/game/engine'
import { sessionsToCsv } from '../../src/domain/sessions/export'
import { makeBackup, readBackup } from '../../src/domain/sessions/backup'
import { createProfile } from '../../src/domain/progression/profile'
import { Recorder } from '../../src/domain/sessions/recorder'
import { boatSpeed, TelemetryHub } from '../../src/domain/telemetry/hub'
import { session } from './fixtures'

/** Anyone nearby can run a device that calls itself a rower, so its data must be treated as hostile. */
describe('a hostile Bluetooth device', () => {
  it('cannot crash the game, freeze it or produce impossible values with junk packets', () => {
    for (const name of ['MRK-CRYDN-EVIL', 'Rower']) {
      const rnd = random(99), hub = new TelemetryHub(), corrector = new FrameCorrector(name), recorder = new Recorder()
      hub.traits = quirkFor(name)?.traits ?? hub.traits
      const engine = new GameEngine({ seed: 1, lanes: 3, cruise: 2.5, minutes: 600, difficulty: 'steady', steering: 'cadence', comfort: { low: 18, high: 26 }, obstacles: true, weights: { glint: 1, current: 1, rhythm: 1 }, endless: true, scored: true })
      engine.start()
      const bad: string[] = []
      for (let i = 0; i < 20000; i++) {
        const data = new DataView(Uint8Array.from({ length: Math.floor(rnd() * 24) }, () => Math.floor(rnd() * 256)).buffer)
        const protocol = PROTOCOLS[Math.floor(rnd() * PROTOCOLS.length)]!
        const { frame } = rnd() < 0.1 ? parseHeartRate(data) : protocol.parse(protocol.characteristics[Math.floor(rnd() * protocol.characteristics.length)]!, data)
        if (!Object.values(frame).every(Number.isFinite)) bad.push(`packet ${i}`)
        const t = i * 100
        hub.push(corrector.apply(frame, t), 'measured', t)
        const r = hub.read(t), speed = boatSpeed(r, hub.isRowing(t))
        if (!Object.values(r).every(v => Number.isFinite(v.value)) || !(speed >= 0 && speed <= 7)) bad.push(`reading ${i}`)
        engine.step(0.05, { speed, strokeRate: r.strokeRate?.value ?? null, rowing: hub.isRowing(t) })
        recorder.update(r, engine.activeTime, engine.distance, true)
      }
      expect(bad).toEqual([])
      expect(Number.isFinite(engine.distance)).toBe(true)
      expect(engine.lane).toBeGreaterThanOrEqual(0)
      expect(engine.lane).toBeLessThanOrEqual(2)
      expect(engine.moments.length).toBeLessThan(200)
    }
  })
  it('cannot plant a spreadsheet formula through its name', () => {
    for (const device of ['=cmd|x', '+1+1', '-2+3', '@SUM(A1)', '\t=1', '\r=1']) {
      // The name must arrive with a leading apostrophe, which makes a spreadsheet show it as plain text.
      expect(sessionsToCsv([session({ device })])).toContain(`'${device}`)
    }
  })
})

describe('a doctored backup', () => {
  const now = 1_800_000_000_000, me = { ...createProfile('p', 'Amal', '#5fe0c8', 5), xp: 900 }
  it('keeps a real backup exactly as it was', () => {
    const s = session({ samples: [{ t: 0, course: 0, strokeRate: 20, pace: null, power: 43, heartRate: null, distance: 0 }], notes: 'nice', effort: 5, recovery: 'Fine' })
    expect(readBackup(makeBackup({ profiles: [me], sessions: [s] }, now), now)).toEqual({ profiles: [me], sessions: [s] })
  })
  it('keeps any avatar the creator can make', () => {
    const rnd = random(5)
    for (let i = 0; i < 300; i++) { const avatar = randomAvatar(rnd); expect(readBackup(makeBackup({ profiles: [{ ...me, avatar }], sessions: [] }, now), now)!.profiles[0]!.avatar).toEqual(avatar) }
  })
  it('refuses anything that is not a backup', () => {
    for (const t of ['', 'null', '[]', '{}', '<html>', '{"app":"RowQuest"}', '{"app":"RowQuest","kind":"backup","version":1,"profiles":"x"}']) expect(readBackup(t, now)).toBeNull()
  })
  it('drops or limits every bad value', () => {
    const evil = {
      app: 'RowQuest', kind: 'backup', version: 1,
      profiles: [
        { id: '../../x', name: 'no' },
        { id: 'ok', name: 'x'.repeat(5000), color: 'url(https://evil.example/x)', xp: 1e308, comfort: { low: -9, high: 'a' }, missions: { 'emerald-1': { stars: 99, completions: -4, checkpoint: 7 }, constructor: {}, fake: {} }, badges: { launch: 'x', fake: 1 }, boat: { hull: 'paint-gold', paint: '<b>' }, visited: ['mars', 'oasis'], quest: { role: 'king', lights: -5, places: ['dock', 'dock', 'moon'], party: ['idris', 'idris', 'safa', 'mina'], done: { 'first-lamp': 1e99, fake: 1 }, goals: 7 }, avatar: { skin: 'url(x)', head: 'hijab', cloth: '#ffffff"><script>', beard: 9 } },
      ],
      sessions: [
        { id: 's', profileId: 'ok', startedAt: 9e99, mode: { kind: 'lane', worldId: 'oasis', label: 7, minutes: -1 }, duration: 'x', samples: [{ t: 1 }, { t: 1 }, { t: 0 }, 'x', { t: 2, pace: 0, heartRate: 9999 }], totals: { pace: { value: 'x', source: 'measured' }, power: { value: 5, source: 'lie' } }, extra: 'dropped' },
        { id: 'z', profileId: 'someone-else', mode: { kind: 'lane', worldId: 'oasis' } }, { id: 'y', profileId: 'ok', mode: { kind: 'hack', worldId: 'oasis' } }, null,
      ],
    }
    const b = readBackup(JSON.stringify(evil).replace('"fake":{}', '"__proto__":{"polluted":1}'), now)!
    expect(b.profiles).toHaveLength(1)
    const p = b.profiles[0]!
    expect(p).toMatchObject({ id: 'ok', color: '#ffd166', xp: 1e7, visited: ['oasis'], boat: { hull: 'hull-skiff', paint: 'paint-oak' } })
    expect(p.name).toHaveLength(24)
    expect(p.avatar).toEqual({ ...DEFAULT_AVATAR, head: 'hijab' })
    expect(p.quest).toEqual({ role: null, lights: 0, places: ['dock'], party: ['idris', 'safa'], done: { 'first-lamp': 100000 }, goals: [] })
    expect(p.missions).toEqual({ 'emerald-1': { stars: 3, completions: 0, checkpoint: 0.95 } })
    expect(Object.keys(p.badges)).toEqual(['launch'])
    expect(b.sessions).toHaveLength(1)
    expect(b.sessions[0]).not.toHaveProperty('extra')
    expect(b.sessions[0]!.startedAt).toBe(now)
    expect(b.sessions[0]!.samples.map(x => x.t)).toEqual([1, 2])
    expect(b.sessions[0]!.totals).toMatchObject({ pace: null, power: null })
    expect(({} as { polluted?: number }).polluted).toBeUndefined()
  })
})
