<img src="brand/logo.svg" width="96" alt="" />

# RowQuest

A music-free rowing adventure. A Bluetooth rowing machine moves the boat, and your stroke rate steers it. Without a machine, the demo rower plays the same game.

## Play
```
npm install
npm run build
npm run preview
```
Open http://localhost:4173 in Chrome or Edge. For a real rower, close the maker's own app first, wake the machine, then choose **Connect rower**. If it is missing from the list, open the **Device Lab** and turn on "Show every Bluetooth device".

To use it on a phone or tablet, host the `dist` folder on any static HTTPS site. `npm run deploy` puts it on the `gh-pages` branch of this repository's GitHub origin. On an iPad, open that address in a Bluetooth browser such as Bluefy. Bluetooth does not work from a plain `http://192.168...` address. See [hardware compatibility](docs/hardware-compatibility.md).

## Status
- Everything is playable with the demo rower: ten worlds, forty missions, six modes, levels, boathouse, history, analytics and export.
- Bluetooth is tested against simulated devices and a recording, and has connected to a real Merach Q1S. Its readings have not been compared with the machine's display yet; the checklist is in the compatibility document.
- Concept2 PM5 support is experimental: its byte layout comes from third-party code.

The guide for players and the release notes are inside the app: [Guide](https://playrowquest.github.io/#guide), [What's new](https://playrowquest.github.io/#news), [How it's made](https://playrowquest.github.io/#making).

## Develop
| Command | What it does |
|---------|--------------|
| `npm run dev` | Development server |
| `npm test` | Unit tests, about 2 seconds |
| `npm run test:e2e` | Browser tests in installed Chrome and in WebKit, the iPad engine (build first; once: `npx playwright install webkit`) |
| `npm run check` | Everything, in order |

## How it is built
```
src/content         worlds, missions, skills, boat parts (data only)
src/domain          parsing, telemetry, engine, scoring, XP, export (pure, no browser)
src/application     sessions, connections, profiles; ports.ts lists what it needs from outside
src/infrastructure  Web Bluetooth, demo rower, IndexedDB, sound
src/ui              screens, charts, 3D scene
src/main.tsx        wires it together
moved               the page left at the first address, codingxllama.github.io/rowquest
brand               the logo and the script that draws it
```
Imports only point inward, and a test enforces it. Details are in [`specs/`](specs/architecture.md).

## Promises the code keeps
- It never sends commands to your machine. A test fails if a Bluetooth write appears in the source.
- Missing readings say "Not available". Estimates and demo values are labelled.
- No music, streaks, calorie goals, purchases, tracking or network requests.
- It is a game, not medical advice.

## Play online
https://playrowquest.github.io/ (on an iPad, open it in Bluefy to connect a rower)
