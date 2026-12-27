export interface Release { version: string; date: string; title: string; changes: string[] }

/** Newest first. The first entry is the version of the app; a test keeps it equal to package.json. */
export const RELEASES: Release[] = [
  {
    version: '1.8.0', date: '2026-12-27', title: 'Be yourself', changes: [
      'Make your own avatar: skin, hair or headwear, beard, glasses, clothes and colours. You see it in every boat, submarine and glider.',
      'Everything is free from the start, and “Surprise me” makes a look for you.',
      'The companions in Lantern Quest have looks of their own.',
    ],
  },
  {
    version: '1.7.0', date: '2026-12-27', title: 'Look inside', changes: [
      'New page, How it’s made: follow one stroke through the real code, explore the architecture, and make your first change.',
    ],
  },
  {
    version: '1.6.0', date: '2026-12-27', title: 'Under the sea, above the clouds', changes: [
      'Deep Dive: pilot a submarine through a coral garden and a sunken city.',
      'Sky Glide: fly between floating islands on wings that beat with your strokes.',
      'Lantern Quest: choose a role, travel with companions, help people over river, sea and sky, and rebuild a harbour town with the lights you bring home.',
      'All of it steers the way you already know, in Natural or Neon.',
    ],
  },
  {
    version: '1.5.0', date: '2026-12-27', title: 'A real voice', changes: [
      'The coach now speaks with natural recorded voices. Choose a woman’s or a man’s.',
      'Separate volume for the coach and for nature, and a button to hear every sound.',
      'Turn sound off and on with one press while rowing, or with the M key.',
    ],
  },
  {
    version: '1.4.0', date: '2026-12-27', title: 'Sharper steering and a guide', changes: [
      'Steering now uses the Merach Q1S’s own exact stroke rate, so lanes follow your rhythm more closely.',
      'The boat holds its lane for the first strokes after a rest, while the rower is still working out your rate.',
      'A guided knob test shows whether a rower sends its resistance setting. The Q1S does not.',
      'New Guide and What’s new pages.',
    ],
  },
  {
    version: '1.3.0', date: '2026-12-26', title: 'A home of its own', changes: [
      'RowQuest moved to playrowquest.github.io and got its logo.',
      'Back up everything and restore it on another device or browser.',
      'Stronger protection: the page can only run its own files and contact its own address.',
    ],
  },
  {
    version: '1.2.0', date: '2026-12-26', title: 'Made for a real rower', changes: [
      'Support for the Merach Q1S, with its pace corrected.',
      'Your own rhythm becomes the middle lane. The arrow keys, a tap or a clicker can steer at any time.',
      'The boat moves from your first stroke, and connecting tries again by itself.',
    ],
  },
  {
    version: '1.1.0', date: '2026-12-26', title: 'Neon nights and a coach', changes: [
      'The Neon look, for all ten worlds.',
      'A spoken coach with short talks and cues, and a rush of wind and water that builds with your flow.',
      'Bigger numbers and touch controls for iPad.',
    ],
  },
  {
    version: '1.0.0', date: '2026-12-26', title: 'First launch', changes: [
      'Ten worlds, forty missions, six ways to play, 100 levels and a boathouse.',
      'Bluetooth rowers, a demo rower, workout history and charts. No music, ads or accounts.',
    ],
  },
]
export const VERSION = RELEASES[0]!.version
