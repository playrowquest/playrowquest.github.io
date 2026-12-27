import { Anchor, AudioWaveform, Flag, Lightbulb, Waves, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { RELEASES, VERSION } from '../../content/releases'
import { Button, Page, Panel } from '../components/kit'
import { go } from '../context'

const MOMENTS: [LucideIcon, string, string][] = [
  [Lightbulb, 'Lights', 'Pass through them in their lane to collect them.'],
  [Waves, 'Current', 'A glowing lane. Stay in it until it ends.'],
  [AudioWaveform, 'Rhythm gate', 'Any lane. Keep your strokes even between the posts.'],
  [Flag, 'Checkpoint', 'Saves your place in a mission. You cannot miss it.'],
  [Anchor, 'Obstacle', 'Be in another lane. A bump only slows you for a moment.'],
]
const MODES = [
  ['Adventure Campaign', 'Ten worlds with four missions each. Finish any two missions to open the next world.'],
  ['Lantern Quest', 'A story for one player. Pick a role, take up to two companions, and spend the lights you gather on a harbour town. Finishing always completes a quest; its goal adds a gift.'],
  ['Deep Dive', 'The same steering in a submarine, along a reef or through a sunken city.'],
  ['Sky Glide', 'The same steering in a glider, between floating islands.'],
  ['Lane Challenge', 'Pick a world, a length and a tempo, and play for points.'],
  ['Free Exploration', 'Endless water with no timer and no score.'],
  ['Ghost Race', 'Row beside one of your earlier sessions.'],
  ['Skill Challenges', 'Short rows that practise one thing, including First Strokes for beginners.'],
  ['Recovery', 'Gentle and quiet, with nothing to chase.'],
]
const FIXES: [string, ReactNode][] = [
  ['My rower is not in the list', <>Pull the handle until its monitor lights up. Close the maker’s app on every phone and tablet. Then open the Device Lab and turn on “Show every Bluetooth device”.</>],
  ['It finds the rower but will not connect', <>Keep pulling the handle while RowQuest tries. If it still fails, take the batteries out of the monitor for ten seconds, or replace them.</>],
  ['The boat does not change lanes', <>Change your rhythm by about three strokes a minute and hold it for three or four strokes. Pulling harder does not steer. The arrow keys always work.</>],
  ['The picture stutters', <>Plug the laptop in, close other programs, and choose Light graphics under Comfort and access.</>],
  ['I hear nothing', <>Check the volume of the device, then press “Hear the coach” under Sound. On an iPad, also check silent mode.</>],
  ['A number says “Not available”', <>Your rower does not send it. RowQuest never makes up a reading.</>],
]
const CONTROLS = [['Change lane', '← → or A D, or a clicker', 'Tap a side of the water', 'D-pad or stick'], ['Pause, resume', 'Space, P or Esc', 'Pause button', 'Start'], ['Sound on, off', 'M', 'Speaker button', ''], ['Demo rower: slower, quicker', '↓ ↑', '− + buttons', 'D-pad down, up']]
const TOPICS = [['start', 'Start'], ['steer', 'Steering'], ['water', 'On the water'], ['modes', 'Ways to play'], ['progress', 'Score and levels'], ['controls', 'Controls'], ['fix', 'Fix a problem'], ['care', 'Row safely']] as const

const Topic = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => <section id={`guide-${id}`} className="scroll-mt-20"><Panel title={title}>{children}</Panel></section>

export function Guide() {
  return (
    <Page title="Guide" intro="Everything you need to play, from the first connection to the last level." wide actions={<><Button onClick={() => go('making')}>How it’s made</Button><Button onClick={() => go('news')}>What’s new in {VERSION}</Button></>}>
      <nav aria-label="Topics" className="glass sticky top-2 z-10 mb-4 flex flex-wrap gap-1 p-1.5 max-sm:static">
        {TOPICS.map(([id, name]) => <Button key={id} look="quiet" className="px-3" onClick={() => document.getElementById(`guide-${id}`)?.scrollIntoView({ block: 'start' })}>{name}</Button>)}
      </nav>
      <div className="space-y-4">
        <Topic id="start" title="Start rowing">
          <ol className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {[
              ['Use the right browser', 'Chrome or Edge on a computer or Android. On an iPad, use a Bluetooth browser such as Bluefy.'],
              ['Free the rower', 'Close the maker’s own app on every device. A rower talks to one thing at a time.'],
              ['Wake it up', 'Pull the handle a few times until the monitor lights up. There is no Bluetooth button on most rowers.'],
              ['Connect', 'Choose Connect rower, then pick your machine. A Merach Q1S is called MRK-CRYDN and four characters.'],
              ['Choose a mode', 'First Strokes, under Skill Challenges, is a good beginning.'],
              ['Take a stroke', 'The game starts by itself.'],
            ].map(([t, d], i) => <li key={t} className="flex gap-3"><span aria-hidden className="figures grid size-10 shrink-0 place-items-center rounded-full bg-sun text-xl font-bold text-deep">{i + 1}</span><span><span className="block font-medium">{t}</span><span className="text-mist">{d}</span></span></li>)}
          </ol>
          <p className="mt-4 text-mist">No rower nearby? Choose “Play with the demo rower”. It behaves like a real one and everything in the game works.</p>
        </Topic>

        <Topic id="steer" title="Steering with your strokes">
          <div role="img" aria-label="Three lanes: slower strokes on the left, your normal rhythm in the middle, quicker strokes on the right" className="grid grid-cols-3 gap-2 text-center">
            {[['←', 'Slower strokes', 'Left lane'], ['•', 'Your normal rhythm', 'Middle lane'], ['→', 'Quicker strokes', 'Right lane']].map(([arrow, what, where], i) => <div key={where} className={`rounded-xl border-2 px-2 py-4 ${i === 1 ? 'border-sun bg-sun/15' : 'border-(--line) bg-deep/50'}`}><span className="block text-4xl leading-none">{arrow}</span><span className="mt-2 block font-display text-xl font-semibold leading-tight sm:text-2xl">{what}</span><span className="text-mist">{where}</span></div>)}
          </div>
          <ul className="mt-4 list-disc space-y-1.5 pl-5">
            <li>Row normally for about 15 seconds. RowQuest learns your rhythm and makes it the middle lane.</li>
            <li>Change by about three strokes a minute and hold it. The boat follows after three or four strokes.</li>
            <li>How hard you pull does not steer. Only how often you stroke does.</li>
            <li>By hand works at any time and holds the lane for 12 seconds. A presentation clicker on the handle can do it too.</li>
            <li>Prefer not to steer? Set Steering to Autopilot, or to By hand.</li>
          </ul>
        </Topic>

        <Topic id="water" title="What you meet on the water">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{MOMENTS.map(([Icon, name, what]) => <li key={name} className="flex gap-3"><Icon aria-hidden size={26} className="mt-0.5 shrink-0 text-sun" /><span><span className="block font-medium">{name}</span><span className="text-mist">{what}</span></span></li>)}</ul>
          <p className="mt-4">The card at the top always says what is next and what to do. Stop rowing whenever you like: the course waits, and you lose nothing.</p>
        </Topic>

        <Topic id="modes" title="Ways to play">
          <dl className="grid gap-x-8 gap-y-3 md:grid-cols-2">{MODES.map(([name, what]) => <div key={name}><dt className="font-medium">{name}</dt><dd className="text-mist">{what}</dd></div>)}</dl>
          <p className="mt-4">Every world comes in two looks, <b>Natural</b> and <b>Neon</b>. Switch when you choose a world, or from the pause menu.</p>
        </Topic>

        <Topic id="progress" title="Score, stars and levels">
          <ul className="list-disc space-y-1.5 pl-5">
            <li><b>Flow</b> multiplies your points up to three times. It grows as you do things well, and it does not fall while you rest.</li>
            <li><b>Stars</b> show accuracy: one for finishing, two from 60 %, three from 85 %.</li>
            <li><b>XP</b> comes from taking part, skill and exploring, never from speed, power, heart rate or calories. It takes you from level 1 to 100.</li>
            <li>Time-based XP stops after 45 minutes a day, and there are no streaks. Rest days cost nothing.</li>
            <li>Make your <b>avatar</b> from the menu. Every look is free.</li>
            <li>Levels and finished worlds unlock boats, paint, wakes and pennants in the <b>Boathouse</b>.</li>
            <li>Progress stays in this browser. Make a <b>backup</b> under Data and privacy to keep it safe or move it.</li>
          </ul>
        </Topic>

        <Topic id="controls" title="Controls">
          <div className="overflow-auto"><table className="w-full min-w-[34rem] text-left"><thead><tr className="text-mist"><th className="py-2 pr-4 font-normal">Action</th><th className="pr-4 font-normal">Keyboard</th><th className="pr-4 font-normal">Touch</th><th className="font-normal">Controller</th></tr></thead><tbody>{CONTROLS.map(r => <tr key={r[0]} className="border-t border-(--line)">{r.map((c, i) => <td key={i} className="py-2.5 pr-4">{c}</td>)}</tr>)}</tbody></table></div>
        </Topic>

        <Topic id="fix" title="Fix a problem">
          <div>{FIXES.map(([q, a]) => <details key={q} className="border-t border-(--line) first:border-0"><summary className="min-h-11 cursor-pointer py-2.5 font-medium">{q}</summary><p className="max-w-2xl pb-3 text-mist">{a}</p></details>)}</div>
          <div className="mt-3 flex flex-wrap gap-2"><Button onClick={() => go('lab')}>Open the Device Lab</Button><Button onClick={() => go('access')}>Comfort and access</Button><Button onClick={() => go('sound')}>Sound</Button></div>
        </Topic>

        <Topic id="care" title="Row safely">
          <p className="max-w-2xl">Warm up gently and choose a comfort range you could hold while talking. Push with your legs, lean back a little, then pull with your arms, and return in the opposite order. Stop if you feel pain, dizzy or unwell, and ask a doctor before starting if you have a health condition. RowQuest is a game: its readings are not medical measurements.</p>
        </Topic>
      </div>
    </Page>
  )
}

export function News() {
  return (
    <Page title="What’s new" back="guide" intro={`You are playing version ${VERSION}.`} actions={<Button onClick={() => go('making')}>How it’s made</Button>}>
      <ol className="space-y-4">{RELEASES.map((r, i) => (
        <li key={r.version}><Panel>
          <div className="mb-2 flex flex-wrap items-baseline gap-x-4"><h2 className="text-3xl">{r.title}</h2><span className="figures text-2xl text-sun">{r.version}</span><time dateTime={r.date} className="text-mist">{new Date(`${r.date}T12:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</time>{i === 0 && <span className="rounded bg-zone/20 px-2 text-zone">Latest</span>}</div>
          <ul className="list-disc space-y-1.5 pl-5">{r.changes.map(c => <li key={c}>{c}</li>)}</ul>
        </Panel></li>
      ))}</ol>
    </Page>
  )
}
