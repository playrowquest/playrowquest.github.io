import { describe, expect, it } from 'vitest'
import { laneBand, laneForCadence, lanesForSteering, normaliseComfort } from '../../src/domain/game/cadence'
import { layCourse, LEAD_SECONDS, type CourseSpec, type Difficulty, type Steering } from '../../src/domain/game/course'
import { GameEngine, type EngineConfig } from '../../src/domain/game/engine'

const comfort = { low: 18, high: 26 }
const spec: CourseSpec = {
  seed: 1, lanes: 3, cruise: 2.5, minutes: 6, difficulty: 'steady', steering: 'cadence', comfort, obstacles: true, weights: { glint: 2, current: 2, rhythm: 1 },
}
const config = (over: Partial<EngineConfig> = {}): EngineConfig => ({ ...spec, endless: false, scored: true, ...over })
const run = (e: GameEngine, seconds: number, input: { speed: number; strokeRate: number | null; rowing: boolean }) => {
  for (let i = 0; i < seconds * 20; i++) e.step(0.05, input)
}
const row = { speed: 2.5, strokeRate: 22, rowing: true }

describe('cadence lanes', () => {
  it('maps the comfort range to lanes, easy to brisk, with hysteresis', () => {
    expect(laneForCadence(15, 1, 3, comfort)).toBe(0)
    expect(laneForCadence(22, 0, 3, comfort)).toBe(1)
    expect(laneForCadence(40, 1, 3, comfort)).toBe(2)
    const edge = laneBand(1, 3, comfort).high
    expect(laneForCadence(edge + 0.4, 1, 3, comfort)).toBe(1)
    expect(laneForCadence(edge + 0.4, 2, 3, comfort)).toBe(2)
  })
  it('drops to three lanes when five bands would be too narrow', () => {
    expect(lanesForSteering(5, true, comfort)).toBe(3)
    expect(lanesForSteering(5, true, { low: 18, high: 28 })).toBe(5)
    expect(lanesForSteering(5, false, comfort)).toBe(5)
  })
  it('keeps the comfort range sane', () => {
    expect(normaliseComfort({ low: 30, high: 10 })).toEqual({ low: 30, high: 34 })
    expect(normaliseComfort({ low: 1, high: 99 })).toEqual({ low: 14, high: 34 })
  })
})

describe('course generation', () => {
  it('is safe and fair for every seed, difficulty and steering', () => {
    for (let seed = 0; seed < 60; seed++) for (const difficulty of ['gentle', 'steady', 'lively'] as Difficulty[]) for (const steering of ['cadence', 'manual', 'auto'] as Steering[]) for (const lanes of [3, 5]) {
      const s = { ...spec, seed, difficulty, steering, lanes }
      const length = s.minutes * 60 * s.cruise
      const c = layCourse(s, 0, length)
      expect(c.length).toBeGreaterThan(5)
      const lead = LEAD_SECONDS[difficulty] * s.cruise
      let last: { lane: number; end: number } | null = null
      for (const m of c) {
        expect(m.end).toBeLessThanOrEqual(length)
        if (m.cadence) {
          expect(m.cadence.low).toBeGreaterThanOrEqual(comfort.low - 1e-9)
          expect(m.cadence.high).toBeLessThanOrEqual(comfort.high + 1e-9)
        }
        if (m.kind === 'obstacle' || m.lane === null) continue
        if (last && m.lane !== last.lane) {
          expect(m.start - last.end).toBeGreaterThanOrEqual(lead - 1e-6)
          if (steering === 'cadence') expect(Math.abs(m.lane - last.lane)).toBe(1)
        }
        last = { lane: m.lane, end: m.end }
      }
      // An obstacle never sits where the course asks the player to be.
      for (const o of c.filter(m => m.kind === 'obstacle')) {
        expect(c.some(m => m.lane === o.lane && m.kind !== 'obstacle' && m.start <= o.start && m.end >= o.start)).toBe(false)
      }
    }
  })
  it('is repeatable', () => expect(layCourse(spec, 0, 900)).toEqual(layCourse(spec, 0, 900)))
})

describe('GameEngine', () => {
  it('does nothing until started, then accelerates smoothly', () => {
    const e = new GameEngine(config())
    run(e, 2, row)
    expect(e.distance).toBe(0)
    e.start()
    run(e, 0.5, row)
    expect(e.speed).toBeGreaterThan(0.3)
    expect(e.speed).toBeLessThan(1.5)
    run(e, 10, row)
    expect(e.speed).toBeCloseTo(2.5, 1)
  })
  it('glides to rest, waits, and loses nothing while the player rests', () => {
    const e = new GameEngine(config({ steering: 'auto' }))
    e.start(); run(e, 60, row)
    const before = { score: e.score, flow: e.flowSteps }
    run(e, 1, { speed: 0, strokeRate: 0, rowing: false })
    expect(e.speed).toBeGreaterThan(0.5)
    run(e, 300, { speed: 0, strokeRate: 0, rowing: false })
    expect(e.speed).toBe(0)
    expect(e.score).toBeGreaterThanOrEqual(before.score)
    expect(e.flowSteps).toBeGreaterThanOrEqual(before.flow)
    expect(e.restTime).toBeCloseTo(301, 0)
    expect(e.activeTime).toBeCloseTo(60, 0)
  })
  it('freezes while paused and resumes in place', () => {
    const e = new GameEngine(config())
    e.start(); run(e, 20, row); e.pause('player')
    const d = e.distance
    run(e, 20, row)
    expect(e.distance).toBe(d)
    e.resume(); run(e, 1, row)
    expect(e.distance).toBeGreaterThan(d)
    expect(e.pauseReason).toBeNull()
  })
  it('lets a hand steer in every mode, then gives the lane back', () => {
    const e = new GameEngine(config({ weights: { rhythm: 1 }, obstacles: false }))
    e.start(); run(e, 5, row)
    expect(e.lane).toBe(1)
    e.steer(1); run(e, 5, row)
    expect(e.lane).toBe(2)
    run(e, 10, row)
    expect(e.lane).toBe(1)
  })
  it('gives each role a help that never costs points', () => {
    const play = (perk?: 'reach' | 'steady' | 'smooth') => { const e = new GameEngine(config({ steering: 'manual', weights: { glint: 1 }, ...(perk ? { perk } : {}) })); e.start(); run(e, 400, row); return e }
    const plain = play(), reach = play('reach'), steady = play('steady'), smooth = play('smooth')
    expect(reach.tally.glints).toBeGreaterThan(plain.tally.glints)
    expect(steady.score).toBeGreaterThanOrEqual(plain.score)
    expect(smooth.score).toBeGreaterThanOrEqual(plain.score)
    expect([plain, reach, steady, smooth].every(e => e.phase === 'finished')).toBe(true)
  })
  it('holds the lane while the stroke rate is not known yet', () => {
    const e = new GameEngine(config({ weights: { glint: 1 } }))
    e.start(); run(e, 60, { ...row, strokeRate: 0 })
    expect(e.lane).toBe(1)
  })
  it('autopilot reaches the end with full accuracy', () => {
    const e = new GameEngine(config({ steering: 'auto' }))
    e.start(); run(e, 400, row)
    expect(e.phase).toBe('finished')
    expect(e.accuracy).toBeGreaterThan(0.95)
    expect(e.stars).toBe(3)
    expect(e.bestFlow).toBe(3)
    expect(e.tally.bumps).toBe(0)
  })
  it('stroke rate alone can play the whole course', () => {
    const e = new GameEngine(config())
    e.start()
    for (let i = 0; i < 400 * 20 && e.phase === 'rowing'; i++) {
      const { current, next } = e.upcoming()
      const band = [current, next].flatMap(m => (m ? [e.targetFor(m)] : [])).find(b => b)
      e.step(0.05, { speed: 2.5, rowing: true, strokeRate: band ? (band.low + band.high) / 2 : 22 })
    }
    expect(e.phase).toBe('finished')
    expect(e.accuracy).toBeGreaterThan(0.85)
  })
  it('scores a miss as a miss, but still finishes with one star', () => {
    const e = new GameEngine(config({ steering: 'manual', weights: { glint: 1 }, obstacles: false }))
    e.start()
    for (let i = 0; i < 400 * 20 && e.phase === 'rowing'; i++) {
      const n = e.upcoming().next
      if (n?.lane !== null && n) e.steer(n.lane === e.lane ? (e.lane === 0 ? 1 : -1) : 1)
      e.step(0.05, row)
    }
    expect(e.phase).toBe('finished')
    expect(e.stars).toBeGreaterThanOrEqual(1)
    expect(e.tally.missed).toBeGreaterThan(0)
  })
  it('stays fair without a stroke rate', () => {
    const e = new GameEngine(config({ weights: { current: 1, rhythm: 1 } }))
    e.start(); run(e, 400, { speed: 2.5, strokeRate: null, rowing: true })
    expect(e.phase).toBe('finished')
    expect(e.accuracy).toBeGreaterThan(0.95)
  })
  it('takes the same time for gentle and strong rowers', () => {
    const slow = new GameEngine(config({ cruise: 1.6 })), fast = new GameEngine(config({ cruise: 4 }))
    slow.start(); fast.start()
    run(slow, 180, { ...row, speed: 1.6 }); run(fast, 180, { ...row, speed: 4 })
    expect(slow.progress).toBeCloseTo(fast.progress, 2)
  })
  it('keeps laying water in endless modes without growing forever', () => {
    const e = new GameEngine(config({ endless: true, scored: false }))
    e.start(); run(e, 3000, row)
    expect(e.phase).toBe('rowing')
    expect(e.upcoming().next).not.toBeNull()
    expect(e.moments.length).toBeLessThan(150)
    expect(e.score).toBe(0)
    expect(new Set(e.moments.map(m => m.id)).size).toBe(e.moments.length)
  })
  it('starts from a checkpoint', () => {
    const e = new GameEngine(config({ startFraction: 0.5 }))
    expect(e.progress).toBeCloseTo(0.5)
    expect(e.offered).toBe(0)
  })
})
