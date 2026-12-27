import { inBand, laneBand, laneForCadence, standardDeviation, type Range } from './cadence'
import { layCourse, type CourseSpec, type Moment } from './course'
import { clamp } from './random'

export type Phase = 'ready' | 'rowing' | 'paused' | 'finished' | 'ended'
export type PauseReason = 'player' | 'device' | 'hidden'

/** Small helps that come with a role in Lantern Quest. None of them asks for more effort. */
export type Perk = 'reach' | 'steady' | 'smooth'

export interface EngineConfig extends CourseSpec {
  perk?: Perk
  endless: boolean
  scored: boolean
  /** 0 to 1. Campaign missions resume from their last checkpoint. */
  startFraction?: number
}

export interface EngineInput {
  /** Boat speed asked for by the rower, m/s. */
  speed: number
  /** null when the machine gives no stroke rate; 0 when it is not known at this moment, which holds the lane. */
  strokeRate: number | null
  rowing: boolean
}

export type EngineEvent =
  | { type: 'glint' | 'bump' | 'finish' }
  | { type: 'checkpoint'; index: number }
  | { type: 'moment'; kind: 'current' | 'rhythm'; quality: number }
  | { type: 'missed'; kind: Moment['kind'] }

export interface Tally { glints: number; checkpoints: number; currents: number; rhythms: number; bumps: number; missed: number }

const POINTS = { glint: 100, current: 300, rhythm: 300, checkpoint: 150 }
const GOOD = 0.6
const FLOW_STEPS_PER_LEVEL = 4
const BLOCK_SECONDS = 240
const HAND_SECONDS = 12

/** The whole game, without a screen. Step it with time and rowing; read its fields to draw it. */
export class GameEngine {
  phase: Phase = 'ready'
  pauseReason: PauseReason | null = null
  distance: number
  speed = 0
  lane: number
  /** Smooth position between lanes, for drawing. */
  lanePosition: number
  score = 0
  earned = 0
  offered = 0
  flowSteps = 0
  bestFlow = 1
  activeTime = 0
  restTime = 0
  tally: Tally = { glints: 0, checkpoints: 0, currents: 0, rhythms: 0, bumps: 0, missed: 0 }
  readonly length: number
  readonly startDistance: number
  readonly config: EngineConfig
  /** Starts as the player's setting and may be re-centred on the rhythm they actually row. */
  comfort: Range
  /** A lane picked by hand while something else steers holds until this active time. */
  private handUntil = 0
  moments: Moment[]
  /** Moments already collected or passed, by id. */
  readonly resolved = new Map<number, 'done' | 'missed'>()

  private events: EngineEvent[] = []
  private next = 0
  private running = new Map<number, { good: number; total: number; samples: number[] }>()
  private laidTo: number

  constructor(config: EngineConfig) {
    this.config = config
    this.comfort = config.comfort
    this.length = config.endless ? Infinity : config.minutes * 60 * config.cruise
    this.laidTo = config.endless ? BLOCK_SECONDS * config.cruise : this.length
    this.moments = layCourse(config, 0, this.laidTo)
    this.startDistance = config.endless ? 0 : clamp(config.startFraction ?? 0, 0, 0.95) * this.length
    this.distance = this.startDistance
    while (this.moments[this.next] && this.moments[this.next]!.start <= this.distance) this.next++
    this.lane = Math.floor(config.lanes / 2)
    this.lanePosition = this.lane
  }

  get flow() { return Math.min(3, 1 + Math.floor(this.flowSteps / FLOW_STEPS_PER_LEVEL)) }
  get progress() { return this.config.endless ? 0 : clamp(this.distance / this.length, 0, 1) }
  get accuracy() { return this.offered === 0 ? null : clamp(this.earned / this.offered, 0, 1) }
  get stars() { const a = this.accuracy; return this.phase !== 'finished' ? 0 : a === null || a < 0.6 ? 1 : a < 0.85 ? 2 : 3 }

  start() { if (this.phase === 'ready') this.phase = 'rowing' }
  pause(reason: PauseReason) {
    if (this.phase === 'rowing') { this.phase = 'paused'; this.pauseReason = reason }
    else if (this.phase === 'paused' && reason === 'device') this.pauseReason = reason
  }
  resume() { if (this.phase === 'paused') { this.phase = 'rowing'; this.pauseReason = null } }
  /** Stop early. Everything earned so far is kept. */
  end() { if (this.phase !== 'finished') this.phase = 'ended' }

  steer(direction: -1 | 1) {
    if (this.phase !== 'rowing') return
    this.lane = clamp(this.lane + direction, 0, this.config.lanes - 1)
    this.handUntil = this.activeTime + HAND_SECONDS
  }

  takeEvents(): EngineEvent[] { const e = this.events; this.events = []; return e }

  step(dt: number, input: EngineInput): void {
    if (this.phase !== 'rowing' || dt <= 0) return
    if (input.rowing) this.activeTime += dt
    else this.restTime += dt

    const target = Math.max(0, input.speed)
    this.speed += (target - this.speed) * (1 - Math.exp(-dt / (target > this.speed ? 0.7 : 1.8)))
    if (this.speed < 0.02 && target === 0) this.speed = 0

    this.chooseLane(input)
    this.lanePosition += (this.lane - this.lanePosition) * (1 - Math.exp(-dt / 0.45))

    const before = this.distance
    this.distance = Math.min(this.length, before + this.speed * dt)
    this.extend()
    this.resolve(before, input)
    if (this.distance >= this.length) {
      this.phase = 'finished'
      this.events.push({ type: 'finish' })
    }
  }

  private chooseLane(input: EngineInput) {
    const { steering, lanes } = this.config, { comfort } = this
    if (steering === 'manual' || this.activeTime < this.handUntil) return
    if (steering === 'cadence' && input.rowing && input.strokeRate !== null && input.strokeRate > 0) {
      this.lane = laneForCadence(input.strokeRate, this.lane, lanes, comfort)
    } else if (steering === 'auto' || (steering === 'cadence' && input.strokeRate === null)) {
      const goal = this.moments.find(m => m.end >= this.distance && m.lane !== null && m.kind !== 'obstacle' && !this.resolved.has(m.id))
      if (goal && goal.start - this.distance < 8 * this.config.cruise) this.lane = goal.lane!
    }
  }

  private extend() {
    if (!this.config.endless || this.distance < this.laidTo - 120 * this.config.cruise) return
    const to = this.laidTo + BLOCK_SECONDS * this.config.cruise
    const lastId = this.moments.reduce((a, m) => Math.max(a, m.id), -1)
    const keep = this.moments.findIndex(m => m.end > this.distance - 60)
    const dropped = keep < 0 ? this.moments.length : keep
    for (const m of this.moments.slice(0, dropped)) this.resolved.delete(m.id)
    this.moments = [...this.moments.slice(dropped), ...layCourse(this.config, this.laidTo, to, lastId + 1)]
    this.next = Math.max(0, this.next - dropped)
    this.laidTo = to
  }

  private inLane(lane: number | null, reach = 0.5) { return lane === null || Math.abs(this.lanePosition - lane) < reach }

  private resolve(before: number, input: EngineInput) {
    while (this.moments[this.next] && this.moments[this.next]!.start <= this.distance) {
      const m = this.moments[this.next++]!
      if (m.kind === 'current' || m.kind === 'rhythm') this.running.set(m.id, { good: 0, total: 0, samples: [] })
      else this.pass(m)
    }
    for (const [id, run] of this.running) {
      const m = this.moments.find(x => x.id === id)
      if (!m) { this.running.delete(id); continue }
      const travelled = Math.max(0, Math.min(this.distance, m.end) - Math.max(before, m.start))
      if (travelled > 0) {
        run.total += travelled
        if (m.kind === 'current') run.good += travelled * this.currentQuality(m, input.strokeRate)
        else if (input.rowing) {
          const value = m.measure === 'pace' ? input.speed * 10 : input.strokeRate
          if (value !== null && value > 0) run.samples.push(value)
        }
      }
      if (this.distance >= m.end) { this.running.delete(id); this.complete(m, run) }
    }
  }

  private currentQuality(m: Moment, rate: number | null): number {
    const lane = this.inLane(m.lane) ? 1 : 0
    if (rate === null || !m.cadence || this.config.steering !== 'manual') return lane
    return lane * 0.6 + (inBand(rate, m.cadence) ? 0.4 : 0)
  }

  private pass(m: Moment) {
    if (m.kind === 'checkpoint') {
      this.tally.checkpoints++
      this.award(POINTS.checkpoint, 1)
      this.resolved.set(m.id, 'done')
      this.events.push({ type: 'checkpoint', index: this.tally.checkpoints })
    } else if (m.kind === 'glint') {
      const hit = this.inLane(m.lane, this.config.perk === 'reach' ? 1.05 : 0.5)
      this.award(POINTS.glint, hit ? 1 : 0)
      if (hit) { this.tally.glints++; this.events.push({ type: 'glint' }) }
      this.settle(m, hit)
    } else if (this.inLane(m.lane)) {
      this.tally.bumps++
      if (this.config.perk !== 'smooth') { this.flowSteps = Math.max(0, this.flowSteps - FLOW_STEPS_PER_LEVEL); this.speed *= 0.6 }
      this.resolved.set(m.id, 'missed')
      this.events.push({ type: 'bump' })
    } else this.resolved.set(m.id, 'done')
  }

  private complete(m: Moment, run: { good: number; total: number; samples: number[] }) {
    let quality: number
    if (m.kind === 'current') quality = run.total > 0 ? run.good / run.total : 0
    else {
      // Without stroke data there is nothing fair to judge, so the gate is not counted at all.
      if (run.samples.length < 5) { this.resolved.set(m.id, 'done'); return }
      quality = clamp(1 - (standardDeviation(run.samples) - 0.6) / 2.4, 0, 1)
    }
    this.award(POINTS[m.kind as 'current' | 'rhythm'], quality)
    const good = quality >= GOOD
    if (good) {
      if (m.kind === 'current') this.tally.currents++
      else this.tally.rhythms++
      this.events.push({ type: 'moment', kind: m.kind as 'current' | 'rhythm', quality })
    }
    this.settle(m, good)
  }

  private award(points: number, quality: number) {
    if (!this.config.scored) return
    this.offered += points
    this.earned += points * quality
    this.score += Math.round(points * quality * this.flow)
  }

  private settle(m: Moment, good: boolean) {
    this.resolved.set(m.id, good ? 'done' : 'missed')
    if (good) this.flowSteps = Math.min(FLOW_STEPS_PER_LEVEL * 2, this.flowSteps + 1)
    else {
      this.tally.missed++
      if (this.config.perk !== 'steady') this.flowSteps = Math.max(0, this.flowSteps - FLOW_STEPS_PER_LEVEL)
      this.events.push({ type: 'missed', kind: m.kind })
    }
    this.bestFlow = Math.max(this.bestFlow, this.flow)
  }

  /** The moment being played now, or the next one ahead. Obstacles are reported apart. */
  upcoming(): { current: Moment | null; next: Moment | null } {
    const open = this.moments.filter(m => m.end >= this.distance && !this.resolved.has(m.id) && m.kind !== 'obstacle')
    const current = open.find(m => m.start <= this.distance && m.end > this.distance) ?? null
    return { current, next: open.find(m => m.start > this.distance) ?? null }
  }

  /** Stroke rate that suits the lane of a moment, when stroke rate is what steers. */
  targetFor(m: Moment) {
    if (this.config.steering === 'cadence') return m.lane === null ? null : laneBand(m.lane, this.config.lanes, this.comfort)
    return m.cadence ?? null
  }
}
