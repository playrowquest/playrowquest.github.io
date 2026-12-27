import type { Voice } from '../../application/ports'
import type { AudioSettings } from '../../application/settings'
import { lineId } from '../../content/spoken'
import type { AudioOutput } from './output'

/** Plays the coach's recordings, which come with the game. A line without a recording stays a caption, never a robot. */
export class RecordedVoice implements Voice {
  private settings: AudioSettings | null = null
  private playing: { source: AudioBufferSourceNode; done: () => void } | null = null
  private gain: GainNode | null = null
  private generation = 0
  private readonly loaded = new Map<string, Promise<AudioBuffer | null>>()
  private readonly output: AudioOutput
  private readonly onSpeaking: (on: boolean) => void
  constructor(output: AudioOutput, onSpeaking: (on: boolean) => void) { this.output = output; this.onSpeaking = onSpeaking }

  configure(a: AudioSettings) {
    this.settings = a
    if (this.gain) this.gain.gain.setTargetAtTime(a.voiceVolume * 1.5, this.gain.context.currentTime, 0.05)
    if (a.silent) this.stop()
  }

  private load(ctx: AudioContext, text: string, voice: string): Promise<AudioBuffer | null> {
    const file = `./voice/${voice}/${lineId(text)}.mp3`
    let buffer = this.loaded.get(file)
    if (!buffer) {
      buffer = fetch(file).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(file)))).then(b => ctx.decodeAudioData(b)).catch(() => { this.loaded.delete(file); return null })
      this.loaded.set(file, buffer)
    }
    return buffer
  }

  async say(text: string): Promise<void> {
    const { settings } = this, ctx = this.output.context()
    this.stop()
    if (!ctx || !settings || settings.silent || settings.voiceVolume === 0) return
    const generation = this.generation
    const buffer = await this.load(ctx, text, settings.voice)
    if (!buffer || generation !== this.generation || ctx.state !== 'running') return
    if (!this.gain) { this.gain = ctx.createGain(); this.gain.connect(ctx.destination) }
    this.gain.gain.value = this.settings!.voiceVolume * 1.5
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(this.gain)
    this.onSpeaking(true)
    await new Promise<void>(resolve => {
      const done = () => { if (this.playing?.source === source) { this.playing = null; this.onSpeaking(false) } resolve() }
      this.playing = { source, done }
      source.onended = done
      source.start()
    })
  }
  stop() {
    this.generation++
    const p = this.playing
    if (!p) return
    p.source.onended = null
    p.source.stop()
    p.done()
  }
}
