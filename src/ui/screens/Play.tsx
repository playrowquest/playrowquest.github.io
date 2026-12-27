import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Flag, Gamepad2, Minus, Palette, Pause, Play as PlayIcon, Plus, Settings2, Square, Volume2, VolumeX, Waves, Lightbulb, AudioWaveform, Bluetooth } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useStore } from 'zustand'
import type { Hud, SessionController } from '../../application/sessionController'
import { GOAL_WORDS } from '../../content/quests'
import { realmOf, worldById, type Realm } from '../../content/worlds'
import { clock, formatMetric, metres } from '../../domain/format'
import type { Moment } from '../../domain/game/course'
import { inBand, laneBand, type Range } from '../../domain/game/cadence'
import { levelFor } from '../../domain/progression/xp'
import type { Metric } from '../../domain/telemetry/types'
import { Button, sourceTag } from '../components/kit'
import { go, useApp, useAppState, useProfile, useReducedMotion, useRower } from '../context'
import { useControls, type Action } from '../hooks/useControls'
import { SupportNotice, useDemo } from './Devices'
import { SoundOptions } from './Options'
import { QuestTracker } from './Quest'
import { LookChoice } from './Setup'

const Stage = lazy(() => import('../scene/Stage'))

/** Shown under the connect button of the start sheet. */
function ConnectStatus() {
  const { phase, attempt, error } = useRower(s => s.connection)
  if (error) return <p role="alert" className="text-ember">{error}</p>
  return phase === 'connecting' && attempt > 0 ? <p role="status">Try {attempt + 1} of 5. Keep pulling the handle so the rower stays awake.</p> : null
}

export function Play() {
  const controller = useAppState(s => s.controller)
  useEffect(() => { if (!controller) go('menu') }, [controller])
  return controller ? <Game key={controller.plan.mode.seed + controller.plan.mode.label} controller={controller} /> : null
}

function Game({ controller }: { controller: SessionController }) {
  const app = useApp(), profile = useProfile()!, reduced = useReducedMotion()
  const hud = useStore(controller.hud), settings = useAppState(s => s.settings), demo = useDemo()
  const connection = useRower(s => s.connection.phase)
  const { plan, engine } = controller
  const calm = plan.mode.kind === 'recovery', scored = plan.engine.scored
  const [panel, setPanel] = useState<'sound' | 'look' | null>(null)

  useEffect(() => {
    let id = requestAnimationFrame(function loop() { controller.tick(); id = requestAnimationFrame(loop) })
    const hidden = () => { if (document.hidden) controller.pause('hidden') }
    document.addEventListener('visibilitychange', hidden)
    return () => { cancelAnimationFrame(id); document.removeEventListener('visibilitychange', hidden) }
  }, [controller])

  const leaving = useRef(false)
  const finish = useCallback(async () => {
    if (leaving.current) return
    leaving.current = true
    const id = await app.finishPlay()
    go(id ? `results-${id}` : 'menu')
  }, [app])
  useEffect(() => { if (hud.phase !== 'finished') return; const t = setTimeout(() => void finish(), 2200); return () => clearTimeout(t) }, [hud.phase, finish])

  const mute = () => app.change(s => ({ ...s, audio: { ...s.audio, silent: !s.audio.silent } }))
  const act = (a: Action) => {
    if (a === 'mute') return mute()
    if (a === 'pause') { if (hud.phase === 'rowing') controller.pause(); else if (hud.phase === 'paused') controller.resume(); else controller.start() }
    else if (a === 'left' || a === 'right') controller.steer(a === 'left' ? -1 : 1)
    else if (app.demo && a === 'stroke') app.demo.tap()
    else if (app.demo && demo) app.demo.set({ rate: Math.min(34, Math.max(14, demo.rate + (a === 'faster' ? 1 : -1))) })
  }
  useControls(act, panel === null)
  const read = useCallback(() => ({ ...(controller.plan.party ? { party: controller.plan.party } : {}), engine: controller.engine, ghostAt: controller.ghostAt, strokeRate: controller.hud.getState().readings.strokeRate?.value ?? (controller.hud.getState().rowing ? 20 : 0) }), [controller])
  const world = worldById(plan.mode.worldId)

  return (
    <main className="fixed inset-0 touch-none select-none overflow-hidden" data-look={settings.play.look} data-phase={hud.phase} data-lane={hud.lane} data-progress={hud.progress.toFixed(3)}>
      <h1 className="sr-only">{plan.mode.label}</h1>
      <Suspense fallback={<div className="grid h-full place-items-center"><p className="text-xl text-mist">Preparing the water…</p></div>}>
        <Stage world={world} time={plan.time} weather={plan.weather} boat={profile.boat} read={read} reduced={reduced} neon={settings.play.look === 'neon'} graphics={settings.play.graphics} />
      </Suspense>
      {hud.phase === 'rowing' && !calm && <>
        <button type="button" tabIndex={-1} aria-label="Move left" className="absolute inset-y-0 left-0 w-1/2 !cursor-default outline-none" onPointerDown={() => controller.steer(-1)} />
        <button type="button" tabIndex={-1} aria-label="Move right" className="absolute inset-y-0 right-0 w-1/2 !cursor-default outline-none" onPointerDown={() => controller.steer(1)} />
      </>}

      <div className="pointer-events-none absolute inset-0 flex flex-col p-2.5 sm:p-4 short:p-2">
        <div className="flex items-start gap-2.5">
          <div className="pointer-events-auto flex gap-2 max-sm:gap-1.5">
            {hud.phase === 'rowing' && <Button big className="px-4 max-sm:min-h-12 max-sm:px-3 short:min-h-12" aria-label="Pause" onClick={() => controller.pause()}><Pause aria-hidden size={26} /><span className="max-sm:sr-only">Pause</span></Button>}
            <Button big className="px-4 max-sm:min-h-12 max-sm:px-3 short:min-h-12" aria-label="Stop and save" onClick={() => void finish()}><Square aria-hidden size={22} /><span className="max-sm:sr-only">Stop</span></Button>
            <Button big className="px-4 max-sm:min-h-12 max-sm:px-3 short:min-h-12" aria-label={settings.audio.silent ? 'Turn sound on' : 'Turn sound off'} onClick={mute}>{settings.audio.silent ? <VolumeX aria-hidden size={24} /> : <Volume2 aria-hidden size={24} />}</Button>
          </div>
          <div data-score className="glass ml-auto flex items-center gap-4 px-4 py-2 max-sm:gap-3 max-sm:px-3 max-sm:py-1.5 sm:gap-6 short:py-1">
            {scored && <><Small label="Score" value={hud.score.toLocaleString('en')} /><Flow hud={hud} /></>}
            {plan.mode.kind === 'explore' && <Small label="Lights found" value={String(hud.glints)} />}
            {hud.ghostGap !== null && <Small label={hud.ghostGap >= 0 ? 'Ahead of ghost' : 'Behind ghost'} value={`${Math.abs(Math.round(hud.ghostGap))} m`} />}
            {!plan.engine.endless ? <div className={scored ? 'max-xs:hidden' : ''}><Small label="To go" value={metres(Math.max(0, hud.remaining))} /></div> : !scored && plan.mode.kind !== 'explore' && <Small label="Recovery" value="Easy" />}
          </div>
        </div>
        {!plan.engine.endless && <Course controller={controller} progress={hud.progress} ghost={controller.ghostAt === null ? null : controller.ghostAt / engine.length} />}
        {plan.quest && <div className="mt-2 short:mt-1"><QuestTracker title={plan.quest.title} count={hud.questCount} goal={plan.quest.goal.count} words={GOAL_WORDS[plan.quest.goal.kind]} /></div>}
        <div className="mt-2.5 flex min-h-0 grow flex-col items-center gap-2 short:mt-1.5">
          {!calm && hud.phase === 'rowing' && <Next hud={hud} controller={controller} />}
          <div aria-live="polite" className="text-center">{hud.message && hud.phase !== 'paused' && <p key={hud.message.id} className={`rise max-w-xl rounded-2xl px-5 py-2 font-display text-2xl font-semibold sm:text-3xl short:text-xl ${hud.message.tone === 'good' ? 'bg-sun text-deep' : 'glass'}`}>{hud.message.text}</p>}</div>
          {hud.chat && hud.phase !== 'paused' && <p key={hud.chat.text} className="rise flex max-w-xl items-center gap-3 rounded-2xl bg-deep/80 py-1.5 pl-1.5 pr-4 text-lg short:text-base tall:text-xl"><span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full font-display text-lg font-bold text-white" style={{ background: hud.chat.color }}>{hud.chat.who[0]}</span><span><b>{hud.chat.who}:</b> {hud.chat.text}</span></p>}
          {hud.caption && !hud.chat && hud.phase !== 'paused' && <p key={hud.caption} data-caption className="rise max-w-2xl rounded-xl bg-deep/70 px-4 py-1.5 text-center text-xl short:text-base tall:text-2xl">{hud.caption}</p>}
          {hud.phase === 'rowing' && !hud.rowing && <p className="glass px-4 py-1.5 text-lg">{hud.silent ? 'Waiting for strokes. The course waits too.' : 'Resting. The course waits for you.'}</p>}
        </div>
        <Dash hud={hud} controller={controller} calm={calm} pacer={settings.play.pacer && !reduced && hud.phase === 'rowing'} />
        {app.demo && demo && hud.phase === 'rowing' && (
          <div className="pointer-events-auto mt-2 flex items-center justify-center gap-2 short:absolute short:bottom-2 short:right-2 short:mt-0">
            <span className="mr-1 inline-flex items-center gap-1.5 rounded-lg bg-deep/70 px-2 py-1 text-mist max-xs:hidden short:hidden"><Gamepad2 aria-hidden size={18} />Demo rower</span>
            {demo.style === 'tap' ? <button type="button" className="min-h-14 rounded-xl bg-sun px-8 text-lg font-semibold text-deep active:bg-[#ffdc8a]" onPointerDown={() => app.demo?.tap()}>Stroke</button> : <>
              <Button big aria-label="Slower strokes" className="short:min-h-12 short:px-4" onClick={() => act('slower')}><Minus aria-hidden size={22} /></Button>
              <span className="figures glass min-w-20 px-3 py-3 text-center text-2xl short:py-2">{demo.rate}</span>
              <Button big aria-label="Quicker strokes" className="short:min-h-12 short:px-4" onClick={() => act('faster')}><Plus aria-hidden size={22} /></Button>
            </>}
          </div>
        )}
      </div>

      {hud.phase === 'finished' && <Sheet title="You made it"><p className="text-lg">Ease off and let the boat glide.</p></Sheet>}
      {hud.phase === 'ready' && <Ready controller={controller} connection={connection} onLeave={() => void finish()} />}
      {hud.phase === 'paused' && (
        <Sheet title={hud.pauseReason === 'device' ? 'Connection lost' : 'Paused'}>
          {panel ? <><div className="-mx-1 max-h-[55dvh] overflow-auto px-1">{panel === 'sound' ? <SoundOptions /> : <LookChoice />}</div><Button className="mt-3" onClick={() => setPanel(null)}><ArrowLeft aria-hidden size={18} />Back</Button></> : <>
            <p className="mb-4 text-lg text-mist">{hud.pauseReason === 'device'
              ? connection === 'streaming' ? 'The rower is back. Carry on when you are ready.' : connection === 'reconnecting' ? 'Trying to reach the rower again. Nothing you rowed is lost.' : 'The rower could not be reached. You can reconnect it or stop here. Nothing you rowed is lost.'
              : hud.pauseReason === 'hidden' ? 'You left the page, so the boat is waiting here.' : 'Take all the time you need.'}</p>
            <div className="grid gap-2.5">
              <Button look="primary" big autoFocus disabled={connection !== 'streaming'} onClick={() => controller.resume()}><PlayIcon aria-hidden size={22} />Resume</Button>
              {connection !== 'streaming' && <Button big onClick={() => go('connect')}><Bluetooth aria-hidden size={20} />Connection</Button>}
              <Button big onClick={() => setPanel('sound')}>{settings.audio.silent ? <VolumeX aria-hidden size={20} /> : <Volume2 aria-hidden size={20} />}Sound and coach</Button>
              <Button big onClick={() => setPanel('look')}><Palette aria-hidden size={20} />Look: {settings.play.look === 'neon' ? 'Neon' : 'Natural'}</Button>
              <Button big onClick={() => void finish()}><Square aria-hidden size={19} />Stop and save</Button>
            </div>
          </>}
        </Sheet>
      )}
    </main>
  )
}

const Small = ({ label, value }: { label: string; value: string }) => <div className="text-right"><span className="block leading-tight text-mist max-sm:text-sm">{label}</span><span className="figures block text-3xl font-semibold max-sm:text-2xl short:text-2xl tall:text-4xl">{value}</span></div>
const Flow = ({ hud }: { hud: Hud }) => (
  <div aria-label={`Flow times ${hud.flow}`}><span className="block leading-tight text-mist max-sm:text-sm">Flow</span><span className="flex items-center gap-1.5"><span className="figures text-3xl font-semibold text-sun max-sm:text-2xl short:text-2xl">×{hud.flow}</span><span aria-hidden className="flex gap-0.5 max-xs:hidden">{[0, 1, 2, 3].map(i => <span key={i} className={`h-4 w-1.5 rounded-full ${hud.flow === 3 || i < hud.flowSteps % 4 ? 'bg-sun' : 'bg-white/25'}`} />)}</span></span></div>
)

function Course({ controller, progress, ghost }: { controller: SessionController; progress: number; ghost: number | null }) {
  const { engine } = controller, marks = engine.moments.filter(m => m.kind === 'checkpoint')
  return (
    <div role="progressbar" aria-label="Course" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} className="relative mt-2.5 h-3 rounded-full border border-(--line) bg-deep/70 short:mt-1.5 short:h-2">
      <div className="h-full rounded-full bg-sun" style={{ width: `${progress * 100}%` }} />
      {marks.map(m => <span key={m.id} aria-hidden className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 border-2 border-foam bg-deep" style={{ left: `${(m.start / engine.length) * 100}%` }} />)}
      {ghost !== null && <span aria-hidden className="absolute top-1/2 h-5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded bg-[#8fe9ff]" style={{ left: `${Math.min(1, ghost) * 100}%` }} />}
    </div>
  )
}

/** The same moments, in the words of each realm. */
const REALM_WORDS: Record<Realm, Partial<Record<Moment['kind'], string>>> = { river: {}, deep: { rhythm: 'Even passage' }, sky: { current: 'Tailwind', rhythm: 'Even passage' } }
const KIND = { glint: ['Lights', Lightbulb], current: ['Current', Waves], rhythm: ['Rhythm gate', AudioWaveform], checkpoint: ['Checkpoint', Flag], obstacle: ['', Flag] } as const
/** Says in words and arrows what is coming and what to do about it. */
function Next({ hud, controller }: { hud: Hud; controller: SessionController }) {
  const item = hud.current ?? hud.next
  if (!item) return <p className="glass px-5 py-2 text-lg">Open water to the finish</p>
  const { moment: m, target } = item, now = item === hud.current
  const move = m.lane === null ? 0 : m.lane - hud.lane, { steering } = controller.plan.engine
  const rate = hud.readings.strokeRate?.value ?? null
  let hint: ReactNode, Icon = Check
  if (m.kind === 'rhythm') hint = m.measure === 'pace' ? 'Keep the speed level' : 'Keep strokes even'
  else if (m.kind === 'checkpoint') hint = 'Any lane'
  else if (move !== 0) {
    Icon = move < 0 ? ArrowLeft : ArrowRight
    hint = steering === 'cadence' ? (move < 0 ? 'Slower strokes to go left' : 'Quicker strokes to go right') : steering === 'auto' ? 'The boat is moving over' : move < 0 ? 'Move left' : 'Move right'
  } else if (target && rate && steering === 'manual' && !inBand(rate, target)) { Icon = rate > target.high ? ArrowDown : ArrowUp; hint = rate > target.high ? 'Ease your stroke rate' : 'Slightly quicker strokes' }
  else hint = 'You are in the lane'
  const [plain, Kind] = KIND[m.kind], name = REALM_WORDS[realmOf(worldById(controller.plan.mode.worldId))][m.kind] ?? plain
  return (
    <div className="glass flex items-center gap-4 px-4 py-2 sm:px-5 short:gap-3 short:py-1" data-next={m.kind}>
      <Kind aria-hidden size={28} className="shrink-0 text-sun" />
      <div><p className="font-display text-2xl font-semibold leading-tight short:text-xl tall:text-4xl">{name}<span className="ml-2 text-mist">{now ? 'now' : hud.next!.seconds > 60 ? 'ahead' : `in ${Math.max(1, Math.round(hud.next!.seconds))} s`}</span></p>
        <p className="flex items-center gap-1.5 text-lg leading-tight short:text-base tall:text-2xl"><Icon aria-hidden size={20} strokeWidth={3} className={Icon === Check ? 'text-zone' : 'text-sun'} />{hint}</p></div>
      {target && <p className="figures whitespace-nowrap border-l border-(--line) pl-4 text-3xl font-semibold short:text-2xl tall:text-5xl">{Math.round(target.low)}–{Math.round(target.high)}<span className="block font-sans text-sm font-normal text-mist">spm</span></p>}
    </div>
  )
}

function Dash({ hud, controller, calm, pacer }: { hud: Hud; controller: SessionController; calm: boolean; pacer: boolean }) {
  const { lanes, steering } = controller.plan.engine, { comfort } = controller.engine
  const rate = hud.readings.strokeRate, target = hud.current?.target ?? hud.next?.target ?? null
  const aim = (hud.current ?? hud.next)?.moment.lane ?? null
  // Where stroke rate steers, being in the lane is what counts, so the tick can never contradict the hint.
  const good = !!rate && rate.value > 0 && !!target && (steering === 'cadence' ? aim === hud.lane : inBand(rate.value, target)), guide = target ? (target.low + target.high) / 2 : null
  const metric = (m: Metric, label: string) => {
    const r = hud.readings[m]
    return <div className="min-w-0" data-metric={m}><span className="block truncate leading-tight text-mist">{label}</span>{r ? <span className="figures block text-3xl font-semibold short:text-2xl tall:text-4xl">{formatMetric(m, r.value)}{sourceTag(r.source) === 'estimated' && <span className="ml-1 font-sans text-sm font-normal text-mist">est.</span>}</span> : <span className="block text-mist" aria-label="Not available">–<span className="sr-only">Not available</span></span>}</div>
  }
  if (calm) return <div className="mx-auto flex gap-8 glass px-6 py-3"><Small label="Time" value={clock(hud.activeTime)} /><Small label="Stroke rate" value={rate ? String(Math.round(rate.value)) : '–'} /></div>
  return (
    <div className="mx-auto flex w-full max-w-5xl tall:max-w-none flex-wrap items-end justify-between gap-2.5 short:max-w-none short:flex-nowrap short:justify-start">
      <div className="glass flex items-stretch gap-4 p-3 sm:p-4 max-sm:w-full max-sm:py-2 short:w-auto short:p-2">
        {pacer && guide !== null && <div aria-hidden className="relative w-4 rounded-full bg-black/40"><span key={guide} className="pace-dot absolute left-0 size-4 rounded-full bg-sun" style={{ ['--stroke' as string]: `${60 / guide}s` }} /></div>}
        <div className="min-w-0 grow" data-metric="strokeRate">
          <div className="flex items-baseline gap-2"><span className="figures text-7xl font-bold sm:text-8xl max-sm:text-6xl short:text-5xl tall:text-9xl">{rate ? formatMetric('strokeRate', Math.round(rate.value)) : '–'}</span><span className="text-lg leading-tight text-mist">strokes<br />a minute{rate?.source === 'estimated' ? ', est.' : ''}</span>{good && <Check aria-label="On target" size={30} strokeWidth={3.5} className="ml-auto text-zone" />}</div>
          <Meter rate={rate?.value ?? null} comfort={comfort} target={target} lanes={steering === 'cadence' ? lanes : 1} />
        </div>
      </div>
      <div className="glass grid grid-cols-4 gap-x-5 px-4 py-3 max-sm:w-full sm:gap-x-7 short:w-auto short:gap-x-4 short:px-3 short:py-2">
        {controller.plan.mode.kind !== 'explore' ? <div><span className="block leading-tight text-mist">Time</span><span className="figures block text-3xl font-semibold short:text-2xl tall:text-4xl">{clock(hud.activeTime)}</span></div> : metric('strokeCount', 'Strokes')}
        {metric('pace', 'Pace')}{metric('power', 'Watts')}{metric('heartRate', 'Heart')}
      </div>
    </div>
  )
}

/** The comfort range as a strip: one block per lane, a bright block for the target, a pointer for now. */
function Meter({ rate, comfort, target, lanes }: { rate: number | null; comfort: Range; target: Range | null; lanes: number }) {
  const lo = comfort.low - 3, span = comfort.high - comfort.low + 6, at = (v: number) => `${Math.min(100, Math.max(0, ((v - lo) / span) * 100))}%`
  return (
    <div aria-hidden className="relative mt-2 h-7 w-full min-w-60 short:mt-1 short:h-5 short:min-w-44">
      <div className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 rounded-full bg-black/45" />
      {Array.from({ length: lanes }, (_, i) => laneBand(i, lanes, comfort)).map((b, i) => <div key={i} className="absolute top-1/2 h-3 -translate-y-1/2 border-x border-deep bg-white/25" style={{ left: at(b.low), width: `${((b.high - b.low) / span) * 100}%` }} />)}
      {target && <div className="absolute top-1/2 h-5 -translate-y-1/2 rounded border-2 border-foam bg-zone transition-[left,width] duration-500" style={{ left: at(target.low), width: `${((target.high - target.low) / span) * 100}%` }} />}
      {rate !== null && rate > 0 && <div className="absolute inset-y-0 w-1.5 -translate-x-1/2 rounded bg-sun shadow-[0_0_0_2px_#071a1f] transition-[left] duration-300" style={{ left: at(rate) }} />}
    </div>
  )
}

function Sheet({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="absolute inset-0 grid touch-auto place-items-center overflow-auto bg-deep/45 p-4">
      <div role="dialog" aria-modal="true" aria-label={title} className="glass rise w-full max-w-md !bg-pool/95 p-6 short:p-4"><h2 className="mb-2 text-4xl short:text-3xl">{title}</h2>{children}</div>
    </div>
  )
}

function Ready({ controller, connection, onLeave }: { controller: SessionController; connection: string; onLeave: () => void }) {
  const app = useApp(), { plan } = controller, on = connection === 'streaming', { steering } = plan.engine
  const level = levelFor(useProfile()!.xp).level, best = app.bestScore(plan.mode)
  return (
    <Sheet title={plan.mode.label}>
      {plan.quest ? <p className="mb-3 text-lg"><span className="block text-mist">{plan.quest.giver}</span>“{plan.goal}”</p> : <p className="mb-3 text-lg">{plan.goal}</p>}
      {plan.engine.scored && <p className="mb-3 text-mist">You are level {level}{best !== null && `. Your best score here is ${best.toLocaleString('en')}`}.</p>}
      {!plan.engine.endless && plan.engine.scored && <p className="mb-4 text-mist">{{ cadence: 'Slower strokes take you left, quicker strokes take you right. After a few strokes, your own rhythm becomes the middle lane. The left and right arrow keys, or a tap on either side, also work at any time.', manual: 'Change lanes with the arrow keys, a tap on either side, or a controller.', auto: 'The boat finds its own lane. Just row.' }[steering]}</p>}
      {on ? <div className="grid gap-2.5">
        {!app.demo && <p className="rounded-xl bg-zone/15 px-4 py-3 text-lg">Take a stroke to begin.</p>}
        <Button look="primary" big autoFocus onClick={() => controller.start()}><PlayIcon aria-hidden size={22} />Start</Button>
        <Button big onClick={onLeave}>Not now</Button>
      </div> : <div className="grid gap-2.5">
        <SupportNotice />
        <Button look="primary" big onClick={() => void app.connectRower()} disabled={connection !== 'idle' && connection !== 'failed'}><Bluetooth aria-hidden size={20} />{connection === 'idle' || connection === 'failed' ? 'Connect my rower' : 'Connecting…'}</Button>
        <ConnectStatus />
        <Button big onClick={() => void app.connectDemo()}><Gamepad2 aria-hidden size={20} />Play with the demo rower</Button>
        <Button look="quiet" onClick={() => go('connect')}><Settings2 aria-hidden size={18} />Connection help</Button>
        <Button look="quiet" onClick={onLeave}>Not now</Button>
      </div>}
    </Sheet>
  )
}
