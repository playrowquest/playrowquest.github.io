import type { World } from './worlds'

/** Places outside the ten campaign rivers. They follow the same rules with another craft, or none of the usual water. */
export const REALM_WORLDS: World[] = [
  {
    id: 'coral', realm: 'deep', name: 'Coral Garden', tagline: 'Warm light and bright reefs',
    ground: ['#e9d6a4', '#d98f7a', '#8a5f9c'], water: { deep: '#06395e', shallow: '#2fb4c8' }, relief: { height: 13, rough: 0.8, width: 26 }, ridge: { color: '#1d6c8c', height: 40, sharp: 0.4 },
    props: [{ kind: 'coral', density: 9 }, { kind: 'seafan', density: 7 }, { kind: 'kelp', density: 6 }, { kind: 'rock', density: 3, tint: '#7d7f9c' }],
    landmark: 'ruin', obstacle: 'jelly', ambience: ['water'], card: { sky: ['#0b4f7c', '#4fd0d8'], accent: '#ff8f7a' },
  },
  {
    id: 'sunken', realm: 'deep', name: 'Sunken City', tagline: 'Quiet streets below the waves',
    ground: ['#b9c4a8', '#5f8f8c', '#3d6478'], water: { deep: '#041f3c', shallow: '#1f7f98' }, relief: { height: 9, rough: 0.4, width: 26 }, ridge: { color: '#15506b', height: 46, sharp: 0.8 },
    props: [{ kind: 'column', density: 6 }, { kind: 'kelp', density: 8 }, { kind: 'coral', density: 3 }, { kind: 'mudhouse', density: 1.4, tint: '#8fb3ae' }],
    landmark: 'pavilion', obstacle: 'jelly', ambience: ['water', 'waves'], card: { sky: ['#052a4d', '#2b93a8'], accent: '#7fe0cf' },
  },
  {
    id: 'clouds', realm: 'sky', name: 'Cloud Islands', tagline: 'Gardens that float in the morning',
    ground: ['#d9c08c', '#79b85e', '#4f9a55'], water: { deep: '#7fb4de', shallow: '#ffffff' }, relief: { height: 8, rough: 0.4, width: 20 }, ridge: { color: '#a9c8e6', height: 34, sharp: 0.3 },
    props: [{ kind: 'broadleaf', density: 2 }, { kind: 'cottage', density: 1 }, { kind: 'pine', density: 2 }],
    landmark: 'tower', obstacle: 'cloud', ambience: ['wind', 'birds'], card: { sky: ['#4a9fe0', '#fbe9cf'], accent: '#ffb05a' },
  },
  {
    id: 'heights', realm: 'sky', name: 'Sunset Heights', tagline: 'High towers above a golden sea of cloud',
    ground: ['#c99a6a', '#b06a52', '#7a4a5c'], water: { deep: '#c9708a', shallow: '#ffd9a8' }, relief: { height: 8, rough: 0.6, width: 20 }, ridge: { color: '#8a5a86', height: 58, sharp: 0.9 },
    props: [{ kind: 'cypress', density: 2 }, { kind: 'tower', density: 1 }, { kind: 'rock', density: 1 }],
    landmark: 'pavilion', obstacle: 'cloud', ambience: ['wind'], card: { sky: ['#5a3f8a', '#ffab6b'], accent: '#ffd166' },
  },
  {
    id: 'vale', realm: 'river', name: 'Lantern Vale', tagline: 'Tall mushrooms and an old castle',
    ground: ['#8f8a6a', '#3f7a5c', '#2a5a5c'], water: { deep: '#0b3a50', shallow: '#3fa8a0' }, relief: { height: 14, rough: 0.6, width: 26 }, ridge: { color: '#3f6a86', height: 48, sharp: 0.6 },
    props: [{ kind: 'mushroom', density: 8 }, { kind: 'broadleaf', density: 5, tint: '#3f8f7a' }, { kind: 'reeds', density: 6 }, { kind: 'cottage', density: 1 }],
    landmark: 'castle', obstacle: 'log', ambience: ['water', 'forest', 'birds'], card: { sky: ['#2f6f98', '#cfe8c8'], accent: '#ffc46b' },
  },
]
