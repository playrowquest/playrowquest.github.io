import type { Ambient, Cue } from '../../application/ports'
import type { AudioSettings, SoundId } from '../../application/settings'
import type { Ambience, Weather } from '../../content/worlds'
import type { AudioOutput } from './output'

/** Filter settings for each kind of moving air or water. Everything is shaped noise. */
const BEDS: Record<'water' | 'wind' | 'rain' | 'waves' | 'forest' | 'rush', { type: BiquadFilterType; freq: number; q: number; gain: number; drift: number; every: number }> = {
  water: { type: 'bandpass', freq: 620, q: 0.5, gain: 0.32, drift: 0.35, every: 1.3 },
  wind: { type: 'bandpass', freq: 330, q: 0.9, gain: 0.3, drift: 0.8, every: 3.5 },
  rain: { type: 'highpass', freq: 2400, q: 0.3, gain: 0.13, drift: 0.2, every: 2 },
  waves: { type: 'lowpass', freq: 520, q: 0.4, gain: 0.42, drift: 0.9, every: 4.2 },
  // Air and water rushing past. Its level follows energy(), so it builds while the player is in flow.
  rush: { type: 'bandpass', freq: 260, q: 0.35, gain: 0.55, drift: 0.25, every: 1.7 },
  forest: { type: 'bandpass', freq: 3100, q: 0.6, gain: 0.06, drift: 0.9, every: 2.6 },
}
type Bed = keyof typeof BEDS

/** Environmental sound made from noise. There is no music, beat, melody or instrument anywhere in this file. */
export class NoiseAmbient implements Ambient {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private noise!: AudioBuffer
  private beds = new Map<Bed, { out: GainNode; level: GainNode; source: AudioBufferSourceNode; timer: ReturnType<typeof setInterval> }>()
  private birds: ReturnType<typeof setTimeout> | null = null
  private settings: AudioSettings | null = null
  private strength = 0
  private ducked = false
  private previewing: Bed | null = null
  private previewTimer: ReturnType<typeof setTimeout> | null = null
  private wanted: Set<Bed | 'birds'> = new Set()

  private readonly output: AudioOutput
  constructor(output: AudioOutput) { this.output = output }

  unlock() {
    const ctx = this.output.unlock()
    if (!ctx || this.ctx) return
    this.ctx = ctx
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate)
    const d = this.noise.getChannelData(0)
    let brown = 0
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; brown = (brown + 0.03 * w) / 1.03; d[i] = w * 0.35 + brown * 3 }
    this.apply()
  }

  configure(a: AudioSettings) { this.settings = a; this.apply() }

  place(sounds: Ambience[] | null, weather: Weather | null, lively = false) {
    this.wanted = new Set(sounds ?? [])
    this.strength = 0
    if (lively) this.wanted.add('rush')
    if (weather === 'rain') { this.wanted.add('rain'); this.wanted.delete('birds') }
    if (weather === 'snow' || weather === 'dust') this.wanted.add('wind')
    this.apply()
  }

  energy(level: number) {
    if (Math.abs(level - this.strength) < 0.03) return
    this.strength = level
    const rush = this.beds.get('rush')
    if (rush && this.ctx) rush.out.gain.setTargetAtTime(level, this.ctx.currentTime, 1.5)
  }
  preview(sound: SoundId) {
    this.unlock()
    if (!this.settings || this.settings.silent) return
    if (this.previewTimer !== null) clearTimeout(this.previewTimer)
    this.previewing = null
    this.apply()
    if (sound === 'splashes') { for (const t of [0, 0.9, 1.8]) this.burst(1000, 0.7, 0.55, 0.45, t); return }
    if (sound === 'birds') { this.chirp(); setTimeout(() => this.chirp(), 1100); return }
    if (sound === 'interface') { this.play('checkpoint'); setTimeout(() => this.play('glint'), 700); setTimeout(() => this.play('glint'), 1000); return }
    this.previewing = sound
    this.apply()
    this.previewTimer = setTimeout(() => { this.previewing = null; this.previewTimer = null; this.apply() }, 3500)
  }

  duck(on: boolean) { this.ducked = on; this.level() }
  private level() {
    const { ctx, settings } = this
    if (ctx && settings) this.master.gain.setTargetAtTime(settings.silent ? 0 : settings.volume * (this.ducked ? 0.4 : 1), ctx.currentTime, 0.25)
  }

  private on(id: SoundId) { return !!this.settings && !this.settings.silent && this.settings.on[id] }

  private apply() {
    const { ctx, settings } = this
    if (!ctx || !settings) return
    this.level()
    for (const bed of Object.keys(BEDS) as Bed[]) {
      const play = (this.wanted.has(bed) && this.on(bed)) || (this.previewing === bed && !settings.silent)
      if (play && !this.beds.has(bed)) this.startBed(ctx, bed)
      if (!play && this.beds.has(bed)) this.stopBed(ctx, bed)
    }
    const sing = this.wanted.has('birds') && this.on('birds')
    if (sing && this.birds === null) this.nextBird()
    if (!sing && this.birds !== null) { clearTimeout(this.birds); this.birds = null }
  }

  private startBed(ctx: AudioContext, bed: Bed) {
    const b = BEDS[bed]
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), level = ctx.createGain(), out = ctx.createGain()
    source.buffer = this.noise
    source.loop = true
    filter.type = b.type
    filter.frequency.value = b.freq
    filter.Q.value = b.q
    level.gain.value = b.gain
    out.gain.value = 0
    out.gain.setTargetAtTime(bed === 'rush' && this.previewing !== 'rush' ? this.strength : 1, ctx.currentTime, this.previewing === bed ? 0.25 : 1.2)
    source.connect(filter).connect(level).connect(out).connect(this.master)
    source.start(0, Math.random() * 4)
    // Wander at random so that it breathes like weather and never repeats like a beat.
    const timer = setInterval(() => {
      const t = ctx.currentTime
      level.gain.setTargetAtTime(b.gain * (1 - b.drift / 2 + (Math.random() - 0.5) * b.drift), t, b.every / 2)
      filter.frequency.setTargetAtTime(b.freq * (0.8 + Math.random() * 0.5), t, b.every)
    }, b.every * 1000)
    this.beds.set(bed, { out, level, source, timer })
  }
  private stopBed(ctx: AudioContext, bed: Bed) {
    const b = this.beds.get(bed)!
    clearInterval(b.timer)
    b.out.gain.setTargetAtTime(0, ctx.currentTime, 0.4)
    b.source.stop(ctx.currentTime + 2)
    this.beds.delete(bed)
  }

  private nextBird() {
    this.birds = setTimeout(() => { this.chirp(); this.nextBird() }, 2500 + Math.random() * 9000)
  }
  private chirp() {
    const { ctx } = this
    if (!ctx || document.hidden) return
    let t = ctx.currentTime
    const pan = ctx.createStereoPanner()
    pan.pan.value = Math.random() * 1.6 - 0.8
    pan.connect(this.master)
    for (let i = 0, n = 1 + Math.floor(Math.random() * 4); i < n; i++) {
      const f = 2600 + Math.random() * 1900
      this.sweep(ctx, t, f, f * (0.75 + Math.random() * 0.6), 0.05 + Math.random() * 0.07, 0.035, pan)
      t += 0.08 + Math.random() * 0.17
    }
  }

  private sweep(ctx: AudioContext, t: number, from: number, to: number, length: number, gain: number, out: AudioNode) {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(to, t + length)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(gain, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    o.connect(g).connect(out)
    o.start(t)
    o.stop(t + length + 0.02)
  }
  private burst(freq: number, q: number, length: number, gain: number, delay = 0) {
    const { ctx } = this
    if (!ctx) return
    const t = ctx.currentTime + delay
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = this.noise
    f.type = 'bandpass'
    f.frequency.setValueAtTime(freq, t)
    f.frequency.exponentialRampToValueAtTime(freq * 0.5, t + length)
    f.Q.value = q
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(gain, t + Math.min(0.03, length / 4))
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    s.connect(f).connect(g).connect(this.master)
    s.start(t, Math.random() * 4)
    s.stop(t + length + 0.05)
  }

  splash(strength: number) {
    if (!this.on('splashes')) return
    this.burst(900 + Math.random() * 300, 0.7, 0.55, 0.25 + strength * 0.3)
  }

  /** Short water and wood sounds, single events without pitch relations. */
  cue(c: Cue) { if (this.on('interface')) this.play(c) }
  private play(c: Cue) {
    const { ctx } = this
    if (!ctx) return
    switch (c) {
      case 'glint': this.sweep(ctx, ctx.currentTime, 480 + Math.random() * 160, 1150, 0.07, 0.14, this.master); break // a water drop
      case 'checkpoint': this.burst(420, 5, 0.14, 1.1); this.burst(1500, 0.5, 0.7, 0.2, 0.05); break
      case 'good': this.burst(700, 4, 0.1, 0.8); break
      case 'bump': this.burst(140, 2, 0.28, 1.4); break
      case 'missed': break
      case 'finish': this.burst(1300, 0.4, 1.6, 0.4); this.burst(420, 5, 0.14, 1); break
      case 'press': this.burst(1800, 3, 0.035, 0.25); break
    }
  }
}
