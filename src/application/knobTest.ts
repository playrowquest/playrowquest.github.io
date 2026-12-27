import { createStore } from 'zustand/vanilla'
import { shortUuid } from '../domain/bluetooth/names'
import { findKnob, KNOB_STEPS, type KnobFinding, type KnobPacket, type KnobStep } from '../domain/bluetooth/knob'
import type { TelemetryHub } from '../domain/telemetry/hub'
import type { DeviceConnection } from './deviceConnection'
import type { Clock, Platform, Voice } from './ports'

export interface KnobState { phase: 'waiting' | 'turn' | 'hold' | 'done' | 'lost'; step: number; left: number; packets: number; channels: string[]; finding: KnobFinding | null }
export const KNOB_WORDS: Record<KnobStep, { title: string; say: string }> = {
  low: { title: 'Lowest', say: 'Good. I can feel your strokes. Set the knob to the lowest setting and row gently.' },
  middle: { title: 'Middle', say: 'Turn the knob to the middle. Keep the same rhythm.' },
  high: { title: 'Highest', say: 'Turn the knob to the highest setting. Same rhythm, take it easy.' },
  lowAgain: { title: 'Lowest again', say: 'Last one. Turn the knob back to the lowest setting.' },
}
const TURN_SECONDS = 8
const HOLD_SECONDS = 20

/** Walks the player through the knob positions, and only starts once strokes really arrive. */
export class KnobTest {
  readonly store = createStore<KnobState>(() => ({ phase: 'waiting', step: 0, left: 0, packets: 0, channels: [], finding: null }))
  private packets: KnobPacket[] = []
  private until = 0
  private readonly stopListening: () => void
  private readonly d: { rower: DeviceConnection; hub: TelemetryHub; clock: Clock; voice: Voice; platform: Platform }

  constructor(d: KnobTest['d']) {
    this.d = d
    d.platform.keepAwake(true)
    this.stopListening = d.rower.tap(p => {
      const s = this.store.getState(), channel = shortUuid(p.characteristic).replace('0x', '').toLowerCase()
      if (!s.channels.includes(channel)) this.store.setState({ channels: [...s.channels, channel] })
      if (s.phase !== 'hold') return
      this.packets.push({ step: KNOB_STEPS[s.step]!, channel, bytes: Array.from({ length: p.data.byteLength }, (_, i) => p.data.getUint8(i)) })
      this.store.setState({ packets: this.packets.length })
    })
  }

  tick(): void {
    const s = this.store.getState(), now = this.d.clock.now()
    if (s.phase === 'done' || s.phase === 'lost') return
    if (s.phase !== 'waiting' && this.d.rower.phase !== 'streaming') { this.store.setState({ phase: 'lost' }); this.speak('The connection was lost. You can stop rowing.'); return }
    if (s.phase === 'waiting') { if (this.d.rower.phase === 'streaming' && this.d.hub.isRowing(now)) this.turn(0, now); return }
    const left = Math.max(0, Math.ceil((this.until - now) / 1000))
    if (left !== s.left) this.store.setState({ left })
    if (now < this.until) return
    if (s.phase === 'turn') { this.until = now + HOLD_SECONDS * 1000; this.store.setState({ phase: 'hold', left: HOLD_SECONDS }) }
    else if (s.step + 1 < KNOB_STEPS.length) this.turn(s.step + 1, now)
    else { this.store.setState({ phase: 'done', finding: findKnob(this.packets) }); this.speak('All done. Thank you. You can stop rowing.') }
  }

  private turn(step: number, now: number) {
    this.until = now + TURN_SECONDS * 1000
    this.store.setState({ phase: 'turn', step, left: TURN_SECONDS })
    this.speak(KNOB_WORDS[KNOB_STEPS[step]!].say)
  }
  private speak(text: string) { this.d.voice.stop(); void this.d.voice.say(text) }

  /** Everything recorded, short enough to paste into a message: each different packet once per step. */
  report(): string {
    const seen = new Map<string, number>()
    for (const p of this.packets) { const k = `${p.step} ${p.channel} ${p.bytes.map(b => b.toString(16).padStart(2, '0')).join('')}`; seen.set(k, (seen.get(k) ?? 0) + 1) }
    const { finding, channels } = this.store.getState()
    return `RowQuest knob test\nfound: ${finding ? JSON.stringify(finding) : 'no'}\nchannels: ${channels.join(' ')}\n${[...seen].map(([k, n]) => `${k} x${n}`).join('\n')}`
  }
  close(): void { this.stopListening(); this.d.voice.stop(); this.d.platform.keepAwake(false) }
}
