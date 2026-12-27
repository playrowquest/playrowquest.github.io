# Product requirements

RowQuest turns a manually operated Bluetooth rowing machine into a music-free adventure game.
It runs in the browser, stores everything locally, and needs no account, server or purchase.

## Who it is for
- **The home rower**, mid-row, hands on the handle, reading a screen from about two metres away.
- **The beginner**, who needs gentle targets and permission to stop.
- **The curious player without a machine**, who uses the simulated rower.

## Requirements
| ID | Requirement |
|----|-------------|
| P1 | Real rowing telemetry moves the boat. The simulated rower moves it through the same pipeline. |
| P2 | Six modes: Lane Challenge, Adventure Campaign, Free Exploration, Ghost Race, Skill Challenges, Recovery. |
| P3 | Ten campaign worlds, each with four missions that vary in time of day, weather and objective. |
| P4 | Levels 1 to 100, achievements and cosmetics, all earned by playing. |
| P5 | Workout history, analytics, JSON and CSV export, and full deletion of local data. |
| P6 | Optional environmental sound with a switch per category and a silent mode. No music. |
| P6b | Optional spoken coach: original motivational talks and short cues, captioned, with two recorded natural voices that ship with the game. |
| P7 | Pause and stop are always one press away. Losing the device pauses the game. |
| P8 | Works offline after the first visit. Works on phone, tablet and desktop layouts. |

## Not in scope
Accounts, leaderboards, a backend, machine control, calorie goals, medical advice, purchases.

## Relation to Lanebreak
Lanebreak (Peloton Bike and Bike+) uses the resistance knob to change lanes and scores "Beats", "Streams" and "Breakers".
RowQuest shares only the general idea of lanes with scored moments. Names, art, code and rules are original. Three deliberate differences:
1. A manual rower has no knob and the player's hands are busy, so **stroke rate can steer the boat**.
2. There is no counterpart to Breakers: nothing demands a surge of effort.
3. There is no soundtrack; timing cues are visual.
