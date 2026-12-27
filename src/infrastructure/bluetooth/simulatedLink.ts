import type { Clock, DemoRower, Packet, RowerLink, ServiceInfo } from '../../application/ports'
import { encodeRowerData, FTMS_SERVICE, ROWER_DATA } from '../../domain/bluetooth/ftms'
import { SimulatedRower, type SimControls } from '../../domain/telemetry/simulatedRower'

const PACKET_MS = 500

/** The demo rower. It sends genuine FTMS bytes, so everything after this class behaves as with hardware. */
export class SimulatedLink implements RowerLink, DemoRower {
  readonly source = 'simulated'
  private rower = new SimulatedRower()
  private timer: ReturnType<typeof setInterval> | null = null
  private last = 0
  private unreachableUntil = 0
  private onLost: (() => void) | null = null
  private onPacket: ((p: Packet) => void) | null = null
  private listeners = new Set<() => void>()

  private readonly clock: Clock
  constructor(clock: Clock) { this.clock = clock }

  get controls() { return this.rower.controls }
  set(change: Partial<SimControls>) { this.rower.controls = { ...this.rower.controls, ...change }; this.listeners.forEach(f => f()) }
  subscribeControls = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f) } }
  setCruise(speed: number) { this.rower.cruise = speed }
  tap() { this.rower.tap() }
  /** Pretends the machine was switched off for three seconds. */
  drop() { this.unreachableUntil = this.clock.now() + 3000; this.stop(); this.onLost?.() }

  async pick() { return 'Demo rower' }
  async open(onLost: () => void) {
    if (this.clock.now() < this.unreachableUntil) throw new Error('The demo rower is switched off.')
    this.onLost = onLost
  }
  async discover(): Promise<ServiceInfo[]> { return [{ uuid: FTMS_SERVICE, characteristics: [{ uuid: ROWER_DATA, properties: ['notify'] }] }] }
  async subscribe(_service: string, _characteristics: readonly string[], onPacket: (p: Packet) => void) {
    this.onPacket = onPacket
    this.stop()
    this.last = this.clock.now()
    let sent = 0
    this.timer = setInterval(() => {
      const now = this.clock.now()
      let dt = Math.min(5, (now - this.last) / 1000)
      this.last = now
      while (dt > 0) { this.rower.step(Math.min(dt, 0.1)); dt -= 0.1 }
      if (now - sent < PACKET_MS) return
      sent = now
      this.onPacket?.({ service: FTMS_SERVICE, characteristic: ROWER_DATA, data: encodeRowerData(this.rower.frame()) })
    }, 100)
    return 1
  }
  private stop() { if (this.timer) clearInterval(this.timer); this.timer = null }
  async listenAlso() { /* The demo rower has nothing more to say. */ }
  hangUp() { this.stop() }
  close() { this.stop(); this.onLost = null; this.onPacket = null }
}
