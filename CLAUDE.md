# RowQuest: working notes for coding agents

Read `specs/` before changing behaviour. If code and spec disagree, fix one of them in the same change.

## Commands
- `npm run dev`: dev server. `npm run check`: lint, types, unit tests, build, browser tests.
- `npx vitest run tests/unit/<file>` for one unit file; `npx playwright test -g "<name>"` for one browser test (needs `npm run build` first).

## Releases
Every change players notice gets an entry at the top of `src/content/releases.ts`, the same version in `package.json`, and an update to `src/ui/screens/Guide.tsx` if it changes how to play. Then `npm run deploy`.

## Layers (enforced by `tests/unit/architecture.test.ts`)
`content` and `domain` are pure: no React, no browser APIs, no clock, no `Math.random`.
`application` may import domain and content, and talks to the outside through `application/ports.ts`.
`infrastructure` implements the ports. `ui` renders and never touches Bluetooth or IndexedDB directly.
`src/main.tsx` is the only place that wires implementations together.

## Rules that must not be broken
1. **Read-only hardware.** Never write to a GATT characteristic. A test fails if `writeValue` appears in `src`.
2. **Never invent a reading.** Every value carries a source: measured, estimated or simulated. Missing means unavailable, never 0.
3. **No music.** No melody, beat or instrument, including in feedback sounds. The coach (`src/content/coach.ts`) speaks; it uses recordings from `scripts/record-voices.py`, which must be run again when a line changes; it does not chant or rap, and rule 4 applies to every word.
4. **No pressure.** No streaks, no calorie goals, no reward for heart rate, no penalty for resting, stopping early or days off.
5. Lane targets always stay inside the player's own comfort range.
6. Every action needs keyboard, touch and controller access; touch acts on `pointerdown`.
