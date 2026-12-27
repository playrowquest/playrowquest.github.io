import { REALM_WORLDS } from './realms'

export type PropKind =
  | 'pine' | 'broadleaf' | 'palm' | 'blossom' | 'cypress' | 'rock' | 'pillar' | 'iceberg' | 'reeds' | 'cactus'
  | 'coral' | 'seafan' | 'kelp' | 'column' | 'ruin' | 'mushroom' | 'castle'
  | 'cottage' | 'mudhouse' | 'boathouse' | 'longhouse' | 'pavilion' | 'lighthouse' | 'tower' | 'pylon' | 'igloo' | 'arch'
export type Weather = 'clear' | 'mist' | 'rain' | 'snow' | 'petals' | 'leaves' | 'fireflies' | 'dust' | 'bubbles'
export type Obstacle = 'rock' | 'log' | 'ice' | 'buoy' | 'jelly' | 'cloud'
export type Time = 'dawn' | 'day' | 'sunset' | 'night'
export type Ambience = 'water' | 'birds' | 'wind' | 'rain' | 'waves' | 'forest'

/** What carries the player: a boat on water, a submarine below it, or a glider above the clouds. */
export type Realm = 'river' | 'deep' | 'sky'

export interface World {
  id: string
  realm?: Realm
  name: string
  tagline: string
  /** Bank colours from the water's edge up to the heights. */
  ground: [string, string, string]
  water: { deep: string; shallow: string }
  /** Height of the banks in scene units and how jagged they are. */
  relief: { height: number; rough: number; width: number }
  ridge: { color: string; height: number; sharp: number }
  props: { kind: PropKind; density: number; tint?: string }[]
  landmark: PropKind
  obstacle: Obstacle
  ambience: Ambience[]
  card: { sky: [string, string]; accent: string }
}

export const WORLDS: World[] = [
  {
    id: 'emerald', name: 'Emerald River', tagline: 'Soft hills and old mills',
    ground: ['#b9a876', '#5fa052', '#2f7a45'], water: { deep: '#0c5a58', shallow: '#3fb39a' },
    relief: { height: 9, rough: 0.5, width: 26 }, ridge: { color: '#4f8f72', height: 26, sharp: 0.3 },
    props: [{ kind: 'broadleaf', density: 9 }, { kind: 'reeds', density: 8 }, { kind: 'pine', density: 3 }, { kind: 'cottage', density: 0.7 }],
    landmark: 'tower', obstacle: 'log', ambience: ['water', 'birds', 'forest'], card: { sky: ['#6fc7d8', '#dff3d2'], accent: '#2f9a5c' },
  },
  {
    id: 'oasis', name: 'Arabian Oasis', tagline: 'Palms, warm stone and quiet courtyards',
    ground: ['#e8cf94', '#dcb06c', '#c58a4c'], water: { deep: '#0b6470', shallow: '#4fc7bb' },
    relief: { height: 11, rough: 0.25, width: 34 }, ridge: { color: '#d59a63', height: 24, sharp: 0.15 },
    props: [{ kind: 'palm', density: 9 }, { kind: 'reeds', density: 4 }, { kind: 'mudhouse', density: 1.3 }, { kind: 'rock', density: 2, tint: '#c79a64' }],
    landmark: 'pavilion', obstacle: 'rock', ambience: ['water', 'wind', 'birds'], card: { sky: ['#f0a45e', '#fde6b0'], accent: '#c5732f' },
  },
  {
    id: 'fjords', name: 'Nordic Fjords', tagline: 'Still water under great walls',
    ground: ['#7d8a86', '#56735f', '#69757c'], water: { deep: '#0a3850', shallow: '#3a8299' },
    relief: { height: 40, rough: 0.9, width: 40 }, ridge: { color: '#5b7484', height: 62, sharp: 0.8 },
    props: [{ kind: 'pine', density: 11 }, { kind: 'rock', density: 4 }, { kind: 'longhouse', density: 0.8 }],
    landmark: 'boathouse', obstacle: 'rock', ambience: ['water', 'wind'], card: { sky: ['#5d93b8', '#dfe9ec'], accent: '#38617a' },
  },
  {
    id: 'mountain-lake', name: 'Japanese Mountain Lake', tagline: 'Blossom drifting over a mirror',
    ground: ['#a7a283', '#6f9a63', '#527c62'], water: { deep: '#17455f', shallow: '#6bb3b7' },
    relief: { height: 14, rough: 0.5, width: 30 }, ridge: { color: '#7b8fb0', height: 54, sharp: 0.55 },
    props: [{ kind: 'blossom', density: 9 }, { kind: 'pine', density: 4 }, { kind: 'rock', density: 3 }, { kind: 'cottage', density: 0.7, tint: '#8d6a55' }],
    landmark: 'boathouse', obstacle: 'rock', ambience: ['water', 'birds', 'wind'], card: { sky: ['#f3b6c4', '#fdeee6'], accent: '#cf6f8d' },
  },
  {
    id: 'tropics', name: 'Tropical Islands', tagline: 'Warm lagoons and white sand',
    ground: ['#f6e7bd', '#7cbf5a', '#2f8f5b'], water: { deep: '#0877a0', shallow: '#4fe0cf' },
    relief: { height: 10, rough: 0.6, width: 24 }, ridge: { color: '#3f9a86', height: 34, sharp: 0.45 },
    props: [{ kind: 'palm', density: 11 }, { kind: 'broadleaf', density: 4, tint: '#3aa35c' }, { kind: 'rock', density: 2 }],
    landmark: 'lighthouse', obstacle: 'buoy', ambience: ['waves', 'birds', 'wind'], card: { sky: ['#28a8dc', '#c8f4ec'], accent: '#0c8f8a' },
  },
  {
    id: 'autumn', name: 'Autumn Forest', tagline: 'Copper leaves on slow water',
    ground: ['#a98a5b', '#b0713a', '#7c5a36'], water: { deep: '#1e4648', shallow: '#6a9a86' },
    relief: { height: 11, rough: 0.5, width: 26 }, ridge: { color: '#a8704e', height: 28, sharp: 0.35 },
    props: [{ kind: 'broadleaf', density: 8, tint: '#d9762b' }, { kind: 'broadleaf', density: 5, tint: '#c2452d' }, { kind: 'pine', density: 3 }, { kind: 'cottage', density: 0.7 }],
    landmark: 'arch', obstacle: 'log', ambience: ['water', 'forest', 'wind'], card: { sky: ['#e39a55', '#fbe2b5'], accent: '#b5482a' },
  },
  {
    id: 'arctic', name: 'Arctic Expedition', tagline: 'Blue ice and long light',
    ground: ['#d6e8ee', '#eef6f8', '#bcd6e2'], water: { deep: '#0b3f5e', shallow: '#66bcd2' },
    relief: { height: 13, rough: 0.8, width: 30 }, ridge: { color: '#a9c8da', height: 46, sharp: 0.8 },
    props: [{ kind: 'iceberg', density: 6 }, { kind: 'rock', density: 2, tint: '#8ea6b3' }, { kind: 'igloo', density: 0.8 }],
    landmark: 'lighthouse', obstacle: 'ice', ambience: ['waves', 'wind'], card: { sky: ['#7fb9d9', '#f0f8fb'], accent: '#3a84ab' },
  },
  {
    id: 'future', name: 'Futuristic Waterways', tagline: 'A clean city built around its canals',
    ground: ['#8fa3ad', '#54707d', '#3d5563'], water: { deep: '#0a2f4d', shallow: '#2ba7c4' },
    relief: { height: 5, rough: 0.1, width: 20 }, ridge: { color: '#44657f', height: 58, sharp: 1 },
    props: [{ kind: 'tower', density: 5, tint: '#c9dce4' }, { kind: 'pylon', density: 4 }, { kind: 'cypress', density: 5 }],
    landmark: 'arch', obstacle: 'buoy', ambience: ['water', 'wind'], card: { sky: ['#274f7c', '#8fdbe4'], accent: '#1f86a8' },
  },
  {
    id: 'canyon', name: 'Canyon River', tagline: 'Red walls carved by patience',
    ground: ['#d9a272', '#bf6540', '#9c4530'], water: { deep: '#1c5a5c', shallow: '#6cb7a0' },
    relief: { height: 46, rough: 0.6, width: 30 }, ridge: { color: '#b4613f', height: 60, sharp: 0.95 },
    props: [{ kind: 'pillar', density: 4 }, { kind: 'cactus', density: 6 }, { kind: 'rock', density: 5, tint: '#b9623f' }],
    landmark: 'arch', obstacle: 'rock', ambience: ['water', 'wind', 'birds'], card: { sky: ['#4fa9cf', '#fbd9a6'], accent: '#b04a2c' },
  },
  {
    id: 'golden', name: 'Golden Coast', tagline: 'Harbour lamps and open sea',
    ground: ['#f0dba6', '#a9ad5f', '#6f8f52'], water: { deep: '#0a4d78', shallow: '#48b8c8' },
    relief: { height: 18, rough: 0.6, width: 28 }, ridge: { color: '#c99a6a', height: 32, sharp: 0.4 },
    props: [{ kind: 'cypress', density: 7 }, { kind: 'mudhouse', density: 1.6, tint: '#f7efe0' }, { kind: 'broadleaf', density: 4 }, { kind: 'rock', density: 2 }],
    landmark: 'lighthouse', obstacle: 'buoy', ambience: ['waves', 'birds', 'wind'], card: { sky: ['#f58f5b', '#ffe3a1'], accent: '#d06a32' },
  },
]

/** The campaign rivers and every other place. */
export const ALL_WORLDS: World[] = [...WORLDS, ...REALM_WORLDS]
export const worldById = (id: string): World => ALL_WORLDS.find(w => w.id === id) ?? WORLDS[0]!
export const realmOf = (w: World): Realm => w.realm ?? 'river'
