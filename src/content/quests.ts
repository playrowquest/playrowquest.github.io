import { DEFAULT_AVATAR, type Avatar } from './avatar'
import type { Difficulty, Weights } from '../domain/game/course'
import type { Perk } from '../domain/game/engine'
import type { Time, Weather } from './worlds'

export type RoleId = 'scout' | 'keeper' | 'navigator'
export const ROLES: { id: RoleId; name: string; what: string; perk: Perk }[] = [
  { id: 'scout', name: 'Scout', what: 'Long reach. You also collect lights that are just beside your lane.', perk: 'reach' },
  { id: 'keeper', name: 'Keeper', what: 'Steady heart. A miss never lowers your Flow.', perk: 'steady' },
  { id: 'navigator', name: 'Navigator', what: 'Clear course. Bumps do not slow you or cost Flow.', perk: 'smooth' },
]

export interface Companion { id: string; name: string; what: string; color: string; avatar: Avatar; lines: { start: string; checkpoint: string; good: string; rest: string } }
export const COMPANIONS: Companion[] = [
  { id: 'idris', name: 'Idris', what: 'An old ferryman who knows every bend', color: '#2f8f7a', avatar: { ...DEFAULT_AVATAR, head: 'kufi', headColor: '#f4efe2', hairColor: '#eceae4', beard: 'full', outfit: 'coat', cloth: '#1f8a5b', trim: '#d9c7a0', skin: '#a86f48' }, lines: { start: 'Easy now. The water has all day, and so do we.', checkpoint: 'I marked this spot when I was your age.', good: 'That is how you hold a line.', rest: 'Good. Rest your arms, I will watch the way.' } },
  { id: 'safa', name: 'Safa', what: 'A mapmaker who is never without ink', color: '#c9603f', avatar: { ...DEFAULT_AVATAR, head: 'hijab', headColor: '#c9603f', outfit: 'robe', cloth: '#d9c7a0', trim: '#c9603f', glasses: 'round', skin: '#d9a273' }, lines: { start: 'I am drawing as we go. Keep her steady!', checkpoint: 'Got it. That one goes on the map.', good: 'Lovely! I could draw that with a ruler.', rest: 'Take your time. My ink needs to dry anyway.' } },
  { id: 'harun', name: 'Harun', what: 'A baker with bread for the journey', color: '#d9a03c', avatar: { ...DEFAULT_AVATAR, head: 'cap', headColor: '#f4efe2', hairColor: '#3f2a20', beard: 'short', outfit: 'vest', cloth: '#f4efe2', trim: '#e0a02e', skin: '#85532f' }, lines: { start: 'I packed bread for everyone. Slowly, or it will spill.', checkpoint: 'Halfway to supper, by my count.', good: 'Smooth as good dough.', rest: 'Rest is when the bread rises.' } },
  { id: 'mina', name: 'Mina', what: 'A lamp mender with quick hands', color: '#6a7fd0', avatar: { ...DEFAULT_AVATAR, head: 'hijab', headColor: '#28305c', outfit: 'coat', cloth: '#7a4a86', trim: '#e0a02e', skin: '#e8b896' }, lines: { start: 'Look for the lights. Each one will burn at home tonight.', checkpoint: 'One more lamp I can mend.', good: 'You make this look easy.', rest: 'The lights will wait for us. They are patient.' } },
]

/** Parts of the harbour town. Lights brought home pay for them, and some bring a new companion. */
export interface Place { id: string; name: string; cost: number; companion?: string; what: string }
export const PLACES: Place[] = [
  { id: 'dock', name: 'The old dock', cost: 20, companion: 'safa', what: 'Boats can land again, and Safa sets up her map table.' },
  { id: 'bakery', name: 'The bakery', cost: 45, companion: 'harun', what: 'Harun lights his oven. The whole street smells of bread.' },
  { id: 'garden', name: 'The garden', cost: 70, what: 'Orange trees and benches, open to everyone.' },
  { id: 'workshop', name: 'The lamp workshop', cost: 100, companion: 'mina', what: 'Mina mends lamps here, and would like to come along.' },
  { id: 'library', name: 'The library', cost: 140, what: 'Maps and stories from all three realms.' },
  { id: 'lighthouse', name: 'The lighthouse', cost: 200, what: 'The great lamp turns again. No traveller will be lost.' },
]

export type GoalKind = 'glints' | 'currents' | 'rhythms' | 'checkpoints'
export const GOAL_WORDS: Record<GoalKind, string> = { glints: 'lights gathered', currents: 'currents held', rhythms: 'even gates', checkpoints: 'checkpoints reached' }
export interface Quest {
  id: string; chapter: number; giver: string; title: string; story: string; done: string
  worldId: string; minutes: number; difficulty: Difficulty; weights: Weights; obstacles: boolean; time: Time; weather: Weather
  goal: { kind: GoalKind; count: number }
}
export const CHAPTERS = [
  { name: 'The Quiet Harbour', what: 'A great storm put out the lamps of the harbour and scattered their lights. Bring them home.' },
  { name: 'Below the Waves', what: 'Some lights sank. The lamp mender has a little submarine and needs a pilot.' },
  { name: 'Above the Clouds', what: 'The lightest ones rose. A glider is waiting on the hill.' },
]
export const QUESTS: Quest[] = [
  { id: 'first-lamp', chapter: 0, giver: 'Idris, the ferryman', title: 'The First Lamp', story: 'My old ferry route is dark, and folk are afraid to cross. Row the vale with me, and gather what lights you can.', done: 'Look at that. One house is shining already.', worldId: 'vale', minutes: 4, difficulty: 'gentle', weights: { glint: 4, current: 1 }, obstacles: false, time: 'dawn', weather: 'mist', goal: { kind: 'glints', count: 8 } },
  { id: 'bread-run', chapter: 0, giver: 'Harun, the baker', title: 'The Bread Run', story: 'The hill villages have had no bread since the storm. The river runs fast there. Hold the currents and nothing will spill.', done: 'Not a crumb lost! They sent you their thanks, and their lights.', worldId: 'emerald', minutes: 5, difficulty: 'gentle', weights: { current: 3, glint: 2 }, obstacles: true, time: 'day', weather: 'clear', goal: { kind: 'currents', count: 3 } },
  { id: 'map-maker', chapter: 0, giver: 'Safa, the mapmaker', title: 'A Line Without a Wobble', story: 'I can only draw the coast from a boat that moves evenly. Would you give me smooth water between the posts?', done: 'My best map yet. You have good hands for this.', worldId: 'vale', minutes: 5, difficulty: 'steady', weights: { rhythm: 3, glint: 2 }, obstacles: false, time: 'sunset', weather: 'fireflies', goal: { kind: 'rhythms', count: 3 } },
  { id: 'castle-night', chapter: 0, giver: 'The castle warden', title: 'Lights for the Castle', story: 'The castle has stood dark for a month. Its people would like to see the road again. Come by night, when lights are easy to find.', done: 'From the tower you can see the whole vale shining.', worldId: 'vale', minutes: 6, difficulty: 'steady', weights: { glint: 4, current: 2, rhythm: 1 }, obstacles: true, time: 'night', weather: 'fireflies', goal: { kind: 'glints', count: 14 } },
  { id: 'first-dive', chapter: 1, giver: 'Mina, the lamp mender', title: 'The Little Submarine', story: 'She leaks a bit, but only on Tuesdays. Take her down to the reef. Lights glow brighter under water.', done: 'You brought her back, and dry! Well, nearly.', worldId: 'coral', minutes: 5, difficulty: 'gentle', weights: { glint: 4, current: 1 }, obstacles: false, time: 'day', weather: 'bubbles', goal: { kind: 'glints', count: 10 } },
  { id: 'reef-keeper', chapter: 1, giver: 'Tariq, who tends the reef', title: 'Ride the Warm Current', story: 'A warm current feeds the coral. Follow it and tell me where it runs, so that I can plant the broken parts again.', done: 'Then the reef will heal. Thank you, pilot.', worldId: 'coral', minutes: 6, difficulty: 'steady', weights: { current: 4, glint: 2 }, obstacles: true, time: 'sunset', weather: 'bubbles', goal: { kind: 'currents', count: 4 } },
  { id: 'sunken-square', chapter: 1, giver: 'Safa, the mapmaker', title: 'Streets Below', story: 'There is a city down there that no map shows. Pass every marker you find. I will draw while you steer.', done: 'A whole city, and we have its first map.', worldId: 'sunken', minutes: 7, difficulty: 'steady', weights: { glint: 3, current: 2, rhythm: 2 }, obstacles: true, time: 'night', weather: 'bubbles', goal: { kind: 'checkpoints', count: 4 } },
  { id: 'first-flight', chapter: 2, giver: 'Noor, the glider builder', title: 'Off the Hill', story: 'Row, and the wings will beat. That is all there is to it. The islands wake early, so go and say good morning.', done: 'You are grinning. Everyone does, the first time.', worldId: 'clouds', minutes: 5, difficulty: 'gentle', weights: { glint: 4, current: 1 }, obstacles: false, time: 'dawn', weather: 'clear', goal: { kind: 'glints', count: 10 } },
  { id: 'sky-post', chapter: 2, giver: 'The island postmaster', title: 'Letters for the Islands', story: 'Three weeks of letters, and no wind to carry them. Keep your wings even and nobody will lose a page.', done: 'Every letter delivered. One was a wedding invitation!', worldId: 'clouds', minutes: 6, difficulty: 'steady', weights: { rhythm: 3, current: 2, glint: 1 }, obstacles: true, time: 'day', weather: 'clear', goal: { kind: 'rhythms', count: 3 } },
  { id: 'last-light', chapter: 2, giver: 'Idris, the ferryman', title: 'The Last Light', story: 'The great lamp of our lighthouse rose the highest of all. The heights are far. Go gently, rest when you need to, and bring it home.', done: 'I have waited a long time to see that beam again. Welcome home.', worldId: 'heights', minutes: 8, difficulty: 'steady', weights: { glint: 3, current: 3, rhythm: 2 }, obstacles: true, time: 'sunset', weather: 'clear', goal: { kind: 'glints', count: 16 } },
]
export const questById = (id: string) => QUESTS.find(q => q.id === id)
export const QUEST_BONUS = 10
