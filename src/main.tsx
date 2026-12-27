import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './application/app'
import { PROTOCOLS } from './domain/bluetooth/names'
import { HEART_RATE_SERVICE } from './domain/bluetooth/heartRate'
import { MERACH_SERVICE } from './domain/bluetooth/quirks'
import { uuid } from './domain/bluetooth/protocol'
import { NoiseAmbient } from './infrastructure/audio/ambient'
import { AudioOutput } from './infrastructure/audio/output'
import { RecordedVoice } from './infrastructure/audio/voice'
import { SimulatedLink } from './infrastructure/bluetooth/simulatedLink'
import { bluetoothSupport, WebBluetoothLink } from './infrastructure/bluetooth/webBluetoothLink'
import { browserClock, browserPlatform } from './infrastructure/platform/browser'
import { IndexedDbRepository, MemoryRepository } from './infrastructure/storage/indexedDb'
import { AppContext } from './ui/context'
import { Root } from './ui/Root'
import './ui/index.css'

// ?speed=8 runs the clock faster, only for automated tests on this computer.
const local = ['localhost', '127.0.0.1'].includes(location.hostname)
const speed = local ? Math.min(20, Math.max(1, Number(new URLSearchParams(location.search).get('speed')) || 1)) : 1
const clock = browserClock(speed)
const extraServices = [uuid(0x180a), uuid(0x180f), MERACH_SERVICE]

const output = new AudioOutput()
const audio = new NoiseAmbient(output)
const voice = new RecordedVoice(output, on => audio.duck(on))
const app = new App({
  repository: new IndexedDbRepository(),
  fallback: new MemoryRepository(),
  clock,
  audio,
  voice,
  platform: browserPlatform(),
  support: bluetoothSupport,
  rowerLink: () => new WebBluetoothLink(PROTOCOLS.map(p => p.service), [...extraServices, HEART_RATE_SERVICE]),
  heartLink: () => new WebBluetoothLink([HEART_RATE_SERVICE], extraServices),
  demoLink: () => new SimulatedLink(clock),
})
void app.init()

// Safari only starts sound when a finger lifts, not when it lands, so listen for that everywhere.
for (const event of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(event, () => audio.unlock(), { passive: true, capture: true })
// Ask the browser not to clear saved progress when space runs low.
void navigator.storage?.persist?.().catch(() => undefined)

createRoot(document.getElementById('root')!).render(
  <StrictMode><AppContext.Provider value={app}><Root /></AppContext.Provider></StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext) {
  // Offline play. Embedded previews refuse service workers, which is fine.
  const updating = !!navigator.serviceWorker.controller
  // A new version takes over at once, but never in the middle of a row.
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (updating && !app.store.getState().controller) location.reload() })
  navigator.serviceWorker.register('./sw.js').catch(() => undefined)
}
