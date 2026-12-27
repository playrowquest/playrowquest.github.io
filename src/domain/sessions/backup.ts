import { BEARDS, CLOTHS, DEFAULT_AVATAR, GLASSES, HAIRS, HEADS, OUTFITS, SKINS } from '../../content/avatar'
import { COSMETICS, DEFAULT_BOAT, type Boat, type Slot } from '../../content/cosmetics'
import { MISSIONS } from '../../content/missions'
import { SKILLS } from '../../content/skills'
import { COMPANIONS, PLACES, questById, QUESTS, ROLES } from '../../content/quests'
import { ALL_WORLDS } from '../../content/worlds'
import { normaliseComfort } from '../game/cadence'
import { ACHIEVEMENTS } from '../progression/achievements'
import { createProfile, type Profile } from '../progression/profile'
import { METRICS, type Metric, type Source } from '../telemetry/types'
import type { ModeKind, Sample, Session, Total, TotalKey } from './types'

export interface Backup { profiles: Profile[]; sessions: Session[] }
export const MAX_BACKUP_CHARACTERS = 60_000_000
const MODES: ModeKind[] = ['lane', 'campaign', 'explore', 'ghost', 'skill', 'recovery', 'quest']
const SOURCES: Source[] = ['measured', 'estimated', 'simulated']
const TOTALS: TotalKey[] = ['distance', 'strokes', 'strokeRate', 'pace', 'power', 'heartRate', 'resistance']

export const makeBackup = (b: Backup, at: number): string => JSON.stringify({ app: 'RowQuest', kind: 'backup', version: 1, at, ...b })

/**
 * Reads a backup that may come from anywhere. Nothing is copied over as it is: every value is rebuilt from a known
 * field, checked and limited, so a doctored file can at worst describe a player who never rowed.
 */
export function readBackup(text: string, now: number): Backup | null {
  if (text.length > MAX_BACKUP_CHARACTERS) return null
  let raw: Json
  try { raw = obj(JSON.parse(text)) } catch { return null }
  if (raw.app !== 'RowQuest' || raw.kind !== 'backup' || raw.version !== 1) return null
  const profiles = list(raw.profiles, 50).flatMap(p => profile(obj(p), now) ?? [])
  const known = new Set(profiles.map(p => p.id))
  const sessions = list(raw.sessions, 20000).flatMap(s => session(obj(s), now) ?? []).filter(s => known.has(s.profileId))
  return profiles.length ? { profiles, sessions } : null
}

type Json = Record<string, unknown>
const obj = (v: unknown): Json => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Json) : {})
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : [])
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const num = (v: unknown, lo: number, hi: number, otherwise: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : otherwise)
const maybe = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null)
const id = (v: unknown) => (typeof v === 'string' && /^[\w-]{1,64}$/.test(v) ? v : null)
const one = <T extends string>(v: unknown, options: readonly T[]): T | null => (options.includes(v as T) ? (v as T) : null)

function profile(p: Json, now: number): Profile | null {
  const key = id(p.id)
  if (!key) return null
  const color = typeof p.color === 'string' && /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#ffd166'
  const out = createProfile(key, text(p.name, 24).trim() || 'Rower', color, num(p.createdAt, 0, now, now))
  const comfort = obj(p.comfort), missions = obj(p.missions), badges = obj(p.badges), boat = obj(p.boat)
  out.comfort = normaliseComfort({ low: num(comfort.low, 14, 34, 18), high: num(comfort.high, 14, 34, 26) })
  out.comfortPace = num(p.comfortPace, 110, 330, 180)
  out.showRecords = p.showRecords !== false
  out.xp = Math.floor(num(p.xp, 0, 1e7, 0))
  for (const m of MISSIONS) if (Object.hasOwn(missions, m.id)) {
    const v = obj(missions[m.id])
    out.missions[m.id] = { stars: Math.floor(num(v.stars, 0, 3, 0)), completions: Math.floor(num(v.completions, 0, 1e5, 0)), checkpoint: num(v.checkpoint, 0, 0.95, 0) }
  }
  for (const a of ACHIEVEMENTS) if (Object.hasOwn(badges, a.id)) out.badges[a.id] = num(badges[a.id], 0, now, now)
  out.visited = ALL_WORLDS.map(w => w.id).filter(w => list(p.visited, 100).includes(w))
  for (const slot of Object.keys(DEFAULT_BOAT) as Slot[]) {
    const c = COSMETICS.find(x => x.slot === slot && x.id === boat[slot])
    if (c) (out.boat as Boat)[slot] = c.id
  }
  const look = obj(p.avatar), d = DEFAULT_AVATAR, ids = <T extends string>(list: readonly { id: T }[]) => list.map(x => x.id), colors = (list: { color: string }[]) => list.map(x => x.color)
  out.avatar = {
    skin: one(look.skin, colors(SKINS)) ?? d.skin, head: one(look.head, ids(HEADS)) ?? d.head, headColor: one(look.headColor, colors(CLOTHS)) ?? d.headColor, hairColor: one(look.hairColor, colors(HAIRS)) ?? d.hairColor,
    beard: one(look.beard, ids(BEARDS)) ?? d.beard, glasses: one(look.glasses, ids(GLASSES)) ?? d.glasses, outfit: one(look.outfit, ids(OUTFITS)) ?? d.outfit, cloth: one(look.cloth, colors(CLOTHS)) ?? d.cloth, trim: one(look.trim, colors(CLOTHS)) ?? d.trim,
  }
  const q = obj(p.quest), done = obj(q.done), among = (v: unknown, ids: string[]) => list(v, 100).filter((x, i, a): x is string => ids.includes(x as string) && a.indexOf(x) === i)
  if (p.quest !== undefined) out.quest = {
    role: one(q.role, ROLES.map(r => r.id)), lights: Math.floor(num(q.lights, 0, 1e6, 0)), places: among(q.places, PLACES.map(x => x.id)), goals: among(q.goals, QUESTS.map(x => x.id)), party: among(q.party, COMPANIONS.map(c => c.id)).slice(0, 2),
    done: Object.fromEntries(QUESTS.filter(x => Object.hasOwn(done, x.id)).map(x => [x.id, Math.floor(num(done[x.id], 0, 1e5, 0))])),
  }
  return out
}

function session(s: Json, now: number): Session | null {
  const key = id(s.id), profileId = id(s.profileId), mode = obj(s.mode), kind = one(mode.kind, MODES), worldId = one(mode.worldId, ALL_WORLDS.map(w => w.id))
  if (!key || !profileId || !kind || !worldId) return null
  const totals = obj(s.totals), sources = obj(s.sources), result = obj(s.result), tally = obj(result.tally)
  const count = (v: unknown) => Math.floor(num(v, 0, 1e6, 0))
  const total = (v: unknown): Total | null => { const t = obj(v), value = maybe(t.value, -1e4, 1e8), source = one(t.source, SOURCES); return value !== null && source ? { value, source } : null }
  const missionId = one(mode.missionId, MISSIONS.map(m => m.id)), skillId = one(mode.skillId, SKILLS.map(k => k.id)), questId = typeof mode.questId === 'string' ? questById(mode.questId)?.id : undefined
  let last = -1
  const samples = list(s.samples, 43200).flatMap((v): Sample[] => {
    const x = obj(v), t = num(x.t, 0, 43200, -1)
    if (t <= last) return []
    last = t
    return [{ t, course: num(x.course, 0, 1e6, 0), strokeRate: maybe(x.strokeRate, 0, 130), pace: maybe(x.pace, 1, 65535), power: maybe(x.power, -32768, 32767), heartRate: maybe(x.heartRate, 0, 300), distance: maybe(x.distance, 0, 1e8) }]
  })
  return {
    id: key, profileId, startedAt: num(s.startedAt, 0, now, now), device: text(s.device, 80), duration: num(s.duration, 0, 86400, 0), restTime: num(s.restTime, 0, 86400, 0), completed: s.completed === true,
    mode: { kind, worldId, label: text(mode.label, 80) || 'Row', seed: count(mode.seed), lanes: mode.lanes === 5 ? 5 : 3, minutes: num(mode.minutes, 0, 1440, 5), ...(missionId ? { missionId } : {}), ...(skillId ? { skillId } : {}), ...(questId ? { questId } : {}) },
    totals: Object.fromEntries(TOTALS.map(k => [k, total(totals[k])])) as Session['totals'],
    sources: Object.fromEntries(METRICS.flatMap((m: Metric) => { const v = one(sources[m], SOURCES); return v ? [[m, v]] : [] })),
    samples,
    result: {
      score: maybe(result.score, 0, 1e9), accuracy: maybe(result.accuracy, 0, 1), stars: Math.floor(num(result.stars, 0, 3, 0)), bestFlow: num(result.bestFlow, 1, 3, 1), xp: count(result.xp),
      tally: { glints: count(tally.glints), checkpoints: count(tally.checkpoints), currents: count(tally.currents), rhythms: count(tally.rhythms), bumps: count(tally.bumps), missed: count(tally.missed) },
    },
    notes: text(s.notes, 1000), effort: maybe(s.effort, 0, 10), recovery: s.recovery === null ? null : text(s.recovery, 20) || null,
  }
}
