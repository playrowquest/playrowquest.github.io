import { DEFAULT_AVATAR, type Avatar } from '../../content/avatar'
import { COSMETICS, DEFAULT_BOAT, type Boat, type Cosmetic } from '../../content/cosmetics'
import { MISSIONS, missionsOf } from '../../content/missions'
import { COMPANIONS, PLACES, QUEST_BONUS, questById, QUESTS, type RoleId } from '../../content/quests'
import { WORLDS } from '../../content/worlds'
import type { Range } from '../game/cadence'
import type { Session } from '../sessions/types'
import { ACHIEVEMENTS } from './achievements'
import { levelFor } from './xp'

export interface MissionProgress { stars: number; completions: number; checkpoint: number }
export interface Profile {
  id: string
  name: string
  color: string
  createdAt: number
  comfort: Range
  /** Comfortable pace in s / 500 m. Course length follows it. */
  comfortPace: number
  showRecords: boolean
  xp: number
  missions: Record<string, MissionProgress>
  badges: Record<string, number>
  visited: string[]
  boat: Boat
  quest: QuestProgress
  avatar: Avatar
}

/** The player's story in Lantern Quest. Lights are only ever spent on the town. */
export interface QuestProgress { role: RoleId | null; lights: number; places: string[]; done: Record<string, number>; goals: string[]; party: string[] }
export const newQuest = (): QuestProgress => ({ role: null, lights: 0, places: [], done: {}, goals: [], party: ['idris'] })

export const createProfile = (id: string, name: string, color: string, now: number): Profile => ({
  id, name, color, createdAt: now, comfort: { low: 18, high: 26 }, comfortPace: 180, showRecords: true,
  xp: 0, missions: {}, badges: {}, visited: [], boat: { ...DEFAULT_BOAT }, quest: newQuest(), avatar: { ...DEFAULT_AVATAR },
})

export const MISSIONS_TO_OPEN_NEXT = 2
export const completedIn = (p: Profile, worldId: string) => missionsOf(worldId).filter(m => (p.missions[m.id]?.completions ?? 0) > 0).length

export function isWorldOpen(p: Profile, worldId: string): boolean {
  const i = WORLDS.findIndex(w => w.id === worldId)
  return i === 0 || (i > 0 && completedIn(p, WORLDS[i - 1]!.id) >= MISSIONS_TO_OPEN_NEXT)
}
/** Outside the campaign, three worlds are open from the start and the rest follow the campaign. */
export const canVisit = (p: Profile, worldId: string) => WORLDS.every(w => w.id !== worldId) || WORLDS.findIndex(w => w.id === worldId) < 3 || isWorldOpen(p, worldId)

export function isMissionOpen(p: Profile, missionId: string): boolean {
  const m = MISSIONS.find(x => x.id === missionId)
  if (!m || !isWorldOpen(p, m.worldId)) return false
  const siblings = missionsOf(m.worldId), i = siblings.indexOf(m)
  return i === 0 || (p.missions[siblings[i - 1]!.id]?.completions ?? 0) > 0
}

export function isQuestOpen(p: Profile, questId: string): boolean {
  const i = QUESTS.findIndex(q => q.id === questId)
  return i === 0 || (i > 0 && (p.quest.done[QUESTS[i - 1]!.id] ?? 0) > 0)
}
export const companionsOf = (q: QuestProgress) => COMPANIONS.filter(c => c.id === 'idris' || PLACES.some(x => x.companion === c.id && q.places.includes(x.id)))

/** Restores a part of the town. Returns null when it is already done or there are not enough lights. */
export function restorePlace(q: QuestProgress, placeId: string): QuestProgress | null {
  const place = PLACES.find(x => x.id === placeId)
  if (!place || q.places.includes(placeId) || q.lights < place.cost) return null
  const next = { ...q, lights: q.lights - place.cost, places: [...q.places, placeId] }
  return place.companion && q.party.length < 2 ? { ...next, party: [...q.party, place.companion] } : next
}

export function isUnlocked(p: Profile, c: Cosmetic): boolean {
  return 'level' in c.unlock ? levelFor(p.xp).level >= c.unlock.level : completedIn(p, c.unlock.world) >= 4
}

export interface Rewards { levelBefore: number; levelAfter: number; badges: string[]; cosmetics: string[]; worlds: string[]; quest: { lights: number; goalMet: boolean } | null }

/** Applies a finished or stopped session to a profile. Returns a new profile and what is new. */
export function applySession(p: Profile, s: Session, history: Session[], checkpoint: number): { profile: Profile; rewards: Rewards } {
  const next: Profile = { ...p, xp: p.xp + s.result.xp, missions: { ...p.missions }, badges: { ...p.badges } }
  next.visited = p.visited.includes(s.mode.worldId) ? p.visited : [...p.visited, s.mode.worldId]
  const id = s.mode.missionId
  if (id) {
    const old = p.missions[id] ?? { stars: 0, completions: 0, checkpoint: 0 }
    next.missions[id] = s.completed
      ? { stars: Math.max(old.stars, s.result.stars), completions: old.completions + 1, checkpoint: 0 }
      : { ...old, checkpoint: Math.max(old.checkpoint, checkpoint) }
  }
  const quest = s.mode.questId ? questById(s.mode.questId) : undefined
  let earned: Rewards['quest'] = null
  if (quest) {
    // Lights always come home. Finishing completes the quest, and reaching its goal only adds a gift.
    const goalMet = s.completed && s.result.tally[quest.goal.kind] >= quest.goal.count
    const lights = s.result.tally.glints + (goalMet ? QUEST_BONUS : 0)
    earned = { lights, goalMet }
    next.quest = {
      ...p.quest, lights: p.quest.lights + lights,
      done: s.completed ? { ...p.quest.done, [quest.id]: (p.quest.done[quest.id] ?? 0) + 1 } : p.quest.done,
      goals: goalMet && !p.quest.goals.includes(quest.id) ? [...p.quest.goals, quest.id] : p.quest.goals,
    }
  }
  const all = [...history.filter(h => h.id !== s.id), s]
  const badges = ACHIEVEMENTS.filter(a => !next.badges[a.id] && a.earned({ profile: next, session: s, all })).map(a => a.id)
  for (const b of badges) next.badges[b] = s.startedAt
  return {
    profile: next,
    rewards: {
      levelBefore: levelFor(p.xp).level, levelAfter: levelFor(next.xp).level, badges,
      cosmetics: COSMETICS.filter(c => !isUnlocked(p, c) && isUnlocked(next, c)).map(c => c.id),
      worlds: WORLDS.filter(w => !isWorldOpen(p, w.id) && isWorldOpen(next, w.id)).map(w => w.id),
      quest: earned,
    },
  }
}
