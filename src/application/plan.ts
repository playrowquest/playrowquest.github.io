import { missionById } from '../content/missions'
import { COMPANIONS, questById, ROLES, type Companion, type Quest } from '../content/quests'
import { skillById } from '../content/skills'
import { realmOf, worldById, type Time, type Weather } from '../content/worlds'
import { lanesForSteering } from '../domain/game/cadence'
import type { EngineConfig } from '../domain/game/engine'
import type { Profile } from '../domain/progression/profile'
import type { ModeKind, Session } from '../domain/sessions/types'
import type { Settings } from './settings'

/** Everything needed to start playing: the course and the scenery around it. */
export interface Plan {
  mode: Session['mode']
  engine: EngineConfig
  time: Time
  weather: Weather
  goal: string
  tips?: string[]
  ghost?: Session
  quest?: Quest
  party?: Companion[]
}

export type Choice =
  | { kind: 'lane'; worldId: string }
  | { kind: 'campaign'; missionId: string; fromStart?: boolean }
  | { kind: 'explore' | 'recovery'; worldId: string; time?: Time; weather?: Weather }
  | { kind: 'ghost'; session: Session }
  | { kind: 'skill'; skillId: string }
  | { kind: 'quest'; questId: string }

export function makePlan(choice: Choice, profile: Profile, settings: Settings, seed: number): Plan {
  const p = settings.play
  const base = (kind: ModeKind, worldId: string, label: string, over: Partial<EngineConfig>, look: { time: Time; weather: Weather; goal: string }, extra: Partial<Plan> = {}): Plan => {
    const steering = over.steering ?? p.steering
    const engine: EngineConfig = {
      seed, steering, difficulty: p.difficulty, obstacles: p.obstacles, minutes: p.minutes, comfort: profile.comfort, cruise: 500 / profile.comfortPace,
      weights: { glint: 3, current: 3, rhythm: 1 }, endless: false, scored: true, ...over,
      lanes: lanesForSteering((over.lanes ?? p.lanes) as 3 | 5, steering === 'cadence', profile.comfort),
    }
    return { mode: { kind, label, worldId, seed: engine.seed, lanes: engine.lanes, minutes: engine.minutes }, engine, ...look, ...extra }
  }

  switch (choice.kind) {
    case 'lane':
      return base('lane', choice.worldId, `${{ river: 'Lane Challenge', deep: 'Deep Dive', sky: 'Sky Glide' }[realmOf(worldById(choice.worldId))]}, ${worldById(choice.worldId).name}`, {}, { time: choice.worldId === 'heights' ? 'sunset' : 'day', weather: airOf(choice.worldId, 'clear'), goal: 'Settle into the lane that suits what is ahead.' })
    case 'campaign': {
      const m = missionById(choice.missionId)
      if (!m) throw new Error('Unknown mission')
      const plan = base('campaign', m.worldId, m.name, {
        minutes: m.minutes, difficulty: m.difficulty, weights: m.weights, obstacles: m.obstacles && p.obstacles, seed: hash(m.id), lanes: 3,
        startFraction: choice.fromStart ? 0 : profile.missions[m.id]?.checkpoint ?? 0,
      }, { time: m.time, weather: m.weather, goal: m.goal })
      plan.mode.missionId = m.id
      return plan
    }
    case 'skill': {
      const s = skillById(choice.skillId)
      if (!s) throw new Error('Unknown skill')
      const plan = base('skill', s.worldId, s.name, {
        minutes: s.minutes, difficulty: s.difficulty, weights: s.weights, obstacles: false, lanes: 3, ...(s.intervals ? { intervals: true } : {}),
      }, { time: 'day', weather: 'clear', goal: s.what }, s.tips ? { tips: s.tips } : {})
      plan.mode.skillId = s.id
      return plan
    }
    case 'quest': {
      const q = questById(choice.questId)
      if (!q) throw new Error('Unknown quest')
      const perk = ROLES.find(r => r.id === profile.quest.role)?.perk
      const plan = base('quest', q.worldId, q.title, { minutes: q.minutes, difficulty: q.difficulty, weights: q.weights, obstacles: q.obstacles && p.obstacles, seed: hash(q.id), lanes: 3, ...(perk ? { perk } : {}) },
        { time: q.time, weather: q.weather, goal: q.story }, { quest: q, party: COMPANIONS.filter(c => profile.quest.party.includes(c.id)) })
      plan.mode.questId = q.id
      return plan
    }
    case 'ghost': {
      const g = choice.session
      return base('ghost', g.mode.worldId, `Ghost Race, ${worldById(g.mode.worldId).name}`, {
        weights: {}, scored: false, obstacles: false, minutes: Math.max(1, g.samples.at(-1)!.course / (500 / profile.comfortPace) / 60),
      }, { time: 'day', weather: airOf(g.mode.worldId, 'clear'), goal: 'Row alongside an earlier you.' }, { ghost: g })
    }
    case 'explore':
      return base('explore', choice.worldId, `Exploring ${worldById(choice.worldId).name}`, { endless: true, scored: false, obstacles: false, weights: { glint: 1 }, difficulty: 'gentle' },
        { time: choice.time ?? 'day', weather: airOf(choice.worldId, choice.weather ?? 'clear'), goal: 'No timer, no score. Look around.' })
    case 'recovery':
      return base('recovery', choice.worldId, `Recovery, ${worldById(choice.worldId).name}`, { endless: true, scored: false, obstacles: false, weights: {}, steering: 'auto' },
        { time: choice.time ?? 'dawn', weather: airOf(choice.worldId, choice.weather ?? 'mist'), goal: 'Move gently. Stop whenever you like.' })
  }
}

/** Missions keep the same course each time, so a checkpoint means the same place. */
const hash = (text: string) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)

/** Under water there is no weather, only bubbles. */
const airOf = (worldId: string, weather: Weather): Weather => (realmOf(worldById(worldId)) === 'deep' ? 'bubbles' : weather)
