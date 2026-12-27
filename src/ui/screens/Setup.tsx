import { Check, ChevronRight, CloudFog, CloudRain, CloudSun, Leaf, Lock, Moon, Play as PlayIcon, Snowflake, Sparkles, Sun, Sunrise, Sunset, Waves, Wind, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import type { Choice } from '../../application/plan'
import { missionsOf } from '../../content/missions'
import { SKILLS } from '../../content/skills'
import { worldById, WORLDS, type Time, type Weather } from '../../content/worlds'
import { clock, metres } from '../../domain/format'
import { lanesForSteering } from '../../domain/game/cadence'
import { canVisit, completedIn, isMissionOpen, isWorldOpen } from '../../domain/progression/profile'
import { Button, Choices, Page, Panel, Stars, Toggle } from '../components/kit'
import { Landscape } from '../components/Landscape'
import { go, useApp, useAppState, useProfile } from '../context'

export function useStart() {
  const app = useApp()
  return (choice: Choice) => { app.prepare(choice); go('play') }
}
export const TIME_ICON: Record<Time, LucideIcon> = { dawn: Sunrise, day: Sun, sunset: Sunset, night: Moon }
export const WEATHER_ICON: Record<Weather, LucideIcon> = { clear: CloudSun, mist: CloudFog, rain: CloudRain, snow: Snowflake, petals: Leaf, leaves: Leaf, fireflies: Sparkles, dust: Wind, bubbles: Waves }
const WEATHER_NAME: Record<Weather, string> = { clear: 'Clear', mist: 'Mist', rain: 'Rain', snow: 'Snow', petals: 'Petals', leaves: 'Leaves', fireflies: 'Fireflies', dust: 'Warm wind', bubbles: 'Bubbles' }
const TIME_NAME: Record<Time, string> = { dawn: 'Dawn', day: 'Day', sunset: 'Sunset', night: 'Night' }

const COPY = {
  lane: { title: 'Lane Challenge', intro: 'Lights and currents appear in different lanes. Your stroke rate, not your strength, takes you there.' },
  explore: { title: 'Free Exploration', intro: 'Endless water. No timer, no score. Stop when you like.' },
  recovery: { title: 'Recovery', intro: 'Nothing to chase. Move gently, breathe, and leave whenever you want.' },
}
export function Worlds({ kind }: { kind: 'lane' | 'explore' | 'recovery' }) {
  const profile = useProfile()!, start = useStart(), play = useAppState(s => s.settings.play)
  const [picked, setPicked] = useState(WORLDS[0]!.id), [time, setTime] = useState<Time>(kind === 'recovery' ? 'dawn' : 'day'), [weather, setWeather] = useState<Weather>(kind === 'recovery' ? 'mist' : 'clear')
  const launch = <Button look="primary" big className="w-full shadow-lg" onClick={() => start(kind === 'lane' ? { kind, worldId: picked } : { kind, worldId: picked, time, weather })}><PlayIcon aria-hidden size={20} />{kind === 'lane' ? `Row for about ${play.minutes} min` : `Set out: ${worldById(picked).name}`}</Button>
  return (
    <Page {...COPY[kind]} wide>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {WORLDS.map(w => {
            const open = canVisit(profile, w.id), on = picked === w.id
            return (
              <li key={w.id}><button type="button" disabled={!open} aria-pressed={on} onClick={() => setPicked(w.id)} className={`relative block w-full overflow-hidden rounded-2xl border-2 text-left transition-colors ${on ? 'border-sun' : 'border-transparent hover:border-white/40'}`}>
                <Landscape world={w} className={`aspect-[5/4] w-full ${open ? '' : 'opacity-35 grayscale'}`} />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-deep/90 to-transparent px-3 pb-2.5 pt-8"><span className="flex items-center gap-2 font-display text-xl font-semibold leading-tight">{!open && <Lock aria-hidden size={17} />}{on && <Check aria-hidden size={18} className="text-sun" />}{w.name}</span>{!open && <span className="text-mist">Opens in the campaign</span>}</span>
              </button></li>
            )
          })}
        </ul>
        <Panel className="lg:sticky lg:top-4" title={worldById(picked).name}>
          <p className="mb-2 text-mist">{worldById(picked).tagline}</p>
          <LookChoice />
          {kind === 'lane' ? <PlayOptions /> : <>
            <Choices label="Time of day" value={time} onChange={setTime} options={(Object.keys(TIME_NAME) as Time[]).map(value => ({ value, name: TIME_NAME[value] }))} />
            <Choices label="Weather" value={weather} onChange={setWeather} options={(['clear', 'mist', 'rain', 'snow', 'fireflies'] as Weather[]).map(value => ({ value, name: WEATHER_NAME[value] }))} />
          </>}
          <div className="mt-3 max-lg:hidden">{launch}</div>
        </Panel>
      </div>
      <div className="sticky bottom-3 z-10 mt-4 lg:hidden">{launch}</div>
    </Page>
  )
}

export function PlayOptions() {
  const app = useApp(), play = useAppState(s => s.settings.play), profile = useProfile()!
  const set = (patch: Partial<typeof play>) => app.change(s => ({ ...s, play: { ...s.play, ...patch } }))
  const narrow = play.lanes === 5 && lanesForSteering(5, play.steering === 'cadence', profile.comfort) === 3
  return <>
    <SteeringChoice />
    <Choices label="Length" value={play.minutes} onChange={minutes => set({ minutes })} options={[3, 5, 10, 15, 20].map(value => ({ value, name: `${value} min` }))} />
    <Choices label="Tempo of the course" value={play.difficulty} onChange={difficulty => set({ difficulty })} options={[{ value: 'gentle', name: 'Gentle' }, { value: 'steady', name: 'Steady' }, { value: 'lively', name: 'Lively' }]} hint="Changes how soon the next moment comes, not how hard you row." />
    <Choices label="Lanes" value={play.lanes} onChange={lanes => set({ lanes })} options={[{ value: 3, name: '3' }, { value: 5, name: '5' }]} {...(narrow ? { hint: 'Your comfort range is a little narrow for five lanes, so three will be used.' } : {})} />
    <Toggle label="Obstacles" hint="A bump only slows you for a moment." checked={play.obstacles} onChange={obstacles => set({ obstacles })} />
  </>
}
export function LookChoice() {
  const app = useApp(), look = useAppState(s => s.settings.play.look)
  return <Choices label="Look" value={look} onChange={v => app.change(s => ({ ...s, play: { ...s.play, look: v } }))} options={[{ value: 'natural', name: 'Natural' }, { value: 'neon', name: 'Neon' }]} {...(look === 'neon' ? { hint: 'Glowing outlines on dark water. Every world has its own colours, and it is always night.' } : {})} />
}
export function SteeringChoice() {
  const app = useApp(), steering = useAppState(s => s.settings.play.steering)
  const hint = { cadence: 'Slower strokes drift left, quicker strokes drift right. Your hands never leave the handle.', manual: 'Arrow keys, a tap on either side, or a controller.', auto: 'The boat finds the lane. You just row.' }[steering]
  return <Choices label="Steering" value={steering} hint={hint} onChange={v => app.change(s => ({ ...s, play: { ...s.play, steering: v } }))} options={[{ value: 'cadence', name: 'Stroke rate' }, { value: 'manual', name: 'By hand' }, { value: 'auto', name: 'Autopilot' }]} />
}

export function Campaign() {
  const p = useProfile()!
  const spots = [[12, 88], [35, 80], [62, 86], [86, 74], [66, 61], [38, 57], [14, 45], [36, 31], [64, 36], [86, 17]] as const
  // A smooth curve through every stop.
  const path = spots.map(([x, y], i) => {
    if (!i) return `M${x} ${y}`
    const p0 = spots[i - 2] ?? spots[0], p1 = spots[i - 1]!, p3 = spots[i + 1] ?? spots[i]!, k = 0.2
    return `C${p1[0] + (x - p0[0]) * k} ${p1[1] + (y - p0[1]) * k} ${x - (p3[0] - p1[0]) * k} ${y - (p3[1] - p1[1]) * k} ${x} ${y}`
  }).join('')
  const openCount = WORLDS.filter(w => isWorldOpen(p, w.id)).length
  return (
    <Page title="Adventure Campaign" intro="Finish any two missions in a world and the river opens to the next." wide>
      <div className="relative hidden aspect-[16/10] overflow-hidden rounded-3xl border border-(--line) bg-[#e9d9b0] md:block">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <path d="M0 70Q20 58 42 70T100 62V100H0Z" fill="#a9c98a" /><path d="M0 30Q30 20 55 32T100 24V52Q70 60 50 48T0 58Z" fill="#cfd8a0" /><path d="M0 0H100V20Q70 10 50 18T0 14Z" fill="#dfe8e6" />
          <path d={path} fill="none" stroke="#f3e6bd" strokeWidth="6.4" strokeLinecap="round" /><path d={path} fill="none" stroke="#3f9fae" strokeWidth="4.8" strokeLinecap="round" /><path d={path} fill="none" stroke="#66bcc6" strokeWidth="2.2" strokeLinecap="round" />
          {[[22, 95], [47, 92], [74, 96], [92, 90], [6, 66], [28, 69], [50, 70], [80, 88], [90, 48], [76, 47], [24, 45], [50, 46]].map(([x, y], i) => <path key={i} d={`M${x} ${y}m-1.1 0l1.1-4 1.1 4zm2 .8l1-3.4 1 3.4z`} fill={i % 2 ? '#5f9a5c' : '#4c8a58'} />)}
          {[[16, 13], [24, 11], [48, 12], [58, 14], [70, 8], [4, 20]].map(([x, y], i) => <g key={i}><path d={`M${x! - 5} ${y! + 5}l5-10 5 10z`} fill="#a9bcc0" /><path d={`M${x! - 1.6} ${y! - 1.8}l1.6-3.2 1.6 3.2-1.6-1z`} fill="#fff" /></g>)}
        </svg>
        {WORLDS.map((w, i) => {
          const open = i < openCount, done = completedIn(p, w.id), [x, y] = spots[i]!
          return (
            <button key={w.id} type="button" disabled={!open} onClick={() => go(`world-${w.id}`)} className="group absolute w-36 -translate-x-1/2 -translate-y-1/2 text-center" style={{ left: `${x}%`, top: `${y}%` }}>
              <span className={`relative mx-auto block size-20 overflow-hidden rounded-full border-4 shadow-lg transition-transform group-hover:scale-105 ${i === openCount - 1 ? 'border-sun' : 'border-white'}`}><Landscape world={w} className={`h-full w-full ${open ? '' : 'opacity-60 grayscale'}`} />{!open && <span className="absolute inset-0 grid place-items-center bg-deep/45"><Lock aria-hidden size={22} /></span>}</span>
              <span className="mt-1 inline-block rounded-lg bg-deep/90 px-2 py-0.5 font-display text-lg font-semibold leading-tight">{w.name}<span className="block font-sans text-sm font-normal text-mist">{open ? `${done} of 4` : 'Not yet open'}</span></span>
            </button>
          )
        })}
      </div>
      <ol className="space-y-2.5 md:hidden">
        {WORLDS.map((w, i) => {
          const open = i < openCount
          return <li key={w.id}><button type="button" disabled={!open} onClick={() => go(`world-${w.id}`)} className="glass flex w-full items-center gap-4 overflow-hidden text-left"><Landscape world={w} className={`h-20 w-28 shrink-0 ${open ? '' : 'opacity-40 grayscale'}`} /><span className="mr-auto min-w-0 py-2"><span className="block font-display text-2xl font-semibold leading-tight">{w.name}</span><span className="text-mist">{open ? `${completedIn(p, w.id)} of 4 missions` : 'Not yet open'}</span></span>{open ? <ChevronRight aria-hidden className="mr-3 shrink-0" /> : <Lock aria-hidden size={20} className="mr-4 shrink-0" />}</button></li>
        })}
      </ol>
    </Page>
  )
}

export function Missions({ worldId }: { worldId: string }) {
  const p = useProfile()!, start = useStart(), world = worldById(worldId)
  const [steer, setSteer] = useState(false), { steering, look } = useAppState(s => s.settings.play)
  return (
    <Page title={world.name} back="campaign" wide>
      <div className="relative mb-4 overflow-hidden rounded-3xl"><Landscape world={world} className="h-44 w-full sm:h-64" /><p className="absolute bottom-4 left-5 rounded-lg bg-deep/80 px-3 py-1.5 text-lg">{world.tagline}</p></div>
      <ol className="grid gap-3 md:grid-cols-2">
        {missionsOf(world.id).map(m => {
          const open = isMissionOpen(p, m.id), progress = p.missions[m.id], T = TIME_ICON[m.time], W = WEATHER_ICON[m.weather], kept = progress?.checkpoint ?? 0
          return (
            <li key={m.id} className={`glass flex flex-col p-5 ${open ? '' : 'opacity-60'}`}>
              <div className="flex items-start justify-between gap-3"><h2 className="text-3xl">{m.name}</h2>{progress?.completions ? <Stars n={progress.stars} /> : !open && <Lock aria-label="Not yet open" size={20} />}</div>
              <p className="mt-1">{m.goal}</p>
              <p className="mb-4 mt-2 flex flex-wrap gap-x-4 gap-y-1 text-mist"><span>About {m.minutes} min</span><span className="inline-flex items-center gap-1.5"><T aria-hidden size={18} />{TIME_NAME[m.time]}</span><span className="inline-flex items-center gap-1.5"><W aria-hidden size={18} />{WEATHER_NAME[m.weather]}</span></p>
              <div className="mt-auto flex flex-wrap gap-2">
                <Button look="primary" disabled={!open} onClick={() => start({ kind: 'campaign', missionId: m.id })}><PlayIcon aria-hidden size={18} />{kept > 0 ? `Continue from ${Math.round(kept * 100)} %` : progress?.completions ? 'Row again' : 'Start'}</Button>
                {kept > 0 && <Button onClick={() => start({ kind: 'campaign', missionId: m.id, fromStart: true })}>From the start</Button>}
              </div>
            </li>
          )
        })}
      </ol>
      <div className="mt-4">{steer ? <Panel><SteeringChoice /><LookChoice /></Panel> : <Button look="quiet" onClick={() => setSteer(true)}>Steering: {{ cadence: 'stroke rate', manual: 'by hand', auto: 'autopilot' }[steering]}. Look: {look}. Change</Button>}</div>
    </Page>
  )
}

export function Skills() {
  const start = useStart(), sessions = useAppState(s => s.sessions)
  return (
    <Page title="Skill Challenges" intro="Short rows that each practise one thing. None of them is about going harder." wide>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SKILLS.map(s => {
          const best = sessions.filter(x => x.mode.skillId === s.id && x.completed).reduce((a, x) => Math.max(a, x.result.stars), 0)
          return <li key={s.id} className="glass flex flex-col overflow-hidden"><Landscape world={worldById(s.worldId)} className="h-28 w-full" /><div className="flex grow flex-col p-4"><div className="flex items-center justify-between"><h2 className="text-2xl">{s.name}</h2>{best > 0 && <Stars n={best} size={17} />}</div><p className="mb-4 mt-1 text-mist">{s.what} About {s.minutes} min.</p><Button className="mt-auto self-start" onClick={() => start({ kind: 'skill', skillId: s.id })}><PlayIcon aria-hidden size={18} />Start</Button></div></li>
        })}
      </ul>
    </Page>
  )
}

export function GhostRace() {
  const start = useStart(), sessions = useAppState(s => s.sessions).filter(s => s.samples.length > 30 && s.samples.at(-1)!.course - s.samples[0]!.course > 100)
  return (
    <Page title="Ghost Race" intro="Pick an earlier session. It rows beside you as a pale boat. Being ahead or behind changes nothing but the view.">
      {sessions.length === 0 ? <Panel><p className="mb-4 text-lg">There is no session to row beside yet. Any row longer than half a minute will appear here.</p><Button look="primary" onClick={() => go('worlds-lane')}>Start a Lane Challenge</Button></Panel> : (
        <ul className="space-y-2.5">{sessions.slice(0, 40).map(s => <li key={s.id} className="glass flex items-center gap-4 overflow-hidden pr-3"><Landscape world={worldById(s.mode.worldId)} className="h-20 w-24 shrink-0 max-xs:hidden" /><div className="mr-auto min-w-0 py-3 pl-1 max-xs:pl-4"><p className="truncate font-medium">{s.mode.label}</p><p className="text-mist">{new Date(s.startedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}, {clock(s.duration)}, {metres(s.samples.at(-1)!.course)}</p></div><Button look="primary" onClick={() => start({ kind: 'ghost', session: s })}>Race</Button></li>)}</ul>
      )}
    </Page>
  )
}
