import type { Metric, Source } from '../telemetry/types'
import type { Tally } from '../game/engine'

export type ModeKind = 'lane' | 'campaign' | 'explore' | 'ghost' | 'skill' | 'recovery' | 'quest'

/** One second of rowing. null means the value was unavailable. */
export interface Sample {
  /** Active seconds since the start; pauses are left out. */
  t: number
  /** Distance on the course, m. Ghosts follow this. */
  course: number
  strokeRate: number | null
  pace: number | null
  power: number | null
  heartRate: number | null
  distance: number | null
}

export interface Total { value: number; source: Source }
export type TotalKey = 'distance' | 'strokes' | 'strokeRate' | 'pace' | 'power' | 'heartRate' | 'resistance'
export type Totals = Record<TotalKey, Total | null>

export interface Session {
  id: string
  profileId: string
  startedAt: number
  mode: { kind: ModeKind; label: string; worldId: string; missionId?: string; skillId?: string; questId?: string; seed: number; lanes: number; minutes: number }
  device: string
  duration: number
  restTime: number
  completed: boolean
  totals: Totals
  sources: Partial<Record<Metric, Source>>
  samples: Sample[]
  result: { score: number | null; accuracy: number | null; stars: number; bestFlow: number; tally: Tally; xp: number }
  notes: string
  effort: number | null
  recovery: string | null
}
