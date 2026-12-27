import type { KnobStep } from '../domain/bluetooth/knob'
import { CALM_TALKS, CUES, TALKS } from './coach'

export const KNOB_WORDS: Record<KnobStep, { title: string; say: string }> = {
  low: { title: 'Lowest', say: 'Good. I can feel your strokes. Set the knob to the lowest setting and row gently.' },
  middle: { title: 'Middle', say: 'Turn the knob to the middle. Keep the same rhythm.' },
  high: { title: 'Highest', say: 'Turn the knob to the highest setting. Same rhythm, take it easy.' },
  lowAgain: { title: 'Lowest again', say: 'Last one. Turn the knob back to the lowest setting.' },
}
export const KNOB_LOST = 'The connection was lost. You can stop rowing.'
export const KNOB_END = 'All done. Thank you. You can stop rowing.'

export const VOICES = [{ id: 'heart', name: 'Warm, a woman' }, { id: 'michael', name: 'Calm, a man' }] as const
export type VoiceId = (typeof VOICES)[number]['id']

/** Every line that is ever said aloud. Each has a recording in public/voice, made by scripts/record-voices.py. */
export const SPOKEN: string[] = [...new Set([...TALKS.flat(), ...CALM_TALKS.flat(), ...Object.values(CUES).flat(), ...Object.values(KNOB_WORDS).map(w => w.say), KNOB_LOST, KNOB_END])]

/** File name of a line: a short fingerprint of its words, so a changed line can never play an old recording. */
export function lineId(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(16).padStart(8, '0')
}
