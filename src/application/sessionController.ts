import { createStore, type StoreApi } from 'zustand/vanilla'
import type { Avatar } from '../content/avatar'
import type { Companion } from '../content/quests'
import { worldById } from '../content/worlds'
import type { Moment } from '../domain/game/course'
import { comfortAround, type Range } from '../domain/game/cadence'
import { GameEngine, type EngineEvent, type PauseReason, type Phase } from '../domain/game/engine'
import { awardXp } from '../domain/progression/xp'
import { ghostDistance, Recorder } from '../domain/sessions/recorder'
import type { Session } from '../domain/sessions/types'
import { boatSpeed, type TelemetryHub } from '../domain/telemetry/hub'
import type { Readings } from '../domain/telemetry/types'
import { Coach } from './coach'
import type { CoachStyle } from './settings'
import type { Plan } from './plan'
import type { Ambient, Clock, DemoRower, Draft, Platform, Repository, Voice } from './ports'

export interface Hud {
  phase: Phase
  pauseReason: PauseReason | null
  readings: Readings
  rowing: boolean
  /** Connected, but nothing has arrived for a while. */
  silent: boolean
  lane: number
  lanes: number
  score: number
  flow: number
  flowSteps: number
  accuracy: number | null
  progress: number
  activeTime: number
  remaining: number
  glints: number
  current: { moment: Moment; target: Range | null; left: number } | null
  next: { moment: Moment; target: Range | null; seconds: number } | null
  ghostGap: number | null
  /** What the coach is saying, for reading along. */
  caption: string | null
  /** What a companion just said, in Lantern Quest. */
  chat: { who: string; color: string; avatar: Avatar; text: string } | null
  questCount: number
  message: { id: number; text: string; tone: 'good' | 'info' } | null
}

export interface Finished { session: Session; checkpoint: number; covered: number }

const HUD_MS = 200
const DRAFT_SECONDS = 15
const EMPTY_SECONDS = 5

/** Runs one play session: telemetry in, engine forward, samples and cues out. */
export class SessionController {
  readonly hud: StoreApi<Hud>
  readonly engine: GameEngine
  readonly plan: Plan
  readonly recorder = new Recorder()
  ghostAt: number | null = null
  private last: number
  private hudAt = -Infinity
  private draftAt = 0
  private message: Hud['message'] = null
  private messageUntil = 0
  private checkpoint = 0
  private tip = 0
  private tipAt = 8
  private reminded = false
  private readonly coach: Coach
  private topFlow = 1
  private nearly = false
  private chat: Hud['chat'] = null
  private chatUntil = 0
  private chatTurn = 0
  private resting = false
  private rhythm: number[] = []
  private rhythmAt = -1
  learned = false
  private lastStrokes: number | null = null
  private closed = false
  private readonly startedAt: number
  private readonly id: string
  private readonly d: Dependencies

  constructor(plan: Plan, d: Dependencies) {
    this.plan = plan
    this.d = d
    this.engine = new GameEngine(plan.engine)
    this.id = d.platform.newId()
    this.startedAt = Date.now()
    this.last = d.clock.now()
    this.checkpoint = plan.engine.startFraction ?? 0
    const gentle = plan.mode.kind === 'recovery' || plan.mode.kind === 'explore'
    this.coach = new Coach(d.voice, d.coachStyle, gentle, plan.engine.seed)
    this.hud = createStore(() => this.snapshot(this.last))
    const world = worldById(plan.mode.worldId)
    d.audio.place(world.ambience, plan.weather, !gentle)
  }

  start() {
    if (this.engine.phase !== 'ready' || !this.d.connected()) return
    this.d.platform.keepAwake(true)
    this.d.demo()?.set({ rowing: true })
    this.engine.start()
    if (this.plan.quest) this.companion('start')
    else this.say(this.plan.goal, 'info')
    this.coach.cue('start', 0)
    this.refresh()
  }
  pause(reason: PauseReason = 'player') {
    this.engine.pause(reason)
    this.coach.hush()
    this.d.audio.energy(0)
    this.d.demo()?.set({ rowing: false })
    this.refresh()
  }
  resume() {
    if (this.engine.phase !== 'paused' || !this.d.connected()) return
    this.d.demo()?.set({ rowing: true })
    this.engine.resume()
    this.coach.cue('back', this.engine.activeTime, true)
    this.refresh()
  }
  steer(direction: -1 | 1) { this.engine.steer(direction); this.refresh() }

  /** Call once per frame. */
  tick(): void {
    if (this.closed) return
    const now = this.d.clock.now()
    let dt = Math.min(3, Math.max(0, (now - this.last) / 1000))
    this.last = now
    const { hub } = this.d
    const rowing = hub.isRowing(now)
    const readings = hub.read(now)
    if (this.engine.phase === 'rowing' && !this.d.connected()) this.pause('device')
    if (this.engine.phase === 'ready' && !this.d.demo() && rowing && this.d.connected() && this.strokeTaken(readings)) this.start()

    if (!this.learned && engineWaits(this.engine, readings)) this.learnRhythm(readings, rowing)
    // The first strokes move the boat at once, before there is enough to measure a speed.
    const measured = boatSpeed(readings, rowing)
    const input = { speed: measured || (rowing ? this.engine.config.cruise * 0.7 : 0), strokeRate: readings.strokeRate?.value ?? (hub.warmingUp ? 0 : null), rowing }
    while (dt > 0) { this.engine.step(Math.min(dt, 0.05), input); dt -= 0.05 }

    const { engine } = this
    if (engine.phase !== 'ready') this.recorder.update(readings, engine.activeTime, engine.distance, engine.phase === 'rowing' && rowing)
    if (this.plan.ghost) this.ghostAt = ghostDistance(this.plan.ghost.samples, engine.activeTime)
    if (engine.phase === 'rowing') {
      if (this.strokeTaken(readings)) this.d.audio.splash(Math.min(1, input.speed / 4))
      this.advise()
      if (!rowing && !this.resting && engine.activeTime > 10) this.companion('rest')
      this.resting = !rowing
      this.d.audio.energy(rowing ? Math.min(1, (engine.speed / engine.config.cruise) * (0.35 + (engine.flow - 1) * 0.3)) : 0)
      if (engine.flow > this.topFlow) { this.topFlow = engine.flow; this.coach.cue('flow', engine.activeTime) }
      if (!this.nearly && engine.progress > 0.9) { this.nearly = true; this.coach.cue('nearly', engine.activeTime) }
    }
    for (const e of engine.takeEvents()) this.react(e)
    if (engine.phase === 'rowing' || engine.phase === 'finished') this.coach.update(now, engine.activeTime, rowing && engine.phase === 'rowing' && engine.progress < 0.85 && !this.plan.tips)
    if (engine.activeTime - this.draftAt >= DRAFT_SECONDS) {
      this.draftAt = engine.activeTime
      void this.d.repository.saveDraft(this.result()).catch(() => undefined)
    }
    if (now - this.hudAt >= HUD_MS || engine.phase !== this.hud.getState().phase) this.refresh()
  }

  /** After about 15 seconds of real rowing, makes the player's own rate the middle lane. */
  private learnRhythm(r: Readings, rowing: boolean) {
    if (!rowing || this.d.demo() || !r.strokeRate || r.strokeRate.value < 10) return
    const second = Math.floor(this.engine.activeTime)
    if (second < 6 || second === this.rhythmAt) return
    this.rhythmAt = second
    this.rhythm.push(r.strokeRate.value)
    if (this.rhythm.length < 9) return
    const usual = [...this.rhythm].sort((a, b) => a - b)[4]!
    this.learned = true
    const { low, high } = this.engine.comfort
    if (Math.abs(usual - (low + high) / 2) > 1.5 || high - low < 10) this.engine.comfort = comfortAround(usual)
    this.say(`Your rhythm is ${Math.round(usual)}. Slower goes left, quicker goes right.`, 'info', 7)
  }

  private strokeTaken(r: Readings): boolean {
    const count = r.strokeCount?.value
    if (count === undefined) return this.engine.phase === 'ready' && (r.strokeRate?.value ?? 0) > 0
    const moved = this.lastStrokes !== null && count > this.lastStrokes
    this.lastStrokes = count
    return moved
  }

  private advise() {
    const { tips } = this.plan
    const t = this.engine.activeTime
    if (tips && this.tip < tips.length && t >= this.tipAt) { this.say(tips[this.tip++]!, 'info', 14); this.tipAt = t + 40 }
    const remind = this.d.reminderMinutes()
    if (remind > 0 && !this.reminded && t >= remind * 60) {
      this.reminded = true
      this.say(`You have rowed ${remind} minutes. This is a good place to stop if you like.`, 'info', 14)
    }
  }

  private react(e: EngineEvent) {
    const { audio } = this.d
    switch (e.type) {
      case 'glint': audio.cue('glint'); break
      case 'checkpoint':
        audio.cue('checkpoint')
        if (!this.plan.engine.endless) this.checkpoint = this.engine.progress
        this.say('Checkpoint', 'good')
        this.companion('checkpoint')
        this.coach.cue('checkpoint', this.engine.activeTime)
        break
      case 'moment':
        audio.cue('good')
        if (e.quality > 0.8) this.companion('good')
        if (e.kind === 'rhythm' && e.quality > 0.9) this.coach.cue('even', this.engine.activeTime)
        this.say(e.quality > 0.9 ? (e.kind === 'rhythm' ? 'Beautifully even' : 'Right in the current') : 'Nicely held', 'good')
        break
      case 'bump': audio.cue('bump'); this.say('Just a bump. Carry on.', 'info'); break
      case 'missed': audio.cue('missed'); break
      case 'finish': audio.cue('finish'); this.coach.cue('finish', this.engine.activeTime, true); break
    }
  }

  /** Companions take turns, and never talk over each other. */
  private companion(moment: keyof Companion['lines']) {
    const { party } = this.plan, now = this.d.clock.now()
    if (!party?.length || (now < this.chatUntil + 6000 && moment !== 'start')) return
    const c = party[this.chatTurn++ % party.length]!
    this.chat = { who: c.name, color: c.color, avatar: c.avatar, text: c.lines[moment] }
    this.chatUntil = now + 6500
  }

  private say(text: string, tone: 'good' | 'info', seconds = 4) {
    this.message = { id: (this.message?.id ?? 0) + 1, text, tone }
    this.messageUntil = this.d.clock.now() + seconds * 1000
  }

  private refresh() { this.hudAt = this.d.clock.now(); this.hud.setState(this.snapshot(this.hudAt), true) }

  private snapshot(now: number): Hud {
    const { engine: e } = this
    const { current, next } = e.upcoming()
    const pace = Math.max(e.speed, e.config.cruise * 0.5)
    const silence = this.d.hub.silence(now)
    if (this.message && now > this.messageUntil) this.message = null
    return {
      phase: e.phase, pauseReason: e.pauseReason, readings: this.d.hub.read(now), rowing: this.d.hub.isRowing(now),
      silent: silence === null || silence > 6000,
      lane: e.lane, lanes: e.config.lanes, score: e.score, flow: e.flow, flowSteps: e.flowSteps, accuracy: e.accuracy, progress: e.progress,
      activeTime: e.activeTime, remaining: e.length - e.distance, glints: e.tally.glints,
      current: current && { moment: current, target: e.targetFor(current), left: (current.end - e.distance) / (current.end - current.start || 1) },
      next: next && { moment: next, target: e.targetFor(next), seconds: (next.start - e.distance) / pace },
      ghostGap: this.ghostAt === null ? null : e.distance - this.ghostAt,
      chat: this.chat && now < this.chatUntil ? this.chat : null, questCount: this.plan.quest ? e.tally[this.plan.quest.goal.kind] : 0,
      message: this.message, caption: this.coach.caption,
    }
  }

  private result(): Finished {
    const e = this.engine
    const { config } = e
    return {
      checkpoint: this.checkpoint,
      covered: config.endless ? 0 : (e.distance - e.startDistance) / e.length,
      session: {
        id: this.id, profileId: this.d.profileId, startedAt: this.startedAt, mode: this.plan.mode, device: this.d.deviceName(),
        duration: e.activeTime, restTime: e.restTime, completed: e.phase === 'finished' || (config.endless && e.activeTime >= 60),
        totals: this.recorder.totals(), sources: { ...this.recorder.sources }, samples: [...this.recorder.samples],
        result: { score: config.scored ? e.score : null, accuracy: e.accuracy, stars: e.stars, bestFlow: e.bestFlow, tally: { ...e.tally }, xp: 0 },
        notes: '', effort: null, recovery: null,
      },
    }
  }

  /** Ends play and releases the device's screen lock and sounds. null when nothing was rowed. */
  finish(): Finished | null {
    if (this.closed) return null
    this.closed = true
    // The last words may finish on the results screen; anything else stops here.
    if (this.engine.phase !== 'finished') this.coach.hush()
    this.engine.end()
    this.d.demo()?.set({ rowing: false })
    this.d.audio.place(null, null)
    this.d.platform.keepAwake(false)
    const done = this.result()
    if (this.engine.activeTime < EMPTY_SECONDS) return null
    return done
  }
}

/** Rhythm only matters where stroke rate steers, and is learned once in a session. */
const engineWaits = (e: GameEngine, r: Readings) => e.phase === 'rowing' && e.config.steering === 'cadence' && !!r.strokeRate

export interface Dependencies {
  hub: TelemetryHub
  clock: Clock
  audio: Ambient
  voice: Voice
  coachStyle(): CoachStyle
  platform: Platform
  repository: Repository
  profileId: string
  connected(): boolean
  deviceName(): string
  demo(): DemoRower | null
  reminderMinutes(): number
}

/** Fills in the XP of a finished session from its place in the player's day and history. */
export function withXp(done: Draft, todaySeconds: number, firstCompletion: boolean) {
  const { session } = done
  const award = awardXp({ activeSeconds: session.duration, todaySeconds, accuracy: session.result.accuracy, covered: done.covered, tally: session.result.tally, firstCompletion })
  return { award, session: { ...session, result: { ...session.result, xp: award.total } } }
}
