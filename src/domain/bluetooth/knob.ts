/** The four parts of the knob test. Going back to low at the end separates the knob from anything that just drifts. */
export const KNOB_STEPS = ['low', 'middle', 'high', 'lowAgain'] as const
export type KnobStep = (typeof KNOB_STEPS)[number]
export interface KnobPacket { step: KnobStep; channel: string; bytes: number[] }
export interface KnobFinding { channel: string; kind: number; byte: number; low: number; middle: number; high: number }

/** Bytes of a Rower Data record whose meaning is known and is not resistance. */
const RESISTANCE_BYTES = [17, 18]
const STEADY = 0.7

/** Looks for a byte that holds one value per knob position and returns when the knob does. */
export function findKnob(packets: KnobPacket[]): KnobFinding | null {
  const fields = new Map<string, { channel: string; kind: number; byte: number; values: Record<KnobStep, number[]> }>()
  for (const p of packets) {
    const standard = p.channel === '2ad1'
    if (standard && !(p.bytes[0] === 0xfe && p.bytes.length === 19)) continue
    // Private frames start with a marker and a type, so different types are never mixed up.
    const kind = standard ? 0 : (p.bytes[1] ?? 0)
    p.bytes.forEach((value, byte) => {
      if (standard && !RESISTANCE_BYTES.includes(byte)) return
      const key = `${p.channel}/${kind}/${p.bytes.length}/${byte}`
      const f = fields.get(key) ?? { channel: p.channel, kind, byte, values: { low: [], middle: [], high: [], lowAgain: [] } }
      f.values[p.step].push(value)
      fields.set(key, f)
    })
  }
  for (const f of fields.values()) {
    const [low, middle, high, again] = KNOB_STEPS.map(s => steady(f.values[s]))
    if (low == null || middle == null || high == null || low !== again) continue
    if ((low < middle && middle < high) || (low > middle && middle > high)) return { channel: f.channel, kind: f.kind, byte: f.byte, low, middle, high }
  }
  return null
}

/** The value a field held for most of a step, or null if it kept changing. */
function steady(values: number[]): number | null {
  if (values.length < 5) return null
  const count = new Map<number, number>()
  for (const v of values) count.set(v, (count.get(v) ?? 0) + 1)
  const [value, n] = [...count].reduce((a, b) => (b[1] > a[1] ? b : a))
  return n / values.length >= STEADY ? value : null
}
