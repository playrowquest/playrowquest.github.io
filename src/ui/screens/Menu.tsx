import { BarChart3, Bird, BookOpen, Compass, Fish, Ghost, HeartPulse, History, Lamp, Leaf, Map as MapIcon, Medal, Sailboat, Settings2, Sparkles, Target, Volume2, ShieldCheck, Waves } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { VERSION } from '../../content/releases'
import { WORLDS } from '../../content/worlds'
import { completedIn, isWorldOpen } from '../../domain/progression/profile'
import { levelFor } from '../../domain/progression/xp'
import { Restore } from '../components/Restore'
import { DeviceBadge, Bar, Button, Notice, Slider } from '../components/kit'
import { go, useApp, useAppState, useProfile } from '../context'
import { clock } from '../../domain/format'

const COLORS = ['#ffd166', '#5fe0c8', '#ff8f70', '#8fb8ff', '#c79bff', '#9bd36a']
export const Avatar = ({ name, color, size = 44 }: { name: string; color: string; size?: number }) => (
  <span aria-hidden className="grid shrink-0 place-items-center rounded-full font-display font-bold text-deep" style={{ background: color, width: size, height: size, fontSize: size * 0.5 }}>{name.slice(0, 1).toUpperCase()}</span>
)

const MODES = [
  { route: 'campaign', name: 'Adventure Campaign', what: 'Ten worlds, forty missions', icon: MapIcon },
  { route: 'quest', name: 'Lantern Quest', what: 'Companions, quests, a town', icon: Lamp },
  { route: 'realm-deep', name: 'Deep Dive', what: 'A submarine on the reef', icon: Fish },
  { route: 'realm-sky', name: 'Sky Glide', what: 'Wings between islands', icon: Bird },
  { route: 'worlds-lane', name: 'Lane Challenge', what: 'Steer by stroke rate', icon: Waves },
  { route: 'worlds-explore', name: 'Free Exploration', what: 'No timer, no score', icon: Compass },
  { route: 'ghost', name: 'Ghost Race', what: 'Row beside an earlier you', icon: Ghost },
  { route: 'skills', name: 'Skill Challenges', what: 'Rhythm, pacing, technique', icon: Target },
  { route: 'worlds-recovery', name: 'Recovery', what: 'Gentle and quiet', icon: Leaf },
]
const LINKS = [
  { route: 'guide', name: 'Guide', icon: BookOpen },
  { route: 'history', name: 'History', icon: History }, { route: 'analytics', name: 'Analytics', icon: BarChart3 }, { route: 'badges', name: 'Achievements', icon: Medal },
  { route: 'boathouse', name: 'Boathouse', icon: Sailboat }, { route: 'sound', name: 'Sound', icon: Volume2 }, { route: 'access', name: 'Comfort and access', icon: Settings2 }, { route: 'data', name: 'Data and privacy', icon: ShieldCheck },
]

export function Menu() {
  const app = useApp(), profile = useProfile()!, draft = useAppState(s => s.draft), persistent = useAppState(s => s.persistent)
  const level = levelFor(profile.xp)
  const openWorlds = WORLDS.filter(w => isWorldOpen(profile, w.id))
  const current = openWorlds.find(w => completedIn(profile, w.id) < 4) ?? openWorlds.at(-1)!
  return (
    <main className="rise relative mx-auto flex min-h-dvh w-full max-w-7xl flex-col px-4 pb-8 pt-4 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => go('profile')} className="glass flex min-h-14 items-center gap-3 py-2 pl-2 pr-4 text-left hover:border-sun/60">
          <Avatar name={profile.name} color={profile.color} />
          <span><span className="block max-w-32 truncate font-medium leading-tight xs:max-w-52">{profile.name}</span><span className="block text-mist">Level {level.level}</span></span>
        </button>
        <span className="glass"><DeviceBadge /></span>
      </header>
      <div className="mt-auto pt-[8vh] lg:max-w-[46rem]">
        <h1 className="text-7xl font-bold sm:text-8xl">RowQuest</h1>
        <p className="mb-6 mt-2 max-w-md text-xl">Next up: {completedIn(profile, current.id) ? 'carry on through' : 'set out for'} {current.name}.</p>
        {draft && (
          <div className="mb-4"><Notice>
            <p>Your last row stopped unexpectedly after {clock(draft.session.duration)}. Keep it?</p>
            <div className="mt-3 flex gap-2"><Button look="primary" onClick={() => void app.recoverDraft(true).then(id => id && go(`results-${id}`))}>Save it</Button><Button onClick={() => void app.recoverDraft(false)}>Discard</Button></div>
          </Notice></div>
        )}
        {!persistent && <div className="mb-4"><Notice tone="warn">This browser is not letting RowQuest save. You can play, but progress will be gone when you close the page.</Notice></div>}
        <nav aria-label="Play" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {MODES.map(({ route, name, what, icon: Icon }, i) => (
            <button key={route} type="button" onClick={() => go(route)} className={`flex min-h-24 flex-col justify-between gap-2 rounded-2xl border p-3.5 text-left transition-colors ${i === 0 ? 'border-transparent bg-sun text-deep hover:bg-[#ffdc8a]' : 'border-(--line) bg-(--glass) hover:border-sun/70'}`}>
              <Icon aria-hidden size={26} className={i === 0 ? '' : 'text-sun'} />
              <span><span className="block font-display text-2xl font-semibold leading-none">{name}</span><span className={`mt-1 block leading-tight ${i === 0 ? '' : 'text-mist'}`}>{what}</span></span>
            </button>
          ))}
        </nav>
        <nav aria-label="More" className="glass mt-2.5 flex flex-wrap px-1 py-1">
          {LINKS.map(({ route, name, icon: Icon }) => <Button key={route} look="quiet" className="px-3" onClick={() => go(route)}><Icon aria-hidden size={19} />{name}</Button>)}
        </nav>
        <button type="button" onClick={() => go('news')} className="mt-2 min-h-11 px-1 text-mist underline underline-offset-4">Version {VERSION}: what’s new</button>
      </div>
    </main>
  )
}

export function Welcome() {
  const app = useApp()
  const [name, setName] = useState(''), [color, setColor] = useState(COLORS[0]!)
  const submit = (e: FormEvent) => { e.preventDefault(); void app.addProfile(name, color).then(() => go('menu')) }
  return (
    <main className="rise relative mx-auto flex min-h-dvh max-w-xl flex-col justify-end px-4 pb-10 pt-[20vh] sm:justify-center sm:pt-10">
      <h1 className="text-7xl font-bold sm:text-8xl">RowQuest</h1>
      <p className="mb-6 mt-2 text-xl">Row through ten worlds, at your own pace. No music, no ads, no account.</p>
      <form onSubmit={submit} className="glass p-5">
        <label className="block font-medium" htmlFor="name">What should we call you?</label>
        <input id="name" value={name} onChange={e => setName(e.target.value)} maxLength={24} autoComplete="off" placeholder="Rower" className="mt-2 min-h-12 w-full rounded-xl border border-(--line) bg-deep/70 px-4 text-lg" />
        <ColorPick value={color} onChange={setColor} />
        <Button type="submit" look="primary" big className="mt-3 w-full"><Sparkles aria-hidden size={20} />Begin</Button>
        <p className="mt-4 flex gap-2 text-mist"><HeartPulse aria-hidden size={20} className="mt-0.5 shrink-0" />Everything stays on this device. RowQuest is a game, not medical advice. Stop if you feel unwell.</p>
      </form>
      <details className="glass mt-3 p-4"><summary className="min-h-8 cursor-pointer font-medium">I already have progress to bring</summary><div className="pt-3"><Restore /></div></details>
    </main>
  )
}
export function ColorPick({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  const names = ['Sun', 'Lagoon', 'Coral', 'Sky', 'Heather', 'Leaf']
  return (
    <fieldset className="py-3"><legend className="mb-2 font-medium">Your colour</legend>
      <div className="flex flex-wrap gap-2">{COLORS.map((c, i) => <button key={c} type="button" aria-label={names[i]} aria-pressed={c === value} onClick={() => onChange(c)} className={`size-11 rounded-full border-4 ${c === value ? 'border-foam' : 'border-transparent'}`} style={{ background: c }} />)}</div>
    </fieldset>
  )
}

export function ProfileScreen({ children }: { children: (parts: { bar: React.ReactNode; comfort: React.ReactNode }) => React.ReactNode }) {
  const app = useApp(), p = useProfile()!
  const l = levelFor(p.xp)
  return children({
    bar: <><div className="mb-2 flex items-baseline justify-between"><span className="figures text-4xl font-semibold">Level {l.level}</span><span className="text-mist">{l.level === 100 ? 'Highest level' : `${l.into} / ${l.needed} XP`}</span></div><Bar value={l.level === 100 ? 1 : l.into / l.needed} label="Progress to next level" /></>,
    comfort: <>
      <Slider label="Easiest stroke rate" min={14} max={30} value={p.comfort.low} show={`${p.comfort.low} spm`} onChange={low => app.editProfile({ comfort: { low, high: Math.max(p.comfort.high, low + 4) } })} />
      <Slider label="Briskest comfortable stroke rate" min={18} max={34} value={p.comfort.high} show={`${p.comfort.high} spm`} onChange={high => app.editProfile({ comfort: { low: Math.min(p.comfort.low, high - 4), high } })} />
      <Slider label="Comfortable pace" min={110} max={330} step={5} value={440 - p.comfortPace} show={`${clock(p.comfortPace)} /500 m`} onChange={v => app.editProfile({ comfortPace: 440 - v })} />
      <p className="text-mist">Every target stays inside this range, and courses are laid out for this pace. Choose what you can hold while talking.</p>
    </>,
  })
}
