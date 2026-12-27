import { ClipboardCopy, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { KnobTest } from '../../application/knobTest'
import { KNOB_WORDS } from '../../content/spoken'
import { KNOB_STEPS } from '../../domain/bluetooth/knob'
import { Button, Page, Panel } from '../components/kit'
import { go, useApp, useRower } from '../context'

export function Knob() {
  const app = useApp(), [round, setRound] = useState(0), [test, setTest] = useState<KnobTest | null>(null)
  useEffect(() => {
    const t = new KnobTest({ rower: app.rower, hub: app.hub, clock: app.ports.clock, voice: app.ports.voice, platform: app.ports.platform })
    setTest(t)
    const timer = setInterval(() => t.tick(), 200)
    return () => { clearInterval(timer); t.close() }
  }, [app, round])
  return <Page title="Knob test" back="connect" intro="Finds out whether your rower tells RowQuest where the resistance knob is. It takes about two minutes, and a voice guides you.">{test && <Steps test={test} again={() => setRound(round + 1)} />}</Page>
}

function Steps({ test, again }: { test: KnobTest; again: () => void }) {
  const app = useApp(), s = useStore(test.store), connected = useRower(r => r.connection.phase === 'streaming'), [note, setNote] = useState('')
  if (!connected && s.phase === 'waiting') return <Panel><p className="mb-4 text-2xl">First connect your rower.</p><Button look="primary" big onClick={() => go('connect')}>Go to Connect</Button></Panel>
  if (s.phase === 'waiting') return <Panel><p role="status" className="font-display text-5xl font-semibold">Start rowing gently</p><p className="mt-3 text-xl text-mist">The test begins by itself when your strokes arrive.</p></Panel>
  if (s.phase === 'lost') return <Panel><p role="alert" className="mb-4 text-2xl">The connection was lost, so the test stopped.</p><Button look="primary" big onClick={() => go('connect')}>Reconnect</Button></Panel>
  if (s.phase === 'done') return (
    <Panel>
      <p role="status" className="font-display text-4xl font-semibold">{s.finding ? 'Yes, your rower sends the knob' : 'Your rower does not send the knob'}</p>
      <p className="mb-5 mt-3 text-xl text-mist">{s.finding ? `Low, middle and high arrived as ${s.finding.low}, ${s.finding.middle} and ${s.finding.high}.` : `RowQuest checked ${s.packets} packets and nothing followed the knob. Your stroke rate, the arrow keys or a clicker can steer instead.`}</p>
      <div className="flex flex-wrap gap-2"><Button look="primary" big onClick={() => void app.ports.platform.copy(test.report()).then(ok => setNote(ok ? 'Result copied.' : 'Copying was blocked by the browser.'))}><ClipboardCopy aria-hidden size={20} />Copy the result</Button><Button big onClick={again}><RotateCcw aria-hidden size={20} />Test again</Button></div>
      {note && <p role="status" className="mt-3">{note}</p>}
    </Panel>
  )
  return (
    <Panel>
      <p className="text-2xl text-mist">{s.phase === 'turn' ? 'Turn the knob to' : 'Keep rowing with the knob at'}</p>
      <p role="status" data-step={s.step} className="font-display text-7xl font-bold text-sun sm:text-9xl">{KNOB_WORDS[KNOB_STEPS[s.step]!].title}</p>
      <p className="figures mt-4 text-5xl">{s.left} s</p>
      <ol className="mt-6 flex gap-2" aria-label="Steps">{KNOB_STEPS.map((k, i) => <li key={k} className={`h-3 grow rounded-full ${i < s.step ? 'bg-zone' : i === s.step ? 'bg-sun' : 'bg-white/20'}`}><span className="sr-only">{KNOB_WORDS[k].title}{i < s.step ? ', done' : ''}</span></li>)}</ol>
      <p className="mt-4 text-xl text-mist">Same easy rhythm the whole time. {s.packets} packets recorded.</p>
    </Panel>
  )
}
