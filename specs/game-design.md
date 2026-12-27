# Game design

## Core loop
Row, and the boat moves. See what is coming, settle into the stroke rate that takes you there, collect, breathe, repeat.

## Steering
| Mode | How the lane is chosen | For |
|------|------------------------|-----|
| **Stroke rate** (default) | The comfort range is split into one band per lane, easy on the left, brisk on the right | Playing hands-free on a real rower |
| **Manual** | Arrow keys, tapping a side of the screen, or a controller | Demo play, or a helper steering |
| **Autopilot** | The boat picks the best lane itself | Beginners and accessibility |

A hand always wins: arrow keys, a tap, a controller or a presentation clicker move the boat in every steering mode, and hold the lane for 12 seconds.

With a real rower, about 15 seconds of rowing teach the game the player's usual rate. That becomes the middle lane, with 5 spm to either side, for the rest of the session.

Bands have 0.6 spm of hysteresis so the boat does not flicker between lanes. With stroke-rate steering, five lanes fall back to three when the comfort range is too narrow for bands of at least 2 spm.

## Moments
| Moment | What to do | Points |
|--------|-----------|--------|
| **Glint** | Pass through a floating light in its lane | 100 |
| **Current** | Stay in a glowing lane; a cadence band may be shown | up to 300 |
| **Rhythm gate** | Keep strokes even over a stretch, in any lane | up to 300 |
| **Checkpoint** | Reach it, any lane | 150, never missed |
| **Obstacle** (optional) | Be in another lane | 0; a bump lowers Flow one step |

Flow is a multiplier from x1 to x3. It rises one step for every four moments done well and drops one step on a miss. It never resets to zero and **does not fall while the player rests**.

Accuracy is points earned before Flow, divided by points offered so far. Stars: 1 for reaching the end, 2 at 60 %, 3 at 85 %.

## Fairness and comfort
- Course length is `minutes x comfortable speed`, so a gentle rower and a strong rower get the same time and the same number of moments.
- All cadence targets lie inside the player's comfort range. Neighbouring targets are at most one lane apart in stroke-rate steering, with at least the difficulty's lead time between them (Gentle 16 s, Steady 12 s, Lively 9 s).
- Stopping to rest lets the boat glide to a halt. The course waits. Nothing is lost.
- If the machine sends no stroke rate, cadence moments are scored on lane alone.

## Modes
- **Lane Challenge**: 3 or 5 lanes, difficulty, length, world, obstacles on or off.
- **Campaign**: 10 worlds x 4 missions: a voyage, a collecting trip, a rhythm trip and a full crossing. Finishing any two missions opens the next world. Leaving early keeps the last checkpoint.
- **Deep Dive** and **Sky Glide**: the Lane Challenge, exploration or recovery rules in a submarine or a glider. Realms change the picture and the words, never the mechanics.
- **Lantern Quest**: a single-player story in the manner of an online role-playing game: 10 quests in 3 chapters over river, sea and sky, 3 roles with one small help each, up to 2 companions who travel alongside and talk, and a harbour town rebuilt with collected lights. No combat, no shop, nothing to lose; finishing always completes a quest.
- **Free Exploration**: endless water, no score, no timer shown.
- **Ghost Race**: your own earlier session as a translucent boat, matched on distance over active time.
- **Skill Challenges**: steady cadence, smooth pacing, even strokes, comfortable intervals, explorer, first strokes (technique tips).
- **Recovery**: endless, slow, minimal display.

## Coach
A voice, never music. **Talks and cues** gives a 15 to 25 second talk about 40 seconds in and then every three and a half minutes, plus short cues at the start, checkpoints, flow, the last stretch and the finish. **Short cues** drops the talks. At least 18 seconds of quiet separate cues. Recovery and Exploration use only calm lines. Every line is also a caption, other sounds dip while it speaks, and pausing silences it. The rush of wind and water rises with speed and Flow.

## Progression
XP for a session = participation (10 per active minute, first 20 minutes) + skill (up to 100, from accuracy) + exploration (10 per checkpoint, 2 per glint, up to 80) + 100 for a mission's first completion.
Participation XP stops after 45 active minutes in one day, and the results screen says so kindly. No XP depends on heart rate, power, speed or calories. There are no streaks.
XP from level L to L+1 is `120 + 6 x (L - 1)`. Level 100 needs 40,986 XP in total.

## Tone
Fictional places, no characters to objectify, no violence, no rituals or deities, no gambling. Buildings are homes, towers, bridges and boathouses.
