import { uuid } from './protocol'
import type { MachineTraits } from '../telemetry/hub'
import type { Frame, Metric } from '../telemetry/types'

/** Known faults in what a machine reports, matched by the name it advertises. */
interface Quirk { match: RegExp; machine: string; paceFactor: number; notSent: Metric[]; traits: MachineTraits; extra: { service: string; characteristics: string[] } | null; note: string }

/** Merach's own data channel. Only listened to, for the knob test and the Device Lab. */
export const MERACH_SERVICE = uuid(0xfff0)

const QUIRKS: Quirk[] = [
  {
    match: /^MRK-CRYDN-/i, machine: 'Merach Q1S', paceFactor: 2, notSent: ['resistance'],
    // Recorded stroke rates are only ever 0, 9, 18 or 27, seconds late, and pace is that number times 5 m a stroke.
    traits: { coarseRate: true, metresPerStroke: 5 },
    extra: { service: MERACH_SERVICE, characteristics: [uuid(0xfff1)] },
    note: 'This rower only sends stroke rate in steps of 9 and a few seconds late, so RowQuest times your strokes itself and marks the result as estimated. It does not send the resistance setting.',
  },
]
export const quirkFor = (name: string | null): Quirk | null => QUIRKS.find(q => q.match.test(name ?? '')) ?? null

const MIN_METRES = 30
const MIN_SECONDS = 12

/**
 * Cleans the frames of one connected machine. The pace correction starts from what is known about the model, then
 * checks itself against the distance the machine reports, so another firmware, or another model with the same
 * fault, still ends up right.
 */
export class FrameCorrector {
  factor: number
  private readonly notSent: Metric[]
  private from: { at: number; distance: number } | null = null
  private claimed = 0
  private last: { at: number; pace: number } | null = null
  private distance: number | null = null

  constructor(name: string | null) {
    const quirk = quirkFor(name)
    this.factor = quirk?.paceFactor ?? 1
    this.notSent = quirk?.notSent ?? []
  }

  apply(frame: Frame, at: number): Frame {
    const out = { ...frame }
    // A fault in one field must not hide a real value, so only a constant zero is dropped.
    for (const m of this.notSent) if (out[m] === 0) delete out[m]
    this.check(frame, at)
    if (out.pace !== undefined) out.pace *= this.factor
    return out
  }

  private check(f: Frame, at: number) {
    if (f.strokeRate === 0) { this.restart(); return }
    if (this.last) this.claimed += (500 / this.last.pace) * Math.min(3, (at - this.last.at) / 1000)
    if (f.pace) this.last = { at, pace: f.pace }
    else if (this.last) this.last = { ...this.last, at }
    if (f.distance === undefined || f.distance === this.distance) return
    // Some machines count in steps of 10 m, so measure only from one step to another.
    const reset = this.distance !== null && f.distance < this.distance
    this.distance = f.distance
    if (reset || !this.from || !this.last) { this.from = this.last ? { at, distance: f.distance } : null; this.claimed = 0; return }
    const metres = f.distance - this.from.distance
    if (metres < MIN_METRES || at - this.from.at < MIN_SECONDS * 1000) return
    const ratio = this.claimed / metres
    if (ratio > 1.6 && ratio < 2.6) this.factor = 2
    else if (ratio > 0.7 && ratio < 1.4) this.factor = 1
    this.from = { at, distance: f.distance }
    this.claimed = 0
  }
  private restart() { this.from = null; this.last = null; this.claimed = 0 }
}
