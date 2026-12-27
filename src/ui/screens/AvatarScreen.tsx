import { Check, Shuffle } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { BEARDS, CLOTHS, GLASSES, HAIRS, HEADS, OUTFITS, randomAvatar, showsHair, SKINS, type Avatar } from '../../content/avatar'
import { random } from '../../domain/game/random'
import { worldById } from '../../content/worlds'
import { Button, Choices, Page, Panel } from '../components/kit'
import { Portrait } from '../components/Portrait'
import { go, useApp, useAppState, useProfile, useReducedMotion } from '../context'

const Stage = lazy(() => import('../scene/Stage'))
const still = () => ({ engine: null, ghostAt: null, strokeRate: 0 })

function Swatches({ label, value, options, onChange }: { label: string; value: string; options: { name: string; color: string }[]; onChange: (c: string) => void }) {
  return (
    <fieldset className="py-2"><legend className="mb-2 font-medium">{label}</legend>
      <div className="flex flex-wrap gap-1.5">{options.map(o => <button key={o.color} type="button" aria-label={o.name} title={o.name} aria-pressed={o.color === value} onClick={() => onChange(o.color)} className={`grid size-11 place-items-center rounded-full border-4 ${o.color === value ? 'border-foam' : 'border-transparent hover:border-white/40'}`} style={{ background: o.color }}>{o.color === value && <Check aria-hidden size={18} strokeWidth={4} className="rounded-full bg-deep/70 p-0.5 text-foam" />}</button>)}</div>
    </fieldset>
  )
}

const TABS = [['head', 'Head'], ['clothes', 'Clothes'], ['extras', 'Extras']] as const
export function AvatarScreen() {
  const app = useApp(), p = useProfile()!, reduced = useReducedMotion(), neon = useAppState(s => s.settings.play.look === 'neon')
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('head'), a = p.avatar
  const set = (patch: Partial<Avatar>) => app.editProfile({ avatar: { ...a, ...patch } })
  return (
    <Page title="Your avatar" wide intro="This is you, in every boat, submarine and glider." actions={<Button onClick={() => app.editProfile({ avatar: randomAvatar(random(app.ports.platform.newSeed())) })}><Shuffle aria-hidden size={18} />Surprise me</Button>}>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="relative h-72 overflow-hidden rounded-3xl max-lg:sticky max-lg:top-2 max-lg:z-10 sm:h-96 lg:h-[34rem]">
          <Suspense fallback={null}><Stage world={worldById('emerald')} time="day" weather="clear" boat={p.boat} avatar={a} reduced={reduced} neon={neon} graphics="auto" closeup read={still} /></Suspense>
          <span className="glass absolute bottom-3 left-3 flex items-center gap-3 py-1.5 pl-1.5 pr-4"><Portrait avatar={a} background={p.color} size={52} /><span className="max-w-40 truncate font-display text-2xl font-semibold">{p.name}</span></span>
        </div>
        <Panel>
          <div role="tablist" aria-label="Parts of your avatar" className="mb-2 flex flex-wrap gap-1">{TABS.map(([id, name]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`min-h-11 rounded-xl px-4 font-medium ${tab === id ? 'bg-foam text-deep' : 'hover:bg-white/10'}`}>{name}</button>)}</div>
          {tab === 'head' && <>
            <Swatches label="Skin" value={a.skin} options={SKINS} onChange={skin => set({ skin })} />
            <Choices label="Hair or headwear" value={a.head} onChange={head => set({ head })} options={HEADS.map(h => ({ value: h.id, name: h.name }))} />
            {(showsHair(a.head) || a.beard !== 'none') && <Swatches label="Hair colour" value={a.hairColor} options={HAIRS} onChange={hairColor => set({ hairColor })} />}
            {!showsHair(a.head) && a.head !== 'bald' && <Swatches label="Headwear colour" value={a.headColor} options={CLOTHS} onChange={headColor => set({ headColor })} />}
          </>}
          {tab === 'clothes' && <>
            <Choices label="Outfit" value={a.outfit} onChange={outfit => set({ outfit })} options={OUTFITS.map(o => ({ value: o.id, name: o.name }))} />
            <Swatches label="Main colour" value={a.cloth} options={CLOTHS} onChange={cloth => set({ cloth })} />
            <Swatches label="Second colour" value={a.trim} options={CLOTHS} onChange={trim => set({ trim })} />
          </>}
          {tab === 'extras' && <>
            <Choices label="Beard" value={a.beard} onChange={beard => set({ beard })} options={BEARDS.map(b => ({ value: b.id, name: b.name }))} />
            <Choices label="Glasses" value={a.glasses} onChange={glasses => set({ glasses })} options={GLASSES.map(g => ({ value: g.id, name: g.name }))} />
          </>}
          <div className="mt-4 flex flex-wrap items-center gap-3"><Button look="primary" big onClick={() => go('menu')}>Done</Button><Button big onClick={() => go('boathouse')}>Now your boat</Button></div>
        </Panel>
      </div>
    </Page>
  )
}
