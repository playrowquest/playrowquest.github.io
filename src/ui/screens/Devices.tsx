import { Bluetooth, ClipboardCopy, Download, FlaskConical, Gamepad2, Gauge, HeartPulse, Unplug } from 'lucide-react'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { DeviceState } from '../../application/deviceConnection'
import { parseRowerData } from '../../domain/bluetooth/ftms'
import { shortUuid, uuidName } from '../../domain/bluetooth/names'
import { quirkFor } from '../../domain/bluetooth/quirks'
import { fromHex } from '../../domain/bluetooth/protocol'
import type { SimControls } from '../../domain/telemetry/simulatedRower'
import { METRICS, type Frame, type Metric, type Readings } from '../../domain/telemetry/types'
import { formatMetric, METRIC_LABELS } from '../../domain/format'
import { Button, Choices, MetricCard, Notice, Page, Panel, Slider, Toggle } from '../components/kit'
import { go, useApp, useAppState, useHeart, useRower } from '../context'

const PHASES: Record<DeviceState['connection']['phase'], string> = {
  idle: 'Not connected', requesting: 'Waiting for you to choose a device', connecting: 'Connecting', discovering: 'Looking for rowing data',
  streaming: 'Connected', reconnecting: 'Connection lost, trying again', failed: 'Could not connect',
}
const busy = (p: DeviceState['connection']['phase']) => ['requesting', 'connecting', 'discovering', 'reconnecting'].includes(p)

export function useReadings(): { readings: Readings; rowing: boolean; silent: boolean } {
  const app = useApp()
  const read = useCallback(() => { const now = app.ports.clock.now(), silence = app.hub.silence(now); return { readings: app.hub.read(now), rowing: app.hub.isRowing(now), silent: silence === null || silence > 6000 } }, [app])
  const [state, set] = useState(read)
  useEffect(() => { const t = setInterval(() => set(read()), 300); return () => clearInterval(t) }, [read])
  return state
}

export function SupportNotice() {
  const support = useAppState(s => s.support)
  if (!support || support.ok) return null
  return <Notice tone="warn">{{
    unsupported: <>This browser cannot use Bluetooth. Open RowQuest in Chrome or Edge on Windows, Mac, ChromeOS or Android. On iPhone and iPad, a Bluetooth browser such as Bluefy may work. The demo rower works everywhere.</>,
    ipad: <>Safari and Chrome on iPad cannot use Bluetooth. Install a Bluetooth browser such as Bluefy from the App Store and open this same address in it. The demo rower works here.</>,
    insecure: <>Bluetooth needs a secure address. Open RowQuest through https:// or http://localhost.</>,
    embedded: <>This hosted preview cannot use Bluetooth. Play here with the demo rower. To use your rowing machine, open RowQuest in its own Chrome or Edge tab from your computer or your own site.</>,
    'bluetooth-off': <>Bluetooth seems to be off, or this computer has none. Turn it on and reload.</>,
  }[support.reason]}</Notice>
}

export function Connect() {
  const app = useApp(), rower = useRower(s => s), heart = useHeart(s => s), inPlay = useAppState(s => s.controller !== null), support = useAppState(s => s.support)
  const last = useAppState(s => s.settings.device.lastRower)
  const { phase, error, attempt } = rower.connection, quirk = quirkFor(rower.name)
  return (
    <Page title="Connect" back={inPlay ? 'play' : 'menu'}>
      <div className="space-y-4">
        <SupportNotice />
        <Panel title="Rowing machine">
          <p role="status" className="mb-1 text-lg">{PHASES[phase]}{rower.name && phase !== 'idle' ? `: ${rower.name}` : ''}{phase === 'reconnecting' ? ` (attempt ${attempt + 1} of 5)` : ''}{phase === 'connecting' && attempt > 0 ? ` (try ${attempt + 1} of 5). Keep pulling the handle so the rower stays awake.` : ''}</p>
          {error && <p role="alert" className="mb-2 text-ember">{error}</p>}
          {phase === 'streaming' && rower.protocol && <p className="mb-2 text-mist">{rower.protocol.name}{rower.protocol.experimental ? '. Support for this machine is experimental, so compare the numbers with its own screen.' : ''}</p>}
          {phase === 'streaming' && quirk && <p className="mb-2 text-mist">{quirk.machine} recognised. {quirk.note}</p>}
          {phase === 'idle' && <p className="mb-2 text-mist">Wake the machine, close the maker’s own app, then connect.{last ? ` Last time you used ${last}.` : ''}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {phase === 'streaming' || busy(phase)
              ? <><Button onClick={() => app.dropRower()}><Unplug aria-hidden size={18} />{phase === 'streaming' ? 'Disconnect' : 'Cancel'}</Button>{phase === 'streaming' && <Button look="primary" onClick={() => go(inPlay ? 'play' : 'menu')}>{inPlay ? 'Back to the boat' : 'Choose a mode'}</Button>}</>
              : <><Button look="primary" big disabled={support?.ok === false && support.reason !== 'bluetooth-off'} onClick={() => void app.connectRower()}><Bluetooth aria-hidden size={20} />Connect a rower</Button><Button big onClick={() => void app.connectDemo()}><Gamepad2 aria-hidden size={20} />Use the demo rower</Button></>}
          </div>
        </Panel>
        {phase === 'streaming' && !app.demo && <Panel title="Resistance knob"><p className="mb-3 text-mist">Find out whether the knob could steer the boat. A voice guides you for about two minutes.</p><Button onClick={() => go('knob')}><Gauge aria-hidden size={18} />Start the knob test</Button></Panel>}
        {app.demo && phase === 'streaming' && <Panel title="Demo rower"><DemoControls /></Panel>}
        <Panel title="Heart rate monitor (optional)">
          <p role="status">{PHASES[heart.connection.phase]}{heart.name && heart.connection.phase !== 'idle' ? `: ${heart.name}` : ''}</p>
          {heart.connection.error && <p role="alert" className="text-ember">{heart.connection.error}</p>}
          <p className="mb-3 mt-1 text-mist">For your own information only. It never changes the game or your score, and sensor readings are not medically accurate.</p>
          {heart.connection.phase === 'streaming' || busy(heart.connection.phase) ? <Button onClick={() => app.heart.disconnect()}><Unplug aria-hidden size={18} />Disconnect</Button>
            : <Button disabled={support?.ok === false && support.reason !== 'bluetooth-off'} onClick={() => void app.connectHeart()}><HeartPulse aria-hidden size={18} />Connect a monitor</Button>}
        </Panel>
        <Button look="quiet" onClick={() => go('lab')}><FlaskConical aria-hidden size={19} />Trouble connecting? Open the Device Lab</Button>
      </div>
    </Page>
  )
}

export function useDemo(): SimControls | null {
  const app = useApp()
  useRower(s => s.connection.phase)
  const demo = app.demo
  return useSyncExternalStore(f => demo?.subscribeControls(f) ?? (() => undefined), () => demo?.controls ?? null)
}
export function DemoControls({ lab }: { lab?: boolean }) {
  const app = useApp(), c = useDemo(), demo = app.demo
  if (!demo || !c) return null
  const sends = [['strokeRate', 'Stroke rate'], ['power', 'Power'], ['heartRate', 'Heart rate'], ['resistance', 'Resistance']] as const
  return <>
    <p className="text-mist">It rows by itself during play. Change its stroke rate to steer.</p>
    <Choices label="How it rows" value={c.style} onChange={style => demo.set({ style })} options={[{ value: 'natural', name: 'Natural' }, { value: 'steady', name: 'Perfectly steady' }, { value: 'tap', name: 'I tap each stroke' }]} />
    {c.style !== 'tap' && <Slider label="Stroke rate" min={14} max={34} value={c.rate} show={`${c.rate} spm`} onChange={rate => demo.set({ rate })} />}
    {lab && <>
      <Toggle label="Row now" checked={c.rowing} onChange={rowing => demo.set({ rowing })} />
      <h3 className="mt-3 text-xl">Data it sends</h3>
      <div className="sm:grid sm:grid-cols-2 sm:gap-x-8">{sends.map(([k, name]) => <Toggle key={k} label={name} checked={c.sends[k]} onChange={v => demo.set({ sends: { ...c.sends, [k]: v } })} />)}</div>
      <Button className="mt-2" onClick={() => demo.drop()}><Unplug aria-hidden size={18} />Lose the connection for 3 seconds</Button>
    </>}
  </>
}

const show = (f: Frame) => Object.entries(f).map(([k, v]) => `${METRIC_LABELS[k as Metric].name} ${formatMetric(k as Metric, v)}`).join(', ') || 'no usable values'
export function DeviceLab() {
  const app = useApp(), rower = useRower(s => s), showAll = useAppState(s => s.settings.device.showAll), support = useAppState(s => s.support)
  const { readings, rowing, silent } = useReadings()
  const [hex, setHex] = useState(''), [copied, setCopied] = useState('')
  const phase = rower.connection.phase, decoded = hex.trim() ? fromHex(hex) : null
  const report = () => JSON.stringify({
    app: 'RowQuest Device Lab', browser: navigator.userAgent, device: rower.name, simulated: rower.simulated, state: rower.connection, protocol: rower.protocol,
    services: rower.services, packets: rower.packets, recent: rower.log.slice(0, 20).map(({ hex: h, characteristic, frame, warnings }) => ({ characteristic, hex: h, frame, warnings })),
  }, null, 2)
  return (
    <Page title="Device Lab" back="connect" intro="See exactly what a machine offers and sends. RowQuest only listens. It never sends commands to your machine." wide
      actions={<><Button onClick={() => void app.ports.platform.copy(report()).then(ok => setCopied(ok ? 'Report copied.' : 'Copying was blocked. Use Save instead.'))}><ClipboardCopy aria-hidden size={18} />Copy report</Button><Button onClick={() => app.ports.platform.saveFile('rowquest-device-report.json', 'application/json', report())}><Download aria-hidden size={18} />Save</Button></>}>
      {copied && <p role="status" className="mb-3">{copied}</p>}
      <div className="space-y-4">
        <SupportNotice />
        <Panel title="Connection">
          <p role="status" className="text-lg">{PHASES[phase]}{rower.name && phase !== 'idle' ? `: ${rower.name}` : ''}{phase === 'streaming' && (silent ? '. Waiting for strokes.' : rowing ? '. Receiving strokes.' : '. Receiving data, nobody rowing.')}</p>
          {rower.connection.error && <p role="alert" className="mt-1 text-ember">{rower.connection.error}</p>}
          <p className="text-mist">{rower.packets} packets received</p>
          <Toggle label="Show every Bluetooth device" hint="Turn on if your rower is missing from the browser’s list." checked={showAll} onChange={v => app.change(s => ({ ...s, device: { ...s.device, showAll: v } }))} />
          <div className="mt-2 flex flex-wrap gap-2">
            {phase === 'streaming' || busy(phase) ? <Button onClick={() => app.dropRower()}><Unplug aria-hidden size={18} />Disconnect</Button>
              : <><Button look="primary" disabled={support?.ok === false && support.reason !== 'bluetooth-off'} onClick={() => void app.connectRower()}><Bluetooth aria-hidden size={18} />Find a device</Button><Button onClick={() => void app.connectDemo()}><Gamepad2 aria-hidden size={18} />Demo rower</Button></>}
          </div>
        </Panel>
        {app.demo && phase === 'streaming' && <Panel title="Demo rower"><DemoControls lab /></Panel>}
        <section><h2 className="mb-3 text-2xl">Readings</h2><div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">{METRICS.filter(m => !['energy', 'remainingTime'].includes(m)).map(m => <MetricCard key={m} metric={m} reading={readings[m]} />)}</div></section>
        <Panel title="Services on this device">
          {rower.services.length === 0 ? <p className="text-mist">Connect a device to list them. The browser only reveals services RowQuest asked for.</p> : (
            <ul className="space-y-3">{rower.services.map(s => <li key={s.uuid}><p className="font-medium">{uuidName(s.uuid)} <code className="break-all text-mist">{shortUuid(s.uuid)}</code></p><ul className="ml-4 text-mist">{s.characteristics.map((c, i) => <li key={i}>{uuidName(c.uuid)} <code className="break-all">{shortUuid(c.uuid)}</code> {c.properties.join(', ')}</li>)}</ul></li>)}</ul>
          )}
        </Panel>
        <Panel title="Latest packets">
          {rower.log.length === 0 ? <p className="text-mist">Nothing received yet.</p> : <ul className="max-h-80 space-y-2 overflow-auto">{rower.log.slice(0, 12).map((l, i) => <li key={i} className="border-t border-(--line) pt-2"><code className="block break-all text-zone">{l.hex}</code><span className="text-mist">{show(l.frame)}</span>{l.warnings.map(w => <span key={w} className="block text-ember">{w}</span>)}</li>)}</ul>}
        </Panel>
        <Panel title="Decode a packet by hand">
          <label htmlFor="hex" className="block text-mist">Paste FTMS Rower Data bytes as hex, for example 2c 00 2c 0a 00 e8 03 00 96 00 78 00</label>
          <input id="hex" value={hex} onChange={e => setHex(e.target.value)} spellCheck={false} autoComplete="off" className="mt-2 min-h-12 w-full rounded-xl border border-(--line) bg-deep/70 px-4 font-mono" />
          {hex.trim() && <p role="status" className="mt-2">{decoded ? (() => { const r = parseRowerData(decoded); return <>{show(r.frame)}{r.warnings.map(w => <span key={w} className="block text-ember">{w}</span>)}</> })() : 'That is not a whole number of hex bytes.'}</p>}
        </Panel>
      </div>
    </Page>
  )
}
