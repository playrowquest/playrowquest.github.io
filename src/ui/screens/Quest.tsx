import { Check, Flag, Lamp, Lock, Play as PlayIcon, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { CHAPTERS, COMPANIONS, GOAL_WORDS, PLACES, QUESTS, ROLES } from '../../content/quests'
import { REALM_WORLDS } from '../../content/realms'
import { worldById } from '../../content/worlds'
import { companionsOf, isQuestOpen } from '../../domain/progression/profile'
import { Button, Choices, Page, Panel } from '../components/kit'
import { Landscape } from '../components/Landscape'
import { Portrait } from '../components/Portrait'
import { Town } from '../components/Town'
import { useApp, useAppState, useProfile } from '../context'
import { LookChoice, PlayOptions, useStart } from './Setup'

/** Lantern Quest: the harbour, the people in it, and the quests they ask for. */
export function QuestHub() {
  const app = useApp(), p = useProfile()!, q = p.quest, start = useStart(), [news, setNews] = useState('')
  const next = QUESTS.find(x => !(q.done[x.id] ?? 0)), friends = companionsOf(q)
  if (!q.role) return (
    <Page title="Lantern Quest" intro="A great storm put out the lamps of a harbour town and scattered their lights over river, sea and sky. Bring them home, one journey at a time." wide>
      <Town places={[]} className="mb-5 aspect-[900/380] max-h-[24rem] w-full rounded-3xl" />
      <h2 className="mb-3 text-3xl">Who will you be?</h2>
      <ul className="grid gap-3 md:grid-cols-3">{ROLES.map(r => <li key={r.id} className="glass flex flex-col p-5"><h3 className="text-3xl">{r.name}</h3><p className="mb-5 mt-1 text-lg text-mist">{r.what}</p><Button look="primary" big className="mt-auto" onClick={() => app.chooseRole(r.id)}>Be a {r.name}</Button></li>)}</ul>
      <p className="mt-4 text-mist">You can change this at any time.</p>
    </Page>
  )
  return (
    <Page title="Lantern Quest" wide actions={<span className="glass inline-flex min-h-11 items-center gap-2 px-4 text-lg"><Lamp aria-hidden size={20} className="text-sun" /><b className="figures text-2xl">{q.lights}</b> lights</span>}>
      <Town places={q.places} className="mb-4 aspect-[900/380] max-h-[28rem] w-full rounded-3xl" />
      {next && <Panel className="mb-4 !border-sun/70">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4"><div className="min-w-0 grow basis-80"><p className="text-mist">{next.giver} asks</p><h2 className="text-4xl">{next.title}</h2><p className="mt-1 max-w-2xl text-lg">“{next.story}”</p></div><Button look="primary" big onClick={() => start({ kind: 'quest', questId: next.id })}><PlayIcon aria-hidden size={20} />Set out</Button></div>
      </Panel>}
      {!next && <Panel className="mb-4"><h2 className="text-3xl">Every light is home</h2><p className="text-lg text-mist">The harbour shines again. Any quest can be travelled once more, and the lights still help to rebuild.</p></Panel>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-4">{CHAPTERS.map((c, i) => (
          <Panel key={c.name} title={c.name}><p className="mb-3 text-mist">{c.what}</p>
            <ul className="space-y-2">{QUESTS.filter(x => x.chapter === i).map(x => {
              const open = isQuestOpen(p, x.id), done = (q.done[x.id] ?? 0) > 0
              return <li key={x.id} className={`flex items-center gap-3 overflow-hidden rounded-xl border border-(--line) pr-3 ${open ? '' : 'opacity-50'}`}><Landscape world={worldById(x.worldId)} className={`h-16 w-20 shrink-0 ${open ? '' : 'grayscale'}`} /><div className="min-w-0 grow py-2"><p className="flex items-center gap-2 font-medium">{done && <Check aria-label="Done" size={18} className="shrink-0 text-zone" />}{x.title}</p><p className="text-mist">{x.goal.count} {GOAL_WORDS[x.goal.kind]}, about {x.minutes} min{q.goals.includes(x.id) ? ', goal reached' : ''}</p></div>{open ? <Button aria-label={`Set out: ${x.title}`} onClick={() => start({ kind: 'quest', questId: x.id })}>{done ? 'Again' : 'Go'}</Button> : <Lock aria-label="Not yet open" size={18} className="shrink-0" />}</li>
            })}</ul>
          </Panel>
        ))}</div>
        <div className="space-y-4">
          <Panel title="Rebuild the town"><p className="mb-3 text-mist">Use the lights you brought home.</p>
            {news && <p role="status" className="mb-3 rounded-xl bg-sun/15 px-4 py-3">{news}</p>}
            <ul className="space-y-2">{PLACES.map(x => { const done = q.places.includes(x.id); return <li key={x.id} className="flex items-center gap-3 rounded-xl border border-(--line) px-3 py-2"><div className="min-w-0 grow"><p className="font-medium">{x.name}</p><p className="text-mist">{done ? x.what : x.companion ? 'Someone lives here who might join you.' : 'Waiting for its lamps.'}</p></div>{done ? <Check aria-label="Restored" size={20} className="shrink-0 text-zone" /> : <Button className="shrink-0" disabled={q.lights < x.cost} aria-label={`Restore ${x.name} for ${x.cost} lights`} onClick={() => { if (app.rebuild(x.id)) setNews(x.what) }}><Lamp aria-hidden size={16} />{x.cost}</Button>}</li> })}</ul>
          </Panel>
          <Panel title="Travelling with you"><p className="mb-3 text-mist">Up to two companions come along and talk to you on the way.</p>
            <ul className="space-y-2">{COMPANIONS.map(c => { const here = friends.includes(c), on = q.party.includes(c.id); return <li key={c.id}><button type="button" disabled={!here} aria-pressed={on} onClick={() => app.toggleCompanion(c.id)} className={`flex min-h-14 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left ${on ? 'border-sun bg-sun/10' : 'border-(--line)'} ${here ? 'hover:bg-white/10' : 'opacity-50'}`}>{here ? <Portrait avatar={c.avatar} background={c.color} size={48} /> : <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-white/10 font-display text-xl font-bold">?</span>}<span className="min-w-0 grow"><span className="block font-medium">{here ? c.name : 'Someone you have not met'}</span><span className="block text-mist">{here ? c.what : 'Rebuild the town to meet them'}</span></span>{on && <Check aria-hidden size={18} className="shrink-0 text-sun" />}</button></li> })}</ul>
          </Panel>
          <Panel title="Your role"><Choices label="" value={q.role} onChange={r => app.chooseRole(r)} options={ROLES.map(r => ({ value: r.id, name: r.name }))} hint={ROLES.find(r => r.id === q.role)!.what} /><LookChoice /></Panel>
        </div>
      </div>
      <p className="mt-4 text-mist">Lantern Quest is a story for one player. Your companions are characters in the game.</p>
    </Page>
  )
}

const REALM = {
  deep: { title: 'Deep Dive', intro: 'Pilot a small submarine along the reef. Your strokes move its fins, and your rhythm steers it.', go: 'Dive in' },
  sky: { title: 'Sky Glide', intro: 'Fly between floating islands. The wings beat with your strokes, and your rhythm steers.', go: 'Take off' },
}
export function RealmPage({ realm }: { realm: 'deep' | 'sky' }) {
  const start = useStart(), play = useAppState(s => s.settings.play), worlds = REALM_WORLDS.filter(w => w.realm === realm), copy = REALM[realm]
  const [picked, setPicked] = useState(worlds[0]!.id), [how, setHow] = useState<'lane' | 'explore' | 'recovery'>('lane')
  const launch = <Button look="primary" big className="w-full shadow-lg" onClick={() => start({ kind: how, worldId: picked })}><PlayIcon aria-hidden size={20} />{copy.go}{how === 'lane' ? `: about ${play.minutes} min` : ''}</Button>
  return (
    <Page title={copy.title} intro={copy.intro} wide>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <ul className="grid gap-3 sm:grid-cols-2">{worlds.map(w => <li key={w.id}><button type="button" aria-pressed={picked === w.id} onClick={() => setPicked(w.id)} className={`relative block w-full overflow-hidden rounded-3xl border-2 text-left ${picked === w.id ? 'border-sun' : 'border-transparent hover:border-white/40'}`}><Landscape world={w} className="aspect-[4/3] w-full sm:aspect-[4/5]" /><span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-deep/90 to-transparent px-5 pb-4 pt-16"><span className="flex items-center gap-2 font-display text-3xl font-semibold">{picked === w.id && <Check aria-hidden size={22} className="text-sun" />}{w.name}</span><span className="text-lg">{w.tagline}</span></span></button></li>)}</ul>
        <Panel>
          <Choices label="How" value={how} onChange={setHow} options={[{ value: 'lane', name: 'Challenge' }, { value: 'explore', name: 'Just explore' }, { value: 'recovery', name: 'Recover' }]} hint={{ lane: 'Lights, lanes and points.', explore: 'No timer and no score.', recovery: 'Slow and quiet, with nothing to chase.' }[how]} />
          <LookChoice />{how === 'lane' && <PlayOptions />}<div className="mt-3 max-lg:hidden">{launch}</div>
        </Panel>
      </div>
      <div className="sticky bottom-3 z-10 mt-4 lg:hidden">{launch}</div>
    </Page>
  )
}

/** The current quest and how far along it is, shown while travelling. */
export const QuestTracker = ({ title, count, goal, words }: { title: string; count: number; goal: number; words: string }) => (
  <p className="glass inline-flex items-center gap-2 px-3 py-1.5 short:py-0.5" data-quest={count}>{count >= goal ? <Sparkles aria-hidden size={18} className="text-sun" /> : <Flag aria-hidden size={18} className="text-sun" />}<span className="font-medium max-sm:hidden">{title}:</span><b className="figures text-xl">{Math.min(count, goal)}/{goal}</b> {words}</p>
)
