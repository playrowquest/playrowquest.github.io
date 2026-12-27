import { Check, Lock, Medal, Trash2, UserPlus } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { COSMETICS, type Boat, type Cosmetic, type Slot } from '../../content/cosmetics'
import { worldById } from '../../content/worlds'
import { ACHIEVEMENTS } from '../../domain/progression/achievements'
import { isUnlocked } from '../../domain/progression/profile'
import { levelFor } from '../../domain/progression/xp'
import { Button, Page, Panel, Toggle } from '../components/kit'
import { Portrait } from '../components/Portrait'
import { go, useApp, useAppState, useProfile, useReducedMotion } from '../context'
import { ColorPick, ProfileScreen } from './Menu'

const Stage = lazy(() => import('../scene/Stage'))

export function Profiles() {
  const app = useApp(), p = useProfile()!, profiles = useAppState(s => s.profiles)
  const [adding, setAdding] = useState(false), [name, setName] = useState(''), [removing, setRemoving] = useState(false)
  return (
    <Page title="Player profile">
      <ProfileScreen>{({ bar, comfort }) => (
        <div className="space-y-4">
          <Panel>
            <div className="mb-4 flex items-center gap-4"><button type="button" aria-label="Change your avatar" onClick={() => go('avatar')} className="rounded-full"><Portrait avatar={p.avatar} background={p.color} size={72} /></button><label className="min-w-0 grow"><span className="sr-only">Name</span><input id="profile-name" key={p.id} defaultValue={p.name} maxLength={24} onBlur={e => e.target.value.trim() && app.editProfile({ name: e.target.value.trim() })} className="min-h-12 w-full rounded-xl border border-(--line) bg-deep/70 px-4 font-display text-2xl font-semibold" /></label></div>
            <Button className="mb-4" onClick={() => go('avatar')}>Change your avatar</Button>
            {bar}
            <ColorPick value={p.color} onChange={color => app.editProfile({ color })} />
            <Toggle label="Show personal records" hint="Turn off if you would rather not compare." checked={p.showRecords} onChange={showRecords => app.editProfile({ showRecords })} />
          </Panel>
          <Panel title="Your comfort range">{comfort}</Panel>
          <Panel title="Everyone on this device">
            <ul className="space-y-2">{profiles.map(q => <li key={q.id}><button type="button" aria-pressed={q.id === p.id} onClick={() => void app.useProfile(q.id)} className={`flex min-h-14 w-full items-center gap-3 rounded-xl border px-3 text-left ${q.id === p.id ? 'border-sun bg-sun/10' : 'border-(--line) hover:bg-white/10'}`}><Portrait avatar={q.avatar} background={q.color} size={40} /><span className="mr-auto truncate">{q.name}</span><span className="text-mist">Level {levelFor(q.xp).level}</span>{q.id === p.id && <Check aria-label="Rowing now" size={20} className="text-sun" />}</button></li>)}</ul>
            {adding ? <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); void app.addProfile(name, ['#5fe0c8', '#8fb8ff', '#ff8f70', '#c79bff'][profiles.length % 4]!); setAdding(false); setName('') }}><input id="new-name" aria-label="New player’s name" autoFocus value={name} onChange={e => setName(e.target.value)} maxLength={24} className="min-h-11 min-w-0 grow rounded-xl border border-(--line) bg-deep/70 px-4" /><Button type="submit" look="primary">Add</Button></form>
              : <div className="mt-3 flex flex-wrap gap-2"><Button onClick={() => setAdding(true)}><UserPlus aria-hidden size={18} />Add a player</Button>{!removing && <Button look="quiet" onClick={() => setRemoving(true)}><Trash2 aria-hidden size={18} />Delete {p.name}</Button>}</div>}
            {removing && <div role="alertdialog" aria-label="Delete profile" className="mt-3 rounded-xl border border-ember/60 p-4"><p className="mb-3">Delete {p.name} with all their sessions and progress? This cannot be undone.</p><div className="flex gap-2"><Button look="danger" onClick={() => { setRemoving(false); void app.removeProfile(p.id) }}>Delete</Button><Button onClick={() => setRemoving(false)}>Keep</Button></div></div>}
          </Panel>
        </div>
      )}</ProfileScreen>
    </Page>
  )
}

export function Badges() {
  const p = useProfile()!, n = ACHIEVEMENTS.filter(a => p.badges[a.id]).length
  return (
    <Page title="Achievements" intro={`${n} of ${ACHIEVEMENTS.length} earned. There are no streaks, so days off never cost you anything.`} wide>
      {(['Taking part', 'Exploring', 'Skill'] as const).map(g => (
        <section key={g} className="mb-6"><h2 className="mb-3 text-2xl">{g}</h2>
          <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{ACHIEVEMENTS.filter(a => a.group === g).map(a => {
            const at = p.badges[a.id]
            return <li key={a.id} className="glass flex items-center gap-4 p-4"><span className={`grid size-13 shrink-0 place-items-center rounded-full ${at ? 'bg-sun text-deep' : 'bg-black/30 text-mist'}`}>{at ? <Medal aria-hidden size={26} /> : <Lock aria-hidden size={20} />}</span><span><span className="block font-display text-xl font-semibold leading-tight">{a.name}</span><span className="text-mist">{a.how}</span>{at && <span className="block text-zone">Earned {new Date(at).toLocaleDateString()}</span>}</span></li>
          })}</ul>
        </section>
      ))}
    </Page>
  )
}

const SLOTS: { slot: Slot; name: string }[] = [{ slot: 'hull', name: 'Boat' }, { slot: 'paint', name: 'Paint' }, { slot: 'wake', name: 'Wake' }, { slot: 'pennant', name: 'Pennant' }]
export function Boathouse() {
  const app = useApp(), p = useProfile()!, reduced = useReducedMotion(), neon = useAppState(s => s.settings.play.look === 'neon')
  const [slot, setSlot] = useState<Slot>('hull'), [trying, setTrying] = useState<Partial<Boat>>({})
  const boat = { ...p.boat, ...trying }
  const need = (c: Cosmetic) => ('level' in c.unlock ? `Level ${c.unlock.level}` : `Finish ${worldById(c.unlock.world).name}`)
  return (
    <Page title="Boathouse" wide>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="relative h-72 overflow-hidden rounded-3xl sm:h-[28rem]"><Suspense fallback={null}><Stage key={Object.values(boat).join()} world={worldById('emerald')} time="day" weather="clear" boat={boat} avatar={p.avatar} reduced={reduced} neon={neon} graphics="auto" read={idle} /></Suspense></div>
        <Panel>
          <div role="tablist" aria-label="Boat parts" className="mb-3 flex flex-wrap gap-1">{SLOTS.map(s => <button key={s.slot} type="button" role="tab" aria-selected={slot === s.slot} onClick={() => setSlot(s.slot)} className={`min-h-11 rounded-xl px-4 font-medium ${slot === s.slot ? 'bg-foam text-deep' : 'hover:bg-white/10'}`}>{s.name}</button>)}</div>
          <ul className="space-y-2">{COSMETICS.filter(c => c.slot === slot).map(c => {
            const open = isUnlocked(p, c), on = p.boat[slot] === c.id
            return <li key={c.id}><button type="button" aria-pressed={on} onClick={() => { if (open) { app.editProfile({ boat: { [slot]: c.id } }); setTrying({}) } else setTrying({ [slot]: c.id }) }} className={`flex min-h-13 w-full items-center gap-3 rounded-xl border px-3 text-left ${on ? 'border-sun bg-sun/10' : 'border-(--line) hover:bg-white/10'}`}>
              {c.color && <span aria-hidden className="size-7 rounded-full border border-white/40" style={{ background: c.trim ? `linear-gradient(135deg, ${c.color} 60%, ${c.trim} 60%)` : c.color }} />}<span className="mr-auto">{c.name}</span>
              {on ? <Check aria-label="In use" size={20} className="text-sun" /> : !open && <span className="inline-flex items-center gap-1.5 text-mist"><Lock aria-hidden size={16} />{need(c)}</span>}
            </button></li>
          })}</ul>
          {Object.keys(trying).length > 0 && <p role="status" className="mt-3 text-mist">Just looking. You can use this one once it is unlocked.</p>}
        </Panel>
      </div>
    </Page>
  )
}
const idle = () => ({ engine: null, ghostAt: null, strokeRate: 0 })
