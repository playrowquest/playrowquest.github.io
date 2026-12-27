import type { SimControls } from '../domain/telemetry/simulatedRower'
import type { Ambience, Weather } from '../content/worlds'
import type { Profile } from '../domain/progression/profile'
import type { Session } from '../domain/sessions/types'
import type { AudioSettings, Settings } from './settings'

export interface CharacteristicInfo { uuid: string; properties: string[] }
export interface ServiceInfo { uuid: string; characteristics: CharacteristicInfo[] }
export interface Packet { service: string; characteristic: string; data: DataView }

/** One physical (or simulated) device. Deliberately offers no way to write. */
export interface RowerLink {
  readonly source: 'measured' | 'simulated'
  /** Lets the player choose a device. null means they closed the chooser. */
  pick(options: { showAll: boolean }): Promise<string | null>
  open(onLost: () => void): Promise<void>
  discover(): Promise<ServiceInfo[]>
  subscribe(service: string, characteristics: readonly string[], onPacket: (p: Packet) => void): Promise<number>
  /** Also listens to another service, without disturbing the first subscription. Failing is harmless. */
  listenAlso(service: string, characteristics: readonly string[], onPacket: (p: Packet) => void): Promise<void>
  /** Drops the link but keeps the chosen device, so that open() can be tried again. */
  hangUp(): void
  close(): void
}

export type Support = { ok: true } | { ok: false; reason: 'unsupported' | 'ipad' | 'insecure' | 'embedded' | 'bluetooth-off' }

export interface Clock { now(): number; after(ms: number, run: () => void): () => void }

export interface DemoRower { controls: SimControls; set(change: Partial<SimControls>): void; tap(): void; setCruise(speed: number): void; drop(): void }

export interface Stored { settings: Settings | null; profiles: Profile[] }
export interface Repository {
  load(): Promise<Stored>
  saveSettings(s: Settings): Promise<void>
  saveProfile(p: Profile): Promise<void>
  deleteProfile(id: string): Promise<void>
  sessions(profileId: string): Promise<Session[]>
  saveSession(s: Session): Promise<void>
  deleteSession(id: string): Promise<void>
  draft(): Promise<Draft | null>
  saveDraft(d: Draft | null): Promise<void>
  wipe(): Promise<void>
}
/** A session in progress, kept so that a crash or closed tab loses at most a few seconds. */
export interface Draft { session: Session; checkpoint: number; covered: number }

export type Cue = 'glint' | 'checkpoint' | 'good' | 'bump' | 'missed' | 'finish' | 'press'
export interface Ambient {
  unlock(): void
  configure(a: AudioSettings): void
  place(sounds: Ambience[] | null, weather: Weather | null, lively?: boolean): void
  /** 0 to 1. Lets wind and water swell as the player finds their flow. */
  energy(level: number): void
  /** Lowers everything while the coach speaks. */
  duck(on: boolean): void
  splash(strength: number): void
  cue(c: Cue): void
}
export interface VoiceInfo { id: string; name: string }
export interface Voice {
  unlock(): void
  configure(a: AudioSettings): void
  voices(): VoiceInfo[]
  onVoices(f: () => void): () => void
  /** Resolves when the line has been spoken, or at once when there is no voice. */
  say(text: string): Promise<void>
  stop(): void
}
export interface Platform {
  keepAwake(on: boolean): void
  saveFile(name: string, type: string, text: string): boolean
  copy(text: string): Promise<boolean>
  newId(): string
  newSeed(): number
}
