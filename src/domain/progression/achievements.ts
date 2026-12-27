import { missionsOf } from '../../content/missions'
import { PLACES, QUESTS } from '../../content/quests'
import { WORLDS } from '../../content/worlds'
import type { Session } from '../sessions/types'
import type { Profile } from './profile'
import { levelFor } from './xp'

interface Context { profile: Profile; session: Session; all: Session[] }
export interface Achievement { id: string; name: string; how: string; group: 'Exploring' | 'Skill' | 'Taking part'; earned(c: Context): boolean }

const worldDone = (p: Profile, id: string) => missionsOf(id).every(m => (p.missions[m.id]?.completions ?? 0) > 0)
const sum = (all: Session[], f: (s: Session) => number) => all.reduce((a, s) => a + f(s), 0)
const skillDone = (all: Session[], id: string) => all.some(s => s.completed && s.mode.skillId === id)

/** None of these asks for speed, power, long sessions, daily streaks or rowing while tired. */
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'launch', name: 'Off the Dock', how: 'Row your first session', group: 'Taking part', earned: () => true },
  { id: 'ten', name: 'Familiar Water', how: 'Row 10 sessions, whenever you like', group: 'Taking part', earned: c => c.all.length >= 10 },
  { id: 'fifty', name: 'Old Friend of the River', how: 'Row 50 sessions, whenever you like', group: 'Taking part', earned: c => c.all.length >= 50 },
  { id: 'recovery', name: 'Easy Does It', how: 'Spend a session in Recovery', group: 'Taking part', earned: c => c.session.mode.kind === 'recovery' && c.session.duration >= 60 },
  { id: 'reflect', name: 'Listening In', how: 'Add a note or effort rating to 3 sessions', group: 'Taking part', earned: c => c.all.filter(s => s.notes || s.effort !== null).length >= 3 },
  { id: 'level10', name: 'Seasoned Hand', how: 'Reach level 10', group: 'Taking part', earned: c => levelFor(c.profile.xp).level >= 10 },
  { id: 'level50', name: 'River Guide', how: 'Reach level 50', group: 'Taking part', earned: c => levelFor(c.profile.xp).level >= 50 },
  { id: 'level100', name: 'Keeper of the Waters', how: 'Reach level 100', group: 'Taking part', earned: c => levelFor(c.profile.xp).level >= 100 },
  { id: 'three-worlds', name: 'Curious Oar', how: 'Row in 3 different worlds', group: 'Exploring', earned: c => c.profile.visited.length >= 3 },
  { id: 'all-worlds', name: 'Every Shore', how: 'Row in all 10 worlds', group: 'Exploring', earned: c => WORLDS.every(w => c.profile.visited.includes(w.id)) },
  { id: 'lights', name: 'Light Gatherer', how: 'Collect 100 glints in total', group: 'Exploring', earned: c => sum(c.all, s => s.result.tally.glints) >= 100 },
  { id: 'lights-500', name: 'Lamplighter', how: 'Collect 500 glints in total', group: 'Exploring', earned: c => sum(c.all, s => s.result.tally.glints) >= 500 },
  { id: 'world', name: 'Source to Sea', how: 'Finish every mission in one world', group: 'Exploring', earned: c => WORLDS.some(w => worldDone(c.profile, w.id)) },
  { id: 'campaign', name: 'The Long Way Round', how: 'Finish every mission in the campaign', group: 'Exploring', earned: c => WORLDS.every(w => worldDone(c.profile, w.id)) },
  { id: 'deep', name: 'Below the Waves', how: 'Finish a dive in the submarine', group: 'Exploring', earned: c => c.all.some(s => s.completed && ['coral', 'sunken'].includes(s.mode.worldId)) },
  { id: 'sky', name: 'Above the Clouds', how: 'Finish a flight in the glider', group: 'Exploring', earned: c => c.all.some(s => s.completed && ['clouds', 'heights'].includes(s.mode.worldId)) },
  { id: 'quest', name: 'The Harbour Shines', how: 'Finish every quest in Lantern Quest', group: 'Exploring', earned: c => QUESTS.every(q => (c.profile.quest.done[q.id] ?? 0) > 0) },
  { id: 'town', name: 'Good Neighbour', how: 'Restore the whole harbour town, then set out again', group: 'Taking part', earned: c => PLACES.every(p => c.profile.quest.places.includes(p.id)) },
  { id: 'three-stars', name: 'Clear Water', how: 'Earn 3 stars on any mission', group: 'Skill', earned: c => Object.values(c.profile.missions).some(m => m.stars === 3) },
  { id: 'flow', name: 'In Flow', how: 'Reach x3 Flow', group: 'Skill', earned: c => c.session.result.bestFlow >= 3 },
  { id: 'even', name: 'Like Clockwork', how: 'Finish Even Strokes', group: 'Skill', earned: c => skillDone(c.all, 'even') },
  { id: 'pacing', name: 'Level Hull', how: 'Finish Smooth Pacing', group: 'Skill', earned: c => skillDone(c.all, 'pacing') },
  { id: 'student', name: 'Good Foundations', how: 'Finish First Strokes', group: 'Skill', earned: c => skillDone(c.all, 'first-strokes') },
  { id: 'ghost', name: 'Beside Yourself', how: 'Finish a Ghost Race, ahead or behind', group: 'Skill', earned: c => c.session.mode.kind === 'ghost' && c.session.completed },
]
