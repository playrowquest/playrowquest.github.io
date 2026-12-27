import { createStore, type StoreApi } from 'zustand/vanilla'
import { DEFAULT_AVATAR } from '../content/avatar'
import { DEFAULT_BOAT, type Boat } from '../content/cosmetics'
import type { RoleId } from '../content/quests'
import { HEART_RATE_MEASUREMENT, HEART_RATE_SERVICE, parseHeartRate } from '../domain/bluetooth/heartRate'
import { quirkFor } from '../domain/bluetooth/quirks'
import { PROTOCOLS } from '../domain/bluetooth/names'
import type { RowerProtocol } from '../domain/bluetooth/protocol'
import { normaliseComfort } from '../domain/game/cadence'
import { applySession, companionsOf, createProfile, newQuest, restorePlace, type Profile, type Rewards } from '../domain/progression/profile'
import type { XpAward } from '../domain/progression/xp'
import { makeBackup, readBackup } from '../domain/sessions/backup'
import type { Session } from '../domain/sessions/types'
import { TelemetryHub } from '../domain/telemetry/hub'
import type { Frame } from '../domain/telemetry/types'
import { DeviceConnection } from './deviceConnection'
import { makePlan, type Choice } from './plan'
import type { Ambient, Clock, DemoRower, Draft, Platform, Repository, RowerLink, Support, Voice } from './ports'
import { SessionController, withXp } from './sessionController'
import { defaultSettings, upgradeSettings, type Settings } from './settings'

export interface Outcome { sessionId: string; award: XpAward; rewards: Rewards }
export interface AppState {
  loaded: boolean
  /** False when the browser refuses to store data; play still works. */
  persistent: boolean
  settings: Settings
  profiles: Profile[]
  sessions: Session[]
  draft: Draft | null
  outcome: Outcome | null
  controller: SessionController | null
  choice: Choice | null
  support: Support | null
}

export interface Ports {
  repository: Repository
  fallback: Repository
  clock: Clock
  audio: Ambient
  voice: Voice
  platform: Platform
  support(): Promise<Support>
  rowerLink(): RowerLink
  heartLink(): RowerLink
  demoLink(): RowerLink & DemoRower & { subscribeControls(f: () => void): () => void }
}

const heartProtocol: RowerProtocol = {
  id: 'heart-rate', name: 'Heart Rate', experimental: false, service: HEART_RATE_SERVICE,
  characteristics: [HEART_RATE_MEASUREMENT], parse: (_c, data) => parseHeartRate(data),
}

export class App {
  readonly store: StoreApi<AppState>
  readonly hub = new TelemetryHub()
  readonly rower: DeviceConnection
  readonly heart: DeviceConnection
  demo: ReturnType<Ports['demoLink']> | null = null
  private repository: Repository

  readonly ports: Ports
  constructor(ports: Ports) {
    this.ports = ports
    this.repository = ports.repository
    this.store = createStore(() => ({
      loaded: false, persistent: true, settings: defaultSettings(), profiles: [], sessions: [], draft: null, outcome: null, controller: null, choice: null, support: null,
    }))
    this.rower = new DeviceConnection(PROTOCOLS, ports.clock, (frame, source, at) => {
      // A dedicated heart rate monitor wins over the rower's own reading.
      const f: Frame = { ...frame }
      if (this.heart.phase === 'streaming') delete f.heartRate
      this.hub.traits = quirkFor(this.rower.store.getState().name)?.traits ?? { warmUpStrokes: 0 }
      this.hub.push(f, source, at)
    }, 'This device does not offer rowing data that RowQuest understands. The Device Lab shows what it does offer.')
    this.heart = new DeviceConnection([heartProtocol], ports.clock, (frame, source, at) => this.hub.push(frame, source, at), 'This device does not broadcast heart rate.')
  }

  private get state() { return this.store.getState() }
  get profile(): Profile | null { const s = this.state; return s.profiles.find(p => p.id === s.settings.activeProfileId) ?? s.profiles[0] ?? null }

  async init(): Promise<void> {
    let stored
    try { stored = await this.repository.load() } catch {
      this.repository = this.ports.fallback
      stored = await this.repository.load()
      this.store.setState({ persistent: false })
    }
    const settings = upgradeSettings(stored.settings)
    this.store.setState({ settings, profiles: stored.profiles.map(p => ({ ...p, boat: { ...DEFAULT_BOAT, ...p.boat }, quest: { ...newQuest(), ...p.quest }, avatar: { ...DEFAULT_AVATAR, ...p.avatar } })) })
    this.sound(settings)
    if (this.profile) this.store.setState({ sessions: await this.repository.sessions(this.profile.id) })
    const draft = await this.repository.draft()
    this.store.setState({ draft: draft && this.state.profiles.some(p => p.id === draft.session.profileId) && draft.session.duration >= 30 ? draft : null, loaded: true, support: await this.ports.support() })
  }

  /** Storage problems must never interrupt rowing. */
  private keep(work: Promise<unknown>) { work.catch(() => this.store.setState({ persistent: false })) }

  private sound(s: Settings) { this.ports.audio.configure(s.audio); this.ports.voice.configure(s.audio) }

  // Settings and profiles
  change(patch: (s: Settings) => Settings) {
    const settings = patch(this.state.settings)
    this.store.setState({ settings })
    this.sound(settings)
    this.keep(this.repository.saveSettings(settings))
  }
  async addProfile(name: string, color: string) {
    const p = createProfile(this.ports.platform.newId(), name.trim().slice(0, 24) || 'Rower', color, Date.now())
    this.store.setState(s => ({ profiles: [...s.profiles, p] }))
    this.keep(this.repository.saveProfile(p))
    await this.useProfile(p.id)
  }
  async useProfile(id: string) {
    this.change(s => ({ ...s, activeProfileId: id }))
    this.store.setState({ sessions: await this.repository.sessions(id).catch(() => []), outcome: null })
  }
  editProfile(patch: Partial<Pick<Profile, 'name' | 'color' | 'comfort' | 'comfortPace' | 'showRecords' | 'avatar'>> & { boat?: Partial<Boat> }) {
    const p = this.profile
    if (!p) return
    this.putProfile({ ...p, ...patch, comfort: normaliseComfort(patch.comfort ?? p.comfort), boat: { ...p.boat, ...patch.boat } })
  }
  // Lantern Quest
  chooseRole(role: RoleId) { const p = this.profile; if (p) this.putProfile({ ...p, quest: { ...p.quest, role } }) }
  /** Up to two companions come along. Choosing a third sends the first one home. */
  toggleCompanion(id: string) {
    const p = this.profile
    if (!p || !companionsOf(p.quest).some(c => c.id === id)) return
    const party = p.quest.party.includes(id) ? p.quest.party.filter(x => x !== id) : [...p.quest.party, id].slice(-2)
    this.putProfile({ ...p, quest: { ...p.quest, party } })
  }
  rebuild(placeId: string): boolean {
    const p = this.profile, quest = p && restorePlace(p.quest, placeId)
    if (!p || !quest) return false
    this.putProfile({ ...p, quest })
    return true
  }
  private putProfile(next: Profile) {
    this.store.setState(s => ({ profiles: s.profiles.map(p => (p.id === next.id ? next : p)) }))
    this.keep(this.repository.saveProfile(next))
  }
  async removeProfile(id: string) {
    await this.repository.deleteProfile(id)
    const profiles = this.state.profiles.filter(p => p.id !== id)
    this.store.setState({ profiles })
    if (this.state.settings.activeProfileId === id || !this.profile) {
      if (profiles[0]) await this.useProfile(profiles[0].id)
      else { this.change(s => ({ ...s, activeProfileId: null })); this.store.setState({ sessions: [] }) }
    }
  }
  async wipe() {
    this.rower.disconnect()
    this.heart.disconnect()
    await this.repository.wipe()
    this.store.setState({ settings: defaultSettings(), profiles: [], sessions: [], draft: null, outcome: null, controller: null })
    this.sound(this.state.settings)
  }

  /** Every player and session on this device, as text. */
  async backup(): Promise<string> {
    const { profiles } = this.state
    const sessions = (await Promise.all(profiles.map(p => this.repository.sessions(p.id)))).flat()
    return makeBackup({ profiles, sessions }, Date.now())
  }
  /** Adds a backup to what is here. A player who exists in both keeps whichever has more XP. Returns new sessions, or null for a bad file. */
  async restore(text: string): Promise<number | null> {
    const b = readBackup(text, Date.now())
    if (!b) return null
    const here = this.state.profiles
    const have = new Set((await Promise.all(here.map(p => this.repository.sessions(p.id)))).flat().map(s => s.id))
    const profiles = b.profiles.filter(p => (here.find(h => h.id === p.id)?.xp ?? -1) < p.xp), sessions = b.sessions.filter(s => !have.has(s.id))
    for (const p of profiles) await this.repository.saveProfile(p)
    for (const s of sessions) await this.repository.saveSession(s)
    this.store.setState({ profiles: [...here.filter(h => !profiles.some(p => p.id === h.id)), ...profiles] })
    await this.useProfile([...b.profiles].sort((x, y) => y.xp - x.xp)[0]!.id)
    return sessions.length
  }

  // Devices
  async connectRower() {
    this.dropRower()
    await this.rower.connect(this.ports.rowerLink(), this.state.settings.device.showAll)
    const { name, connection } = this.rower.store.getState()
    if (connection.phase === 'streaming') this.change(s => ({ ...s, device: { ...s.device, lastRower: name } }))
  }
  async connectDemo() {
    this.dropRower()
    const demo = this.ports.demoLink()
    if (this.profile) {
      demo.setCruise(500 / this.profile.comfortPace)
      demo.set({ rate: Math.round((this.profile.comfort.low + this.profile.comfort.high) / 2) })
    }
    this.demo = demo
    await this.rower.connect(demo)
  }
  dropRower() { this.rower.disconnect(); this.demo = null; this.hub.reset() }
  connectHeart() { this.heart.disconnect(); return this.heart.connect(this.ports.heartLink(), this.state.settings.device.showAll) }

  // Play
  /** The best score on this course so far, for players who like to see one. */
  bestScore(mode: Session['mode'], except?: string): number | null {
    if (!this.profile?.showRecords) return null
    const same = this.state.sessions.filter(s => s.id !== except && s.result.score !== null && s.mode.kind === mode.kind && s.mode.worldId === mode.worldId && s.mode.missionId === mode.missionId && s.mode.skillId === mode.skillId && s.mode.questId === mode.questId && Math.round(s.mode.minutes) === Math.round(mode.minutes))
    return same.length ? Math.max(...same.map(s => s.result.score!)) : null
  }
  prepare(choice: Choice): SessionController {
    const profile = this.profile
    if (!profile) throw new Error('No profile')
    this.state.controller?.finish()
    this.ports.audio.unlock()
    const controller = new SessionController(makePlan(choice, profile, this.state.settings, this.ports.platform.newSeed()), {
      hub: this.hub, clock: this.ports.clock, audio: this.ports.audio, voice: this.ports.voice, coachStyle: () => (this.state.settings.audio.silent ? 'off' : this.state.settings.audio.coach), platform: this.ports.platform, repository: this.repository, profileId: profile.id,
      connected: () => this.rower.phase === 'streaming',
      deviceName: () => this.rower.store.getState().name ?? 'Unknown',
      demo: () => this.demo,
      reminderMinutes: () => this.state.settings.play.reminderMinutes,
    })
    this.store.setState({ controller, choice, outcome: null })
    return controller
  }

  /** Saves whatever was rowed. Returns the session id, or null when there was nothing to save. */
  async finishPlay(): Promise<string | null> {
    const { controller } = this.state
    if (!controller) return null
    const done = controller.finish()
    this.store.setState({ controller: null })
    this.keep(this.repository.saveDraft(null))
    return done ? this.record(done) : null
  }

  async recoverDraft(save: boolean): Promise<string | null> {
    const { draft } = this.state
    this.store.setState({ draft: null })
    this.keep(this.repository.saveDraft(null))
    if (!draft || !save) return null
    if (this.profile?.id !== draft.session.profileId) await this.useProfile(draft.session.profileId)
    return this.record(draft)
  }

  private async record(done: Draft): Promise<string> {
    const profile = this.profile!
    const history = this.state.sessions
    const day = new Date(done.session.startedAt).toDateString()
    const today = history.filter(s => new Date(s.startedAt).toDateString() === day).reduce((a, s) => a + s.duration, 0)
    const { missionId: mission, questId: quest } = done.session.mode
    const first = done.session.completed && ((!!mission && !(profile.missions[mission]?.completions ?? 0)) || (!!quest && !(profile.quest.done[quest] ?? 0)))
    const { award, session } = withXp(done, today, first)
    const { profile: next, rewards } = applySession(profile, session, history, done.checkpoint)
    this.store.setState({ sessions: [session, ...history], outcome: { sessionId: session.id, award, rewards } })
    this.putProfile(next)
    try { await this.repository.saveSession(session) } catch { this.store.setState({ persistent: false }) }
    return session.id
  }

  editSession(id: string, patch: Partial<Pick<Session, 'notes' | 'effort' | 'recovery'>>) {
    const s = this.state.sessions.find(x => x.id === id)
    if (!s) return
    const next = { ...s, ...patch }
    this.store.setState(st => ({ sessions: st.sessions.map(x => (x.id === id ? next : x)) }))
    this.keep(this.repository.saveSession(next))
  }
  async removeSession(id: string) {
    await this.repository.deleteSession(id)
    this.store.setState(s => ({ sessions: s.sessions.filter(x => x.id !== id) }))
  }
}
