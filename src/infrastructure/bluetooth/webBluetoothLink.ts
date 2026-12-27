import type { Packet, RowerLink, ServiceInfo, Support } from '../../application/ports'

export async function bluetoothSupport(): Promise<Support> {
  if (!window.isSecureContext) return { ok: false, reason: 'insecure' }
  // iPads call themselves Macs, but no Mac has a touchscreen.
  const ipad = /iPad|iPhone/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
  if (!navigator.bluetooth) return { ok: false, reason: ipad ? 'ipad' : 'unsupported' }
  // Inside another site's frame the browser blocks Bluetooth, whatever the player presses.
  if (window.self !== window.top) return { ok: false, reason: 'embedded' }
  try {
    return (await navigator.bluetooth.getAvailability()) ? { ok: true } : { ok: false, reason: 'bluetooth-off' }
  } catch {
    return { ok: true } // Some browsers lack the check; let the player try.
  }
}

/** A device reached through the browser. Subscribes and listens; there is no method that writes. */
export class WebBluetoothLink implements RowerLink {
  readonly source = 'measured'
  private device: BluetoothDevice | null = null
  private onLost: (() => void) | null = null
  private listening: { characteristic: BluetoothRemoteGATTCharacteristic; handler: () => void }[] = []

  private readonly services: readonly string[]
  /** Services worth listing in the Device Lab. The browser hides any service not named up front. */
  private readonly extra: readonly string[]
  constructor(services: readonly string[], extra: readonly string[]) {
    this.services = services
    this.extra = extra
  }

  async pick({ showAll }: { showAll: boolean }): Promise<string | null> {
    if (!navigator.bluetooth) throw new DOMException('', 'NotSupportedError')
    const optionalServices = [...this.services, ...this.extra]
    try {
      this.device = await navigator.bluetooth.requestDevice(
        showAll ? { acceptAllDevices: true, optionalServices }
          // Many rowers leave their services out of the advertisement, so well-known names are offered too.
          : { filters: [...this.services.map(s => ({ services: [s] })), { namePrefix: 'PM5' }, { namePrefix: 'MRK-' }], optionalServices })
    } catch (e) {
      if (e instanceof DOMException && e.name === 'NotFoundError') return null
      throw e
    }
    this.device.addEventListener('gattserverdisconnected', this.handleLost)
    return this.device.name || 'Unnamed device'
  }

  private handleLost = () => { this.stopListening(); this.onLost?.() }

  async open(onLost: () => void): Promise<void> {
    this.onLost = onLost
    if (!this.device?.gatt) throw new Error('This device offers no data connection.')
    await this.device.gatt.connect()
  }

  /** Some iPad Bluetooth browsers cannot list every service at once, so ask for the known ones by name. */
  private async listServices(): Promise<BluetoothRemoteGATTService[]> {
    const gatt = this.device!.gatt!
    const all = await gatt.getPrimaryServices().catch(() => [])
    if (all.length) return all
    const found: BluetoothRemoteGATTService[] = []
    for (const id of [...this.services, ...this.extra]) { const s = await gatt.getPrimaryService(id).catch(() => null); if (s) found.push(s) }
    return found
  }

  async discover(): Promise<ServiceInfo[]> {
    const services = await this.listServices()
    const out: ServiceInfo[] = []
    for (const s of services) {
      const list = await s.getCharacteristics().catch((): BluetoothRemoteGATTCharacteristic[] => [])
      out.push({
        uuid: s.uuid,
        characteristics: list.map(c => ({
          uuid: c.uuid,
          properties: (['read', 'notify', 'indicate', 'write', 'writeWithoutResponse'] as const).filter(p => c.properties?.[p]),
        })),
      })
    }
    return out
  }

  async subscribe(service: string, characteristics: readonly string[], onPacket: (p: Packet) => void): Promise<number> {
    this.stopListening()
    return this.listen(service, characteristics, onPacket)
  }

  async listenAlso(service: string, characteristics: readonly string[], onPacket: (p: Packet) => void): Promise<void> {
    await this.listen(service, characteristics, onPacket).catch(() => 0)
  }

  private async listen(service: string, characteristics: readonly string[], onPacket: (p: Packet) => void): Promise<number> {
    const s = await this.device!.gatt!.getPrimaryService(service)
    let count = 0
    for (const uuid of characteristics) {
      try {
        const c = await s.getCharacteristic(uuid)
        const handler = () => { if (c.value) onPacket({ service, characteristic: uuid, data: c.value }) }
        c.addEventListener('characteristicvaluechanged', handler)
        this.listening.push({ characteristic: c, handler })
        await c.startNotifications()
        count++
      } catch { /* A missing characteristic only means fewer metrics. */ }
    }
    return count
  }

  private stopListening() {
    for (const { characteristic, handler } of this.listening) characteristic.removeEventListener('characteristicvaluechanged', handler)
    this.listening = []
  }

  hangUp(): void { this.onLost = null; this.stopListening(); this.device?.gatt?.disconnect() }

  close(): void {
    this.onLost = null
    this.stopListening()
    this.device?.removeEventListener('gattserverdisconnected', this.handleLost)
    this.device?.gatt?.disconnect()
  }
}
