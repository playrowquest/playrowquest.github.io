import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { App, type Ports } from '../../src/application/app'
import { CALM_TALKS, CUES, TALKS } from '../../src/content/coach'
import { KnobTest } from '../../src/application/knobTest'
import { fromHex } from '../../src/domain/bluetooth/protocol'
import type { Clock, Packet, RowerLink, ServiceInfo } from '../../src/application/ports'
import { connectionReducer, initialConnection, type Connection, type ConnectionEvent } from '../../src/domain/bluetooth/connection'
import { encodeRowerData, FTMS_SERVICE, ROWER_DATA } from '../../src/domain/bluetooth/ftms'
import { SimulatedRower } from '../../src/domain/telemetry/simulatedRower'
import { IndexedDbRepository, MemoryRepository } from '../../src/infrastructure/storage/indexedDb'

class FakeClock implements Clock {
  t = 0
  private jobs: { at: number; run: () => void }[] = []
  now() { return this.t }
  after(ms: number, run: () => void) { const j = { at: this.t + ms, run }; this.jobs.push(j); return () => { this.jobs = this.jobs.filter(x => x !== j) } }
  async advance(ms: number) {
    this.t += ms
    const due = this.jobs.filter(j => j.at <= this.t)
    this.jobs = this.jobs.filter(j => j.at > this.t)
    for (const j of due) j.run()
    await new Promise(r => setTimeout(r, 0))
  }
}
class FakeLink implements RowerLink {
  readonly source = 'measured'
  name: string | null = 'Test Rower'
  services: ServiceInfo[] = [{ uuid: FTMS_SERVICE, characteristics: [{ uuid: ROWER_DATA, properties: ['notify'] }] }]
  up = true
  opens = 0
  closed = false
  private lost: (() => void) | null = null
  private packet: ((p: Packet) => void) | null = null
  async pick() { return this.name }
  async open(onLost: () => void) { this.opens++; if (!this.up) throw new Error('off'); this.lost = onLost }
  async discover() { return this.services }
  async subscribe(_s: string, _c: readonly string[], on: (p: Packet) => void) { this.packet = on; return 1 }
  private also: ((p: Packet) => void) | null = null
  async listenAlso(_s: string, _c: readonly string[], on: (p: Packet) => void) { this.also = on }
  sendPrivate(bytes: number[]) { this.also?.({ service: 'p', characteristic: '0000fff1-0000-1000-8000-00805f9b34fb', data: new DataView(Uint8Array.from(bytes).buffer) }) }
  hangUp() { this.hungUp++ }
  hungUp = 0
  close() { this.closed = true }
  send(data: DataView) { this.packet?.({ service: FTMS_SERVICE, characteristic: ROWER_DATA, data }) }
  drop() { this.up = false; this.lost?.() }
}

let said: string[] = []
let clock: FakeClock, link: FakeLink, app: App
const make = (over: Partial<Ports> = {}) => {
  let id = 0
  return new App({
    repository: new IndexedDbRepository(), fallback: new MemoryRepository(), clock,
    audio: { unlock() {}, configure() {}, place() {}, splash() {}, cue() {}, energy() {}, duck() {} },
    voice: { unlock() {}, configure() {}, voices: () => [], onVoices: () => () => undefined, say: async t => { said.push(t) }, stop() {} },
    platform: { keepAwake() {}, saveFile: () => true, copy: async () => true, newId: () => `id-${Date.now()}-${id++}`, newSeed: () => 7 },
    support: async () => ({ ok: true }), rowerLink: () => link, heartLink: () => link, demoLink: () => { throw new Error('unused') }, ...over,
  })
}
beforeEach(async () => {
  said = []
  clock = new FakeClock(); link = new FakeLink(); app = make()
  await app.init(); await app.wipe(); await app.init(); await app.addProfile('Test', '#ffffff')
})

/** Rows for some seconds, one packet and a few frames per half second. */
const rower = () => {
  const sim = new SimulatedRower()
  sim.controls = { ...sim.controls, rowing: true, style: 'steady' }
  return (seconds: number) => {
    const c = app.store.getState().controller!
    for (let i = 0; i < seconds * 10; i++) {
      clock.t += 100; sim.step(0.1)
      if (i % 5 === 0) link.send(encodeRowerData(sim.frame()))
      c.tick()
    }
  }
}

describe('connection reducer', () => {
  const go = (...e: ConnectionEvent[]) => e.reduce<Connection>(connectionReducer, initialConnection)
  it('walks the happy path and ignores nonsense', () => {
    expect(go({ type: 'request' }, { type: 'picked' }, { type: 'linked' }, { type: 'subscribed' }).phase).toBe('streaming')
    expect(go({ type: 'subscribed' }, { type: 'lost' }).phase).toBe('idle')
    expect(go({ type: 'request' }, { type: 'cancelled' }).phase).toBe('idle')
  })
  it('gives up after five retries', () => {
    let s = go({ type: 'request' }, { type: 'picked' }, { type: 'linked' }, { type: 'subscribed' }, { type: 'lost' })
    for (let i = 0; i < 4; i++) { s = connectionReducer(s, { type: 'retryFailed' }); expect(s.phase).toBe('reconnecting') }
    expect(connectionReducer(s, { type: 'retryFailed' }).phase).toBe('failed')
  })
})

describe('DeviceConnection', () => {
  it('treats a closed chooser as a choice, not an error', async () => {
    link.name = null
    await app.connectRower()
    expect(app.rower.store.getState().connection).toEqual(initialConnection)
  })
  it('explains a device without rowing data but still lists its services', async () => {
    link.services = [{ uuid: 'other', characteristics: [] }]
    await app.connectRower()
    expect(app.rower.phase).toBe('failed')
    expect(app.rower.store.getState().services).toHaveLength(1)
  })
  it('keeps trying a machine that does not answer at first', async () => {
    link.up = false
    const done = app.connectRower()
    await clock.advance(0)
    expect(app.rower.store.getState().connection).toMatchObject({ phase: 'connecting', attempt: 1 })
    await clock.advance(800)
    link.up = true
    await clock.advance(1500)
    await done
    expect(app.rower.phase).toBe('streaming')
    expect(link.opens).toBe(3)
  })
  it('explains itself after five tries, and can be cancelled in between', async () => {
    link.up = false
    const done = app.connectRower()
    for (const ms of [0, 800, 1500, 2500, 4000]) await clock.advance(ms)
    await done
    expect(app.rower.store.getState().connection).toMatchObject({ phase: 'failed', error: 'off' })
    expect(link.opens).toBe(5)
    void app.connectRower()
    await clock.advance(0)
    app.dropRower()
    await clock.advance(20000)
    expect(link.opens).toBe(6)
    expect(app.rower.phase).toBe('idle')
  })
  it('tries again when Windows hides the rowing data of a known rower', async () => {
    const real = link.services
    link.name = 'MRK-CRYDN-0001'
    link.services = [{ uuid: 'generic', characteristics: [] }]
    const done = app.connectRower()
    await clock.advance(0)
    expect(link.hungUp).toBe(1)
    link.services = real
    await clock.advance(800)
    await done
    expect(app.rower.phase).toBe('streaming')
  })
  it('reconnects by itself with growing waits', async () => {
    await app.connectRower()
    expect(app.rower.phase).toBe('streaming')
    link.drop()
    expect(app.rower.phase).toBe('reconnecting')
    await clock.advance(1000)
    expect(app.rower.store.getState().connection).toMatchObject({ phase: 'reconnecting', attempt: 1 })
    link.up = true
    await clock.advance(1000)
    expect(link.opens).toBe(2)
    await clock.advance(1000)
    expect(app.rower.phase).toBe('streaming')
  })
  it('stops retrying when the player disconnects', async () => {
    await app.connectRower()
    link.drop(); app.dropRower()
    await clock.advance(60000)
    expect(link.opens).toBe(1)
    expect(app.rower.phase).toBe('idle')
  })
})

/** Rows in small slices so that promises, such as the end of a spoken line, can settle in between. */
const rowSlowly = async (row: (s: number) => void, seconds: number) => { for (let i = 0; i < seconds; i++) { row(1); await Promise.resolve(); await Promise.resolve() } }

describe('the coach', () => {
  const coach = (style: 'off' | 'short' | 'full') => app.change(s => ({ ...s, audio: { ...s.audio, coach: style } }))
  it('gives a whole talk with captions, then leaves quiet', async () => {
    await app.connectRower()
    const c = app.prepare({ kind: 'lane', worldId: 'emerald' }), row = rower()
    await rowSlowly(row, 70)
    const talk = TALKS.find(t => t.every(l => said.includes(l)))
    expect(talk).toBeDefined()
    const count = said.length
    await rowSlowly(row, 15)
    expect(said.length - count).toBeLessThanOrEqual(2)
    expect(c.hud.getState().caption === null || said.includes(c.hud.getState().caption!)).toBe(true)
  })
  it('stops when paused, and says nothing when switched off or silent', async () => {
    await app.connectRower()
    const c = app.prepare({ kind: 'lane', worldId: 'emerald' }), row = rower()
    await rowSlowly(row, 45)
    c.pause()
    expect(c.hud.getState().caption).toBeNull()
    await app.finishPlay()
    coach('off'); said = []
    app.prepare({ kind: 'lane', worldId: 'emerald' })
    await rowSlowly(rower(), 60)
    expect(said).toEqual([])
    coach('full'); app.change(s => ({ ...s, audio: { ...s.audio, silent: true } }))
    app.prepare({ kind: 'lane', worldId: 'emerald' })
    await rowSlowly(rower(), 60)
    expect(said).toEqual([])
  })
  it('keeps to calm words in Recovery, and never talks about pushing, weight or calories', async () => {
    await app.connectRower()
    app.prepare({ kind: 'recovery', worldId: 'emerald' })
    await rowSlowly(rower(), 70)
    const calm = [...CALM_TALKS.flat(), ...CUES.start]
    expect(said.length).toBeGreaterThan(2)
    expect(said.filter(l => !calm.includes(l))).toEqual([])
    const all = [...TALKS.flat(), ...CALM_TALKS.flat(), ...Object.values(CUES).flat()].join(' ')
    expect(all).not.toMatch(/calorie|weight loss|burn|faster|harder|no pain|don.t stop|never quit|streak|one more minute/i)
  })
})

describe('the knob test', () => {
  /** Rows a Q1S through the whole test. `knob` says what the machine sends for each position. */
  const test = async (knob: (level: number) => { standard: number; own: number }) => {
    link.name = 'MRK-CRYDN-0001'
    await app.connectRower()
    const t = new KnobTest({ rower: app.rower, hub: app.hub, clock, voice: app.ports.voice, platform: app.ports.platform })
    t.tick()
    expect(t.store.getState().phase).toBe('waiting')
    for (let i = 0; i < 1300 && t.store.getState().phase !== 'done'; i++) {
      clock.t += 100
      const level = [1, 8, 16, 1][t.store.getState().step]!, { standard, own } = knob(level), strokes = Math.floor(clock.t / 2300)
      if (i % 10 === 0) link.send(fromHex(`fe00 36 ${hex(strokes)}00 30 960000 6f00 fd00 2b00 5000 ${hex(standard)}00`)!)
      if (i % 10 === 5) { link.sendPrivate([2, 0x42, 2, 0, 0, own, 27, 0, 0, 0x1c, 2, 0, 0, 0x45 ^ own, 3]); link.sendPrivate([2, 0x43, 1, i & 255, 0, strokes, 3]) }
      t.tick()
    }
    t.close()
    return t
  }
  const hex = (n: number) => (n & 255).toString(16).padStart(2, '0')
  it('finds the knob in the standard data', async () => {
    expect((await test(l => ({ standard: l, own: 0 }))).store.getState().finding).toMatchObject({ channel: '2ad1', byte: 17, low: 1, middle: 8, high: 16 })
  })
  it('finds it in Merach’s own data', async () => {
    const t = await test(l => ({ standard: 0, own: l }))
    expect(t.store.getState().finding).toMatchObject({ channel: 'fff1', kind: 0x42, byte: 5, low: 1, middle: 8, high: 16 })
    expect(t.report()).toContain('high fff1 0242')
  })
  it('says no when nothing follows the knob, whatever else changes', async () => {
    const t = await test(() => ({ standard: 0, own: 0 }))
    expect(t.store.getState()).toMatchObject({ phase: 'done', finding: null })
    expect(t.store.getState().packets).toBeGreaterThan(150)
    expect(said.at(-1)).toContain('All done')
  })
})

describe('playing', () => {
  it('begins on the first stroke, pauses when the machine is lost, resumes, and saves on stop', async () => {
    await app.connectRower()
    const c = app.prepare({ kind: 'campaign', missionId: 'emerald-1' })
    const row = rower()
    row(1)
    expect(c.engine.phase).toBe('ready')
    row(120)
    expect(c.engine.phase).toBe('rowing')
    expect(c.engine.tally.checkpoints).toBe(1)
    link.drop(); c.tick()
    expect(c.hud.getState()).toMatchObject({ phase: 'paused', pauseReason: 'device' })
    c.resume()
    expect(c.engine.phase).toBe('paused')
    link.up = true
    await clock.advance(1000)
    c.resume()
    expect(c.engine.phase).toBe('rowing')
    row(10)
    const id = await app.finishPlay()
    const s = app.store.getState().sessions[0]!
    expect(s.id).toBe(id)
    expect(s.completed).toBe(false)
    expect(s.totals.distance!.source).toBe('measured')
    expect(s.totals.distance!.value).toBeGreaterThan(200)
    expect(app.store.getState().outcome!.award.participation).toBeGreaterThan(15)
    expect(app.profile!.missions['emerald-1']!.checkpoint).toBeGreaterThan(0.2)
    // The next attempt starts there.
    expect(app.prepare({ kind: 'campaign', missionId: 'emerald-1' }).engine.progress).toBeCloseTo(app.profile!.missions['emerald-1']!.checkpoint)
  })
  it('learns the rhythm of a real rower and makes it the middle lane', async () => {
    await app.connectRower()
    const c = app.prepare({ kind: 'lane', worldId: 'emerald' })
    const sim = new SimulatedRower()
    sim.controls = { ...sim.controls, rowing: true, style: 'steady', rate: 29 }
    for (let i = 0; i < 300; i++) { clock.t += 100; sim.step(0.1); if (i % 5 === 0) link.send(encodeRowerData(sim.frame())); c.tick() }
    expect(c.engine.comfort).toEqual({ low: 24, high: 34 })
    expect(c.engine.lane).toBe(1)
  })
  it('finishes a mission, and everything survives a restart', async () => {
    await app.connectRower()
    const c = app.prepare({ kind: 'campaign', missionId: 'emerald-1' })
    rower()(330)
    expect(c.engine.phase).toBe('finished')
    await app.finishPlay()
    const { xp } = app.profile!
    expect(xp).toBeGreaterThan(130)
    const again = make()
    await again.init()
    expect(again.profile!.xp).toBe(xp)
    expect(again.profile!.missions['emerald-1']!.completions).toBe(1)
    expect(again.store.getState().sessions).toHaveLength(1)
  })
  it('recovers a session after a crash', async () => {
    await app.connectRower()
    app.prepare({ kind: 'lane', worldId: 'oasis' })
    rower()(60)
    await new Promise(r => setTimeout(r, 20))
    const again = make()
    await again.init()
    expect(again.store.getState().draft).not.toBeNull()
    await again.recoverDraft(true)
    expect(again.store.getState().sessions[0]!.duration).toBeGreaterThan(30)
    expect(await new IndexedDbRepository().draft()).toBeNull()
  })
  it('saves nothing when nobody rowed', async () => {
    await app.connectRower()
    app.prepare({ kind: 'explore', worldId: 'emerald' })
    expect(await app.finishPlay()).toBeNull()
    expect(app.store.getState().sessions).toHaveLength(0)
  })
  it('races a ghost to the same finish line', async () => {
    await app.connectRower()
    app.prepare({ kind: 'lane', worldId: 'emerald' })
    rower()(90)
    await app.finishPlay()
    const ghost = app.store.getState().sessions[0]!
    const c = app.prepare({ kind: 'ghost', session: ghost })
    rower()(60)
    expect(Math.abs(c.hud.getState().ghostGap!)).toBeLessThan(15)
  })
  it('moves everything to a new device through a backup, and never doubles it', async () => {
    await app.connectRower()
    app.prepare({ kind: 'lane', worldId: 'emerald' }); rower()(40)
    await app.finishPlay()
    const text = await app.backup(), before = app.profile!
    await app.wipe()
    const other = make()
    await other.init()
    expect(await other.restore('nonsense')).toBeNull()
    expect(await other.restore(text)).toBe(1)
    expect(other.profile).toEqual(before)
    expect(other.store.getState().sessions[0]!.samples.length).toBeGreaterThan(30)
    expect(await other.restore(text)).toBe(0)
    expect(other.store.getState().profiles).toHaveLength(1)
  })
  it('deletes a profile together with its sessions', async () => {
    await app.connectRower()
    app.prepare({ kind: 'explore', worldId: 'emerald' }); rower()(20)
    await app.finishPlay()
    const { id } = app.profile!
    await app.removeProfile(id)
    expect(app.profile).toBeNull()
    expect(await new IndexedDbRepository().sessions(id)).toHaveLength(0)
  })
})
