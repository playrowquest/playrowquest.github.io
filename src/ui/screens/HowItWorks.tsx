import { ArrowDown, ArrowRight, ExternalLink } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { RELEASES } from '../../content/releases'
import { encodeRowerData, parseRowerData } from '../../domain/bluetooth/ftms'
import { toHex } from '../../domain/bluetooth/protocol'
import { FrameCorrector } from '../../domain/bluetooth/quirks'
import { clock } from '../../domain/format'
import { comfortAround, laneBand, laneForCadence } from '../../domain/game/cadence'
import { boatSpeed } from '../../domain/telemetry/hub'
import { Button, Page, Panel, Slider } from '../components/kit'
import { go } from '../context'

const SOURCE = 'https://github.com/playrowquest/playrowquest.github.io/blob/main/'
const Code = ({ file }: { file: string }) => <a href={SOURCE + file} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center gap-1.5 break-all font-mono text-[0.9em] text-zone underline underline-offset-4">{file}<ExternalLink aria-label="opens the code on GitHub" size={14} className="shrink-0" /></a>

/** Bytes of a Rower Data packet, in the order they are sent. */
const FIELDS = [['Which fields follow', 2, '#8fb8ff'], ['Stroke rate, doubled', 1, '#ffd166'], ['Strokes so far', 2, '#c79bff'], ['Distance in metres', 3, '#5fe0c8'], ['Pace', 2, '#ff8f70']] as const

function OneStroke() {
  const [rate, setRate] = useState(24)
  // Nothing on this panel is faked: these are the same functions the game calls while you row.
  const packet = encodeRowerData({ strokeRate: rate, strokeCount: 120, distance: 600, pace: Math.round(3000 / rate) })
  const { frame } = parseRowerData(packet), clean = new FrameCorrector('MRK-CRYDN-0000').apply(frame, 0)
  const comfort = comfortAround(24), lane = laneForCadence(clean.strokeRate!, 1, 3, comfort), speed = boatSpeed({ pace: { value: clean.pace!, source: 'measured' } }, true)
  const bytes = toHex(packet).split(' ')
  let at = 0
  const steps: { title: string; file: string; body: ReactNode }[] = [
    { title: '1. The rower sends bytes', file: 'src/infrastructure/bluetooth/webBluetoothLink.ts', body: <><p className="mb-2 flex flex-wrap gap-1.5">{FIELDS.flatMap(([name, n, color]) => bytes.slice(at, at += n).map((b, i) => <span key={name + i} title={name} className="figures rounded px-2 py-1 text-xl font-semibold text-deep" style={{ background: color }}>{b}</span>))}</p><ul className="flex flex-wrap gap-x-4 text-mist">{FIELDS.map(([name, , color]) => <li key={name} className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-sm" style={{ background: color }} />{name}</li>)}</ul></> },
    { title: '2. The parser turns bytes into numbers', file: 'src/domain/bluetooth/ftms.ts', body: <p><b className="figures text-2xl">{frame.strokeRate}</b> strokes a minute, <b className="figures text-2xl">{frame.distance}</b> m, pace <b className="figures text-2xl">{clock(frame.pace!)}</b></p> },
    { title: '3. Known faults are corrected', file: 'src/domain/bluetooth/quirks.ts', body: <p>The Merach Q1S claims to be twice as fast as it is. {clock(frame.pace!)} becomes <b className="figures text-2xl">{clock(clean.pace!)}</b>, which is <b className="figures text-2xl">{speed.toFixed(1)}</b> metres a second.</p> },
    { title: '4. The engine chooses a lane', file: 'src/domain/game/cadence.ts', body: <div className="grid grid-cols-3 gap-1.5 text-center">{[0, 1, 2].map(i => { const b = laneBand(i, 3, comfort); return <div key={i} className={`rounded-lg border-2 px-1 py-2 ${i === lane ? 'border-sun bg-sun/20' : 'border-(--line)'}`}><span className="block font-medium">{['Left', 'Middle', 'Right'][i]}{i === lane ? ' ✓' : ''}</span><span className="text-mist">{Math.round(b.low)} to {Math.round(b.high)}</span></div> })}</div> },
    { title: '5. The screen draws it', file: 'src/ui/scene/Stage.tsx', body: <div aria-hidden className="relative h-20 overflow-hidden rounded-lg bg-gradient-to-b from-[#2fb4c8] to-[#0c5a58]">{[1, 2].map(i => <span key={i} className="absolute inset-y-0 border-l-2 border-dashed border-white/40" style={{ left: `${i * 33.3}%` }} />)}<span className="absolute top-3 h-14 w-7 -translate-x-1/2 rounded-[50%_50%_45%_45%/70%_70%_30%_30%] bg-sun transition-[left] duration-700" style={{ left: `${16.6 + lane * 33.3}%` }} /></div> },
  ]
  return (
    <Panel title="Follow one stroke">
      <p className="mb-2 max-w-3xl text-lg">Move the slider and watch your stroke travel through the real code of the game. About once a second, your rower does exactly this.</p>
      <Slider label="Strokes a minute" min={18} max={30} value={rate} show={`${rate}`} onChange={setRate} />
      <ol className="mt-3 grid gap-2 lg:grid-cols-2">{steps.map((s, i) => <li key={s.title} className={`rounded-xl border border-(--line) bg-deep/50 p-4 ${i === 4 ? 'lg:col-span-2' : ''}`}><h3 className="mb-2 text-2xl">{s.title}</h3>{s.body}<p className="mt-2"><Code file={s.file} /></p></li>)}</ol>
    </Panel>
  )
}

const LAYERS = [
  { id: 'ui', name: 'Screens', folder: 'src/ui', color: '#ff8f70', job: 'Everything you see and press: menus, charts, the 3D world.', knows: 'It asks the application to do things. It never talks to Bluetooth itself.', files: ['src/ui/screens/Play.tsx', 'src/ui/scene/Stage.tsx', 'src/ui/components/charts.tsx'] },
  { id: 'infrastructure', name: 'Connections to the outside', folder: 'src/infrastructure', color: '#c79bff', job: 'Bluetooth, sound, and saving in the browser.', knows: 'Each one can be swapped. The demo rower simply takes the place of the real one.', files: ['src/infrastructure/bluetooth/webBluetoothLink.ts', 'src/infrastructure/bluetooth/simulatedLink.ts', 'src/infrastructure/storage/indexedDb.ts'] },
  { id: 'application', name: 'Application', folder: 'src/application', color: '#8fb8ff', job: 'The conductor: connects a rower, runs a session, saves the result.', knows: 'It says what it needs from outside in one file, ports.ts, without knowing how it is done.', files: ['src/application/sessionController.ts', 'src/application/deviceConnection.ts', 'src/application/ports.ts'] },
  { id: 'domain', name: 'Rules', folder: 'src/domain', color: '#5fe0c8', job: 'The heart: reading packets, choosing lanes, scoring, levels.', knows: 'It knows nothing about screens or browsers, so tests can check it in a second.', files: ['src/domain/game/engine.ts', 'src/domain/game/course.ts', 'src/domain/progression/xp.ts'] },
  { id: 'content', name: 'Content', folder: 'src/content', color: '#ffd166', job: 'Worlds, missions, quests, boats and the coach’s words, written as plain lists.', knows: 'The easiest place to make a change.', files: ['src/content/worlds.ts', 'src/content/quests.ts', 'src/content/cosmetics.ts'] },
]
function Layers() {
  const [picked, setPicked] = useState('domain'), l = LAYERS.find(x => x.id === picked)!
  return (
    <Panel title="The architecture">
      <p className="mb-4 max-w-3xl text-lg">The code is built in layers, like a building. A layer may only use the ones below it. That is why a new world cannot break Bluetooth, and why the submarine needed no new rules. Choose a layer to look inside.</p>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div role="group" aria-label="Layers, from the outside to the core">
          <div className="grid grid-cols-2 gap-2">{LAYERS.slice(0, 2).map(x => <Layer key={x.id} l={x} on={picked === x.id} pick={setPicked} />)}</div>
          {LAYERS.slice(2).map(x => <div key={x.id}><p aria-hidden className="flex items-center justify-center gap-1 py-0.5 text-mist"><ArrowDown size={18} />uses</p><Layer l={x} on={picked === x.id} pick={setPicked} /></div>)}
          <p className="mt-3 text-mist"><Code file="src/main.tsx" /> plugs all the layers together when the page opens.</p>
        </div>
        <div aria-live="polite" className="rounded-2xl border-2 p-5" style={{ borderColor: l.color }}><h3 className="text-3xl">{l.name}</h3><p className="mt-1 text-lg">{l.job}</p><p className="mt-2 text-mist">{l.knows}</p><p className="mb-1 mt-4 font-medium">Good files to read first</p><ul>{l.files.map(f => <li key={f}><Code file={f} /></li>)}</ul></div>
      </div>
      <p className="mt-4 text-mist">A test fails if any file breaks the rule: <Code file="tests/unit/architecture.test.ts" /></p>
    </Panel>
  )
}
const Layer = ({ l, on, pick }: { l: (typeof LAYERS)[number]; on: boolean; pick: (id: string) => void }) => (
  <button type="button" aria-pressed={on} onClick={() => pick(l.id)} className={`min-h-16 w-full rounded-xl border-l-8 px-4 py-2 text-left ${on ? 'bg-white/20' : 'bg-white/5 hover:bg-white/10'}`} style={{ borderColor: l.color }}><span className="block font-display text-xl font-semibold leading-tight">{l.name}</span><span className="break-all font-mono text-sm text-mist">{l.folder}</span></button>
)

const Arrow = ({ label }: { label: string }) => <span className="flex flex-col items-center px-1 text-center text-sm leading-tight text-mist sm:flex-row sm:gap-1"><span className="sm:max-w-24">{label}</span><ArrowRight aria-hidden size={20} className="rotate-90 sm:rotate-0" /></span>
const State = ({ name, what }: { name: string; what: string }) => <span className="rounded-2xl border border-(--line) bg-deep/60 px-4 py-2 text-center"><span className="block font-display text-2xl font-semibold">{name}</span><span className="text-mist">{what}</span></span>

const PARTS: [string, string, string][] = [
  ['The 3D worlds', 'No pictures were downloaded. Code builds every tree, house and island from simple shapes, then plants them by a rule, so the same place always looks the same.', 'src/ui/scene/kit.ts'],
  ['Neon', 'The same shapes, painted another way: dark faces, and light only on the edges that matter.', 'src/ui/scene/neon.ts'],
  ['The courses', 'A number called a seed decides where lights and currents go. The same seed always gives the same course, so a checkpoint means the same place.', 'src/domain/game/course.ts'],
  ['Water, wind and birds', 'Not recordings. The game shapes random noise until it sounds like water, and lets it wander so that it never becomes a beat.', 'src/infrastructure/audio/ambient.ts'],
  ['The coach', 'The words are written in a list, and an open voice model recorded each one ahead of time.', 'src/content/coach.ts'],
  ['Your progress', 'Kept in a small database inside your browser. There is no server, so nobody else can see it.', 'src/infrastructure/storage/indexedDb.ts'],
]
const WORDS = [
  ['TypeScript', 'The language. It is JavaScript that checks for mistakes before the game runs.'], ['React', 'Builds the screens out of small reusable pieces.'], ['Three.js', 'Draws the 3D world on the graphics card.'],
  ['Test', 'A small program that checks another. One gave the parser 40,000 junk packets.'], ['Repository', 'The folder with all the code and its whole history, on GitHub.'], ['Commit', 'One saved step in that history, with a note about why.'], ['Deploy', 'Putting a new version online.'],
]
const LESSONS = [
  ['The first connection was refused', 'Rowers fall asleep. RowQuest now tries five times while you pull the handle.'],
  ['The boat would not change lanes', 'A real row showed that the lanes did not fit the player. Now the game learns your rhythm first.'],
  ['The knob could not steer', 'A guided test on a real rower proved that the machine never sends it. That saved building something that could not work.'],
  ['The coach sounded like a robot', 'The voice of the device was replaced by natural recordings.'],
]

export function HowItWorks() {
  return (
    <Page title="How it’s made" back="news" intro="Look behind the water. Move things, open the code, and make your first change." wide>
      <div className="space-y-4">
        <OneStroke />
        <Layers />
        <Panel title="The life of a row">
          <p className="mb-4 max-w-3xl text-lg">While you play, the engine is always in exactly one of these states. Rules like “nothing is lost when the rower disconnects” are easy to keep when there are so few.</p>
          <div className="flex flex-col items-center gap-2 sm:flex-row sm:flex-wrap sm:justify-center"><State name="Ready" what="waiting for you" /><Arrow label="first stroke" /><State name="Rowing" what="time and distance count" /><Arrow label="end of course" /><State name="Finished" what="XP, badges, saving" /></div>
          <div className="mt-3 flex flex-col items-center gap-2 sm:flex-row sm:justify-center"><State name="Paused" what="nothing moves, nothing is lost" /><span className="max-w-md text-center text-mist sm:text-left">Rowing pauses when you press pause, leave the page or lose the connection, and carries on when you resume.</span></div>
          <p className="mt-4"><Code file="src/domain/game/engine.ts" /></p>
        </Panel>
        <Panel title="What it is made of"><ul className="grid gap-x-8 gap-y-5 md:grid-cols-2 lg:grid-cols-3">{PARTS.map(([name, how, file]) => <li key={name}><h3 className="text-2xl">{name}</h3><p className="text-mist">{how}</p><Code file={file} /></li>)}</ul></Panel>
        <Panel title="Make your first change">
          <p className="mb-3 max-w-3xl text-lg">Add your own colour to the Boathouse. You need the project folder, a text editor such as VS Code, and about ten minutes.</p>
          <ol className="max-w-3xl list-decimal space-y-3 pl-6">
            <li>Open PowerShell in the project folder and start the game: <Snippet>npm run dev</Snippet> Open the address it shows.</li>
            <li>Open <Code file="src/content/cosmetics.ts" /> and find the line with <code>paint-oak</code>.</li>
            <li>Add a new line under it, with a name and colours you like: <Snippet>{"{ id: 'paint-mine', slot: 'paint', name: 'My Blue', unlock: { level: 1 }, color: '#2f7fd6', trim: '#ffffff' },"}</Snippet></li>
            <li>Save. The game updates by itself. Go to Boathouse, then Paint, and choose it.</li>
            <li>Check that nothing broke: <Snippet>npm test</Snippet></li>
          </ol>
          <p className="mt-4 max-w-3xl text-mist">What happened? You changed content. The rules saw one more paint, the screen showed it, and neither needed a new line of code. That is what the layers are for.</p>
        </Panel>
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="What real rowing taught us"><p className="mb-3 text-mist">Its creator decided what RowQuest should be and tried it on a real machine. An AI assistant wrote the code. These came from that testing.</p><dl className="space-y-3">{LESSONS.map(([t, d]) => <div key={t}><dt className="font-medium">{t}</dt><dd className="text-mist">{d}</dd></div>)}</dl></Panel>
          <Panel title="Words worth knowing"><dl className="space-y-3">{WORDS.map(([t, d]) => <div key={t}><dt className="font-medium">{t}</dt><dd className="text-mist">{d}</dd></div>)}</dl></Panel>
        </div>
        <Panel title="From the first version to this one"><ol className="flex flex-wrap items-center gap-x-2 gap-y-2">{[...RELEASES].reverse().map((r, i) => <li key={r.version} className="flex items-center gap-2">{i > 0 && <ArrowRight aria-hidden size={18} className="text-mist" />}<span className="rounded-xl border border-(--line) px-3 py-1.5"><b className="figures text-xl text-sun">{r.version.replace(/\.0$/, '')}</b> {r.title}</span></li>)}</ol><Button className="mt-4" onClick={() => go('news')}>Read the release notes</Button></Panel>
      </div>
    </Page>
  )
}
const Snippet = ({ children }: { children: string }) => <code className="my-1.5 block whitespace-pre-wrap break-words rounded-lg border border-(--line) bg-black/50 px-3 py-2 text-sm">{children}</code>
