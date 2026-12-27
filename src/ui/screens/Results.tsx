import { Compass, Download, Medal, Sailboat, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cosmeticById } from '../../content/cosmetics'
import { missionsOf } from '../../content/missions'
import { questById } from '../../content/quests'
import { worldById } from '../../content/worlds'
import { clock, metres } from '../../domain/format'
import { ACHIEVEMENTS } from '../../domain/progression/achievements'
import { isMissionOpen } from '../../domain/progression/profile'
import { levelFor } from '../../domain/progression/xp'
import { samplesToCsv, sessionsToJson } from '../../domain/sessions/export'
import type { Sample, Session } from '../../domain/sessions/types'
import { BarChart, LineChart, type Point } from '../components/charts'
import { Bar, Button, Choices, MetricCard, Page, Panel, Stars } from '../components/kit'
import { Landscape } from '../components/Landscape'
import { go, useApp, useAppState, useProfile } from '../context'
import { useStart } from './Setup'

/** Averages samples into at most `max` points. A stretch with no readings stays a gap. */
function thin(samples: Sample[], key: 'strokeRate' | 'pace' | 'power' | 'heartRate' | 'distance', max = 160): Point[] {
  const size = Math.max(1, Math.ceil(samples.length / max)), out: Point[] = []
  for (let i = 0; i < samples.length; i += size) {
    const part = samples.slice(i, i + size), v = part.map(s => s[key]).filter((x): x is number => x !== null)
    out.push({ x: part[0]!.t, y: v.length ? (key === 'distance' ? v.at(-1)! : v.reduce((a, b) => a + b, 0) / v.length) : null })
  }
  return out
}
const round = (v: number) => String(Math.round(v))

export function Results({ id, fresh }: { id: string; fresh: boolean }) {
  const app = useApp(), s = useAppState(st => st.sessions.find(x => x.id === id)), outcome = useAppState(st => (st.outcome?.sessionId === id ? st.outcome : null))
  const profile = useProfile()!, start = useStart(), choice = useAppState(st => st.choice)
  const [removing, setRemoving] = useState(false)
  if (!s) return <Page title="Session" back="history"><p className="text-lg">This session is not here any more.</p></Page>
  const level = levelFor(profile.xp), world = worldById(s.mode.worldId)
  const nextMission = s.mode.missionId && s.completed ? missionsOf(world.id)[missionsOf(world.id).findIndex(m => m.id === s.mode.missionId) + 1] : undefined
  const quest = s.mode.questId ? questById(s.mode.questId) : undefined
  const previous = s.result.score === null ? null : app.bestScore(s.mode, s.id)
  const t = s.totals, first = outcome?.rewards
  return (
    <Page title={fresh ? (s.completed ? 'Well rowed' : 'Good row') : s.mode.label} back={fresh ? 'menu' : 'history'} wide>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="relative min-h-60 overflow-hidden rounded-3xl"><Landscape world={world} className="absolute inset-0 h-full w-full" /><div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-deep to-transparent p-5 pt-16"><h2 className="text-3xl">{fresh ? s.mode.label : world.name}</h2><p className="text-lg">{new Date(s.startedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}, {s.device}</p>{s.result.accuracy !== null && <p className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-lg">{s.completed && <Stars n={s.result.stars} size={28} />}<span><b className="figures text-3xl">{Math.round(s.result.accuracy * 100)} %</b> accuracy</span><span><b className="figures text-3xl">{(s.result.score ?? 0).toLocaleString('en')}</b> points</span></p>}</div></div>
        {outcome ? (
          <Panel>
            <div className="mb-2 flex items-baseline justify-between"><span className="figures text-4xl font-semibold">Level {level.level}</span><span className="text-xl text-sun">+{outcome.award.total} XP</span></div>
            <Bar value={level.level === 100 ? 1 : level.into / level.needed} label="Progress to next level" />
            <dl className="my-4 grid grid-cols-[1fr_auto] gap-y-1">{([['Taking part', outcome.award.participation], ['Skill', outcome.award.skill], ['Exploring', outcome.award.exploration], ['First time on this mission', outcome.award.mission]] as const).filter(([, v]) => v > 0).map(([k, v]) => <div key={k} className="contents"><dt className="text-mist">{k}</dt><dd className="figures text-right text-xl">{v}</dd></div>)}</dl>
            {outcome.award.restSuggested && <p className="mb-3 rounded-xl bg-zone/15 px-4 py-3">That is plenty for one day. Time-based XP is done until tomorrow, so rest well.</p>}
            {quest && first?.quest && <div className="mb-3 rounded-xl bg-sun/15 px-4 py-3"><p className="text-lg font-medium">+{first.quest.lights} lights for the harbour{first.quest.goalMet ? ', with a gift for reaching the goal' : ''}</p>{s.completed && <p className="mt-1"><span className="text-mist">{quest.giver}:</span> “{quest.done}”</p>}</div>}
            <ul className="space-y-2">
              {previous !== null && (s.result.score ?? 0) > previous && <Reward icon={<Medal aria-hidden />} text="Your best score on this course" />}
              {first!.levelAfter > first!.levelBefore && <Reward icon={<Sailboat aria-hidden />} text={`You reached level ${first!.levelAfter}`} />}
              {first!.worlds.map(w => <Reward key={w} icon={<Compass aria-hidden />} text={`${worldById(w).name} is open`} />)}
              {first!.badges.map(b => <Reward key={b} icon={<Medal aria-hidden />} text={ACHIEVEMENTS.find(a => a.id === b)!.name} />)}
              {first!.cosmetics.map(c => <Reward key={c} icon={<Sailboat aria-hidden />} text={`New in the boathouse: ${cosmeticById(c)!.name}`} />)}
            </ul>
            <div className="mt-4 flex flex-wrap gap-2">
              {nextMission && isMissionOpen(profile, nextMission.id) && <Button look="primary" onClick={() => start({ kind: 'campaign', missionId: nextMission.id })}>Next: {nextMission.name}</Button>}
              {quest && <Button look="primary" onClick={() => go('quest')}>Back to the harbour</Button>}
              {choice && <Button look={nextMission || quest ? 'plain' : 'primary'} onClick={() => start(choice)}>{s.completed ? 'Row it again' : 'Carry on'}</Button>}
              <Button onClick={() => go('menu')}>Done</Button>
            </div>
          </Panel>
        ) : <Panel title="Notes"><Reflect s={s} /></Panel>}
      </div>
      {fresh && t.pace && t.pace.source !== 'simulated' && s.duration > 120 && Math.abs(t.pace.value / profile.comfortPace - 1) > 0.12 && (
        <Panel title="Make courses fit you" className="mt-4"><p className="mb-3 text-mist">You averaged {clock(t.pace.value)} per 500 m, and courses are laid out for {clock(profile.comfortPace)}. If today felt comfortable, use it, so a five-minute row takes about five minutes.</p><Button onClick={() => app.editProfile({ comfortPace: Math.min(330, Math.max(110, Math.round(t.pace!.value / 5) * 5)) })}>Use {clock(t.pace.value)}</Button></Panel>
      )}
      {fresh && <Panel title="How was it?" className="mt-4"><Reflect s={s} /></Panel>}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="glass flex min-h-28 flex-col justify-between p-4"><span className="text-mist">Time rowing</span><span className="figures text-4xl font-semibold">{clock(s.duration)}</span></div>
        <MetricCard metric="distance" reading={t.distance} /><MetricCard metric="strokeCount" reading={t.strokes} /><MetricCard metric="strokeRate" reading={t.strokeRate} label="Average stroke rate" />
        <MetricCard metric="averagePace" reading={t.pace} /><MetricCard metric="averagePower" reading={t.power} /><MetricCard metric="heartRate" reading={t.heartRate} label="Average heart rate" /><MetricCard metric="resistance" reading={t.resistance} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <LineChart title="Stroke rate" unit="spm" points={thin(s.samples, 'strokeRate')} formatX={clock} formatY={round} />
        <LineChart title="Pace" unit="per 500 m" points={thin(s.samples, 'pace')} formatX={clock} formatY={clock} time invert note="Higher on the chart is faster." />
        <LineChart title="Power" unit="W" points={thin(s.samples, 'power')} formatX={clock} formatY={round} {...(t.power?.source === 'estimated' ? { note: 'Estimated from pace. This machine does not send power.' } : {})} />
        <LineChart title="Heart rate" unit="bpm" points={thin(s.samples, 'heartRate')} formatX={clock} formatY={round} note="For your information only. Not a medical measurement." />
        <div className="lg:col-span-2"><LineChart title="Distance" unit="m" points={thin(s.samples, 'distance')} formatX={clock} formatY={round} fromZero /></div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => app.ports.platform.saveFile(`rowquest-${s.id.slice(0, 8)}.csv`, 'text/csv', samplesToCsv(s))}><Download aria-hidden size={18} />Second by second, CSV</Button>
        <Button onClick={() => app.ports.platform.saveFile(`rowquest-${s.id.slice(0, 8)}.json`, 'application/json', sessionsToJson([s], Date.now()))}><Download aria-hidden size={18} />JSON</Button>
        {removing ? <span className="flex flex-wrap items-center gap-2">Delete this session?<Button look="danger" onClick={() => void app.removeSession(s.id).then(() => go('history'))}>Delete</Button><Button onClick={() => setRemoving(false)}>Keep</Button></span> : <Button look="quiet" onClick={() => setRemoving(true)}><Trash2 aria-hidden size={18} />Delete</Button>}
      </div>
    </Page>
  )
}
const Reward = ({ icon, text }: { icon: React.ReactNode; text: string }) => <li className="flex items-center gap-3 rounded-xl bg-sun/15 px-4 py-2.5 text-lg font-medium"><span className="text-sun">{icon}</span>{text}</li>

function Reflect({ s }: { s: Session }) {
  const app = useApp()
  return <>
    <Choices label="How hard did it feel?" value={s.effort ?? 0} onChange={effort => app.editSession(s.id, { effort })} options={[{ value: 2, name: 'Very easy' }, { value: 4, name: 'Easy' }, { value: 5, name: 'Moderate' }, { value: 7, name: 'Hard' }, { value: 9, name: 'Very hard' }]} {...((s.effort ?? 0) >= 7 ? { hint: 'Consider an easy day or a Recovery row next.' } : {})} />
    <Choices label="How do you feel now?" value={s.recovery ?? ''} onChange={recovery => app.editSession(s.id, { recovery })} options={['Fresh', 'Fine', 'Tired', 'Sore'].map(v => ({ value: v, name: v }))} {...(s.recovery === 'Sore' || s.recovery === 'Tired' ? { hint: 'Rest is part of rowing. Your progress will wait.' } : {})} />
    <label className="mt-2 block font-medium" htmlFor={`note-${s.id}`}>Notes</label>
    <textarea id={`note-${s.id}`} defaultValue={s.notes} maxLength={1000} rows={3} onBlur={e => app.editSession(s.id, { notes: e.target.value })} className="mt-2 w-full rounded-xl border border-(--line) bg-deep/70 p-3" />
  </>
}

export function HistoryScreen() {
  const sessions = useAppState(s => s.sessions)
  return (
    <Page title="Workout history" actions={sessions.length > 0 && <Button onClick={() => go('analytics')}>Analytics</Button>}>
      {sessions.length === 0 ? <Panel><p className="mb-4 text-lg">Your rows will be listed here.</p><Button look="primary" onClick={() => go('campaign')}>Start the campaign</Button></Panel> : (
        <ul className="space-y-2.5">{sessions.slice(0, 200).map(s => (
          <li key={s.id}><button type="button" onClick={() => go(`session-${s.id}`)} className="glass flex w-full items-center gap-4 overflow-hidden pr-4 text-left hover:border-sun/60">
            <Landscape world={worldById(s.mode.worldId)} className="h-20 w-24 shrink-0" />
            <span className="mr-auto min-w-0 py-2"><span className="block truncate font-medium">{s.mode.label}</span><span className="text-mist">{new Date(s.startedAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}{s.result.accuracy !== null && s.completed ? '' : s.completed ? '' : ', stopped early'}</span></span>
            <span className="shrink-0 text-right"><span className="figures block text-2xl font-semibold">{clock(s.duration)}</span><span className="text-mist">{s.totals.distance ? metres(s.totals.distance.value) : 'No distance'}</span></span>
          </button></li>
        ))}</ul>
      )}
    </Page>
  )
}

const TRENDS = [
  { value: 'strokeRate', name: 'Stroke rate', unit: 'spm', f: round }, { value: 'pace', name: 'Pace', unit: 'per 500 m', f: clock }, { value: 'power', name: 'Power', unit: 'W', f: round },
  { value: 'heartRate', name: 'Heart rate', unit: 'bpm', f: round }, { value: 'distance', name: 'Distance', unit: 'm', f: round }, { value: 'accuracy', name: 'Accuracy', unit: '%', f: round },
] as const
export function Analytics() {
  const sessions = useAppState(s => s.sessions), p = useProfile()!
  const [trend, setTrend] = useState<(typeof TRENDS)[number]['value']>('accuracy'), [demo, setDemo] = useState(true), [now] = useState(() => Date.now())
  const hasDemo = sessions.some(s => s.sources.pace === 'simulated' || s.sources.strokeRate === 'simulated')
  const list = useMemo(() => sessions.filter(s => demo || !(s.sources.pace === 'simulated' || s.sources.strokeRate === 'simulated')).slice().reverse(), [sessions, demo])
  const weeks = useMemo(() => {
    const monday = new Date(now); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
    return Array.from({ length: 10 }, (_, i) => {
      const from = new Date(monday); from.setDate(from.getDate() - 7 * (9 - i)); const to = new Date(from); to.setDate(to.getDate() + 7)
      return { label: from.toLocaleDateString(undefined, { day: 'numeric', month: 'numeric' }), full: `week of ${from.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}`, value: list.filter(s => s.startedAt >= +from && s.startedAt < +to).reduce((a, s) => a + s.duration / 60, 0) }
    })
  }, [list, now])
  const def = TRENDS.find(x => x.value === trend)!
  const points = list.map((s, i) => ({ x: i, y: trend === 'accuracy' ? (s.result.accuracy === null ? null : s.result.accuracy * 100) : s.totals[trend]?.value ?? null }))
  const best = (f: (s: Session) => number | null, low = false) => list.map(s => ({ s, v: f(s) })).filter((x): x is { s: Session; v: number } => x.v !== null).sort((a, b) => (low ? a.v - b.v : b.v - a.v))[0]
  const records = [['Best accuracy', best(s => (s.completed ? s.result.accuracy : null)), (v: number) => `${Math.round(v * 100)} %`], ['Most lights in one session', best(s => s.result.tally.glints || null), round], ['Longest distance', best(s => s.totals.distance?.value ?? null), metres], ['Quickest average pace', best(s => (s.duration > 120 ? s.totals.pace?.value ?? null : null), true), clock]] as const
  return (
    <Page title="Analytics" back="history" wide>
      {sessions.length === 0 ? <Panel><p className="text-lg">Charts appear after your first row.</p></Panel> : <div className="space-y-4">
        {hasDemo && <Panel><Toggle2 checked={demo} onChange={setDemo} /></Panel>}
        <div className="grid gap-4 lg:grid-cols-2">
          <BarChart title="Minutes rowed each week" bars={weeks} format={v => `${Math.round(v)} min`} note="Empty weeks are rest, not failure." />
          <LineChart title={def.name} unit={def.unit} points={points} formatX={i => { const s = list[Math.round(i)]; return s ? new Date(s.startedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '' }} formatY={def.f} dots time={trend === 'pace'} xName="Session" invert={trend === 'pace'} {...(trend === 'pace' ? { note: 'Higher on the chart is faster.' } : {})} />
        </div>
        <Panel><Choices label="Compare sessions by" value={trend} onChange={setTrend} options={TRENDS.map(({ value, name }) => ({ value, name }))} /></Panel>
        {p.showRecords && <Panel title="Personal records"><dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">{records.map(([name, r, f]) => <div key={name}><dt className="text-mist">{name}</dt><dd>{r ? <button type="button" className="text-left" onClick={() => go(`session-${r.s.id}`)}><span className="figures block text-4xl font-semibold">{f(r.v)}</span><span className="text-mist underline underline-offset-4">{new Date(r.s.startedAt).toLocaleDateString()}</span></button> : <span className="text-mist">Not yet</span>}</dd></div>)}</dl></Panel>}
      </div>}
    </Page>
  )
}
const Toggle2 = ({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) => <Choices label="Sessions" value={checked ? 'all' : 'real'} onChange={v => onChange(v === 'all')} options={[{ value: 'all', name: 'All' }, { value: 'real', name: 'Without the demo rower' }]} />
