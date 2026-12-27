import { createStore, type StoreApi } from 'zustand/vanilla'
import { connectionReducer, FIRST_TRY_DELAYS_MS, initialConnection, RETRY_DELAYS_MS, type Connection, type ConnectionEvent } from '../domain/bluetooth/connection'
import { toHex, type RowerProtocol } from '../domain/bluetooth/protocol'
import { FrameCorrector, quirkFor } from '../domain/bluetooth/quirks'
import type { Frame, Source } from '../domain/telemetry/types'
import type { Clock, Packet, RowerLink, ServiceInfo } from './ports'

export interface PacketLog { at: number; characteristic: string; hex: string; frame: Frame; warnings: string[] }
export interface DeviceState {
  connection: Connection
  name: string | null
  simulated: boolean
  services: ServiceInfo[]
  protocol: { id: string; name: string; experimental: boolean } | null
  packets: number
  log: PacketLog[]
}
const empty: DeviceState = { connection: initialConnection, name: null, simulated: false, services: [], protocol: null, packets: 0, log: [] }
const LOG_SIZE = 40

/** Runs one device through its connection lifecycle and turns packets into frames. */
export class DeviceConnection {
  readonly store: StoreApi<DeviceState> = createStore(() => empty)
  private link: RowerLink | null = null
  private taps = new Set<(p: Packet) => void>()
  private corrector = new FrameCorrector(null)
  /** Each connect or disconnect starts a new generation; late callbacks from older ones are ignored. */
  private generation = 0
  private cancelRetry: (() => void) | null = null

  private readonly protocols: readonly RowerProtocol[]
  private readonly clock: Clock
  private readonly onFrame: (frame: Frame, source: Source, at: number) => void
  private readonly noService: string

  constructor(protocols: readonly RowerProtocol[], clock: Clock, onFrame: (frame: Frame, source: Source, at: number) => void, noService: string) {
    this.protocols = protocols
    this.clock = clock
    this.onFrame = onFrame
    this.noService = noService
  }

  /** Hands over every raw packet, for tests of the machine itself. */
  tap(f: (p: Packet) => void): () => void { this.taps.add(f); return () => { this.taps.delete(f) } }

  get phase() { return this.store.getState().connection.phase }
  private dispatch(e: ConnectionEvent) { this.store.setState(s => ({ connection: connectionReducer(s.connection, e) })) }

  async connect(link: RowerLink, showAll = false): Promise<void> {
    if (this.phase !== 'idle' && this.phase !== 'failed') return
    this.link?.close()
    const generation = ++this.generation
    this.link = link
    this.store.setState({ ...empty, connection: this.store.getState().connection })
    this.dispatch({ type: 'request' })
    try {
      const name = await link.pick({ showAll })
      if (generation !== this.generation) return
      if (name === null) { this.dispatch({ type: 'cancelled' }); return }
      this.store.setState({ name, simulated: link.source === 'simulated' })
      this.corrector = new FrameCorrector(name)
      this.dispatch({ type: 'picked' })
      await this.firstConnection(link, generation)
    } catch (e) {
      if (generation === this.generation) this.dispatch({ type: 'error', message: explain(e) })
    }
  }

  private async firstConnection(link: RowerLink, generation: number): Promise<void> {
    for (const wait of [...FIRST_TRY_DELAYS_MS, null]) {
      try { return await this.establish(link, generation) } catch (e) {
        if (generation !== this.generation) return
        if (wait === null || (e instanceof Error && ['SecurityError', 'NotSupportedError'].includes(e.name))) throw e
        this.dispatch({ type: 'tryAgain' })
        await new Promise<void>(resolve => { this.cancelRetry = this.clock.after(wait, resolve) })
        if (generation !== this.generation) return
      }
    }
  }

  private async establish(link: RowerLink, generation: number): Promise<void> {
    await link.open(() => { if (generation === this.generation) this.lost(link, generation) })
    if (generation !== this.generation) { link.close(); return }
    this.dispatch({ type: 'linked' })
    const services = await link.discover()
    if (generation !== this.generation) return
    this.store.setState({ services })
    const protocol = this.protocols.find(p => services.some(s => s.uuid === p.service))
    // Windows sometimes lists a known rower without its rowing data at first. Hanging up and trying again helps.
    if (!protocol && this.phase === 'discovering' && quirkFor(this.store.getState().name) && this.store.getState().connection.attempt < FIRST_TRY_DELAYS_MS.length) {
      link.hangUp()
      throw new Error('The rower did not show its rowing data.')
    }
    if (!protocol) { this.dispatch({ type: 'error', message: this.noService }); return }
    this.store.setState({ protocol: { id: protocol.id, name: protocol.name, experimental: protocol.experimental } })
    const count = await link.subscribe(protocol.service, protocol.characteristics, p => { if (generation === this.generation) this.receive(protocol, link.source, p) })
    if (generation !== this.generation) return
    if (count === 0) { this.dispatch({ type: 'error', message: this.noService }); return }
    this.dispatch({ type: 'subscribed' })
    const extra = quirkFor(this.store.getState().name)?.extra
    if (extra) await link.listenAlso(extra.service, extra.characteristics, p => { if (generation === this.generation) this.taps.forEach(f => f(p)) })
  }

  private receive(protocol: RowerProtocol, source: Source, p: Packet) {
    const at = this.clock.now()
    this.taps.forEach(f => f(p))
    const { frame: raw, warnings } = protocol.parse(p.characteristic, p.data)
    const frame = this.corrector.apply(raw, at)
    this.store.setState(s => ({
      packets: s.packets + 1,
      log: [{ at, characteristic: p.characteristic, hex: toHex(p.data), frame, warnings }, ...s.log].slice(0, LOG_SIZE),
    }))
    this.onFrame(frame, source, at)
  }

  private lost(link: RowerLink, generation: number) {
    // During a retry the failing promise schedules the next attempt, so only a live link reacts here.
    if (this.phase !== 'streaming') return
    this.dispatch({ type: 'lost' })
    this.retry(link, generation)
  }

  private retry(link: RowerLink, generation: number) {
    const { phase, attempt } = this.store.getState().connection
    if (phase !== 'reconnecting') return
    this.cancelRetry = this.clock.after(RETRY_DELAYS_MS[attempt] ?? 8000, () => {
      if (generation !== this.generation) return
      this.establish(link, generation).catch(() => {
        if (generation !== this.generation) return
        this.dispatch({ type: 'retryFailed' })
        this.retry(link, generation)
      })
    })
  }

  disconnect(): void {
    this.generation++
    this.cancelRetry?.()
    this.cancelRetry = null
    this.link?.close()
    this.link = null
    this.store.setState(empty)
  }
}

function explain(e: unknown): string {
  const name = e instanceof Error ? e.name : ''
  if (name === 'SecurityError') return 'The browser blocked Bluetooth on this page. Open RowQuest from https:// or http://localhost in its own tab.'
  if (name === 'NetworkError') return 'The machine did not answer after five tries. Its screen must be on, so pull the handle a few times first. It accepts one connection at a time, so close its own app on every phone and tablet, or turn their Bluetooth off.'
  if (name === 'NotSupportedError') return 'This browser or computer cannot use Bluetooth here.'
  return e instanceof Error && e.message ? e.message : 'The connection failed.'
}
