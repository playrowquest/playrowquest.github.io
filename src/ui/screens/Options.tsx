import { Download, Trash2, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SOUNDS, type SoundId } from '../../application/settings'
import { sessionsToCsv, sessionsToJson } from '../../domain/sessions/export'
import { Restore } from '../components/Restore'
import { Button, Choices, Page, Panel, Slider, Toggle } from '../components/kit'
import { LookChoice } from './Setup'
import { go, useApp, useAppState } from '../context'

const SOUND_NAMES: Record<SoundId, [string, string]> = {
  water: ['Flowing water', 'Rivers and canals'], splashes: ['Oar splashes', 'One for each stroke'], birds: ['Birds', 'Now and then, never on a beat'], wind: ['Wind', 'Open and high places'],
  rain: ['Rain', 'When it rains'], waves: ['Ocean waves', 'Coasts and islands'], forest: ['Forest', 'Leaves moving'], rush: ['Rush of speed', 'Wind and water that build with your flow'], interface: ['Game sounds', 'Water drops and wooden taps'],
}
export function SoundOptions() {
  const app = useApp(), a = useAppState(s => s.settings.audio)
  const set = (patch: Partial<typeof a>) => app.change(s => ({ ...s, audio: { ...s.audio, ...patch } }))
  return <>
    <Toggle label="Silent mode" hint="No sound at all" checked={a.silent} onChange={silent => set({ silent })} />
    <CoachOptions />
    <Slider label="Volume" min={0} max={1} step={0.05} value={a.volume} show={`${Math.round(a.volume * 100)} %`} onChange={volume => set({ volume })} />
    <div className="sm:grid sm:grid-cols-2 sm:gap-x-10">{SOUNDS.map(id => <Toggle key={id} label={SOUND_NAMES[id][0]} hint={SOUND_NAMES[id][1]} disabled={a.silent} checked={a.on[id]} onChange={v => set({ on: { ...a.on, [id]: v } })} />)}</div>
  </>
}
function CoachOptions() {
  const app = useApp(), a = useAppState(s => s.settings.audio), { voice } = app.ports
  const [voices, setVoices] = useState(() => voice.voices())
  useEffect(() => voice.onVoices(() => setVoices(voice.voices())), [voice])
  const set = (patch: Partial<typeof a>) => app.change(s => ({ ...s, audio: { ...s.audio, ...patch } }))
  return <>
    <Choices label="Coach" value={a.coach} onChange={coach => set({ coach })} options={[{ value: 'full', name: 'Talks and cues' }, { value: 'short', name: 'Short cues' }, { value: 'off', name: 'Off' }]} hint="Spoken encouragement, never music. The words also appear on screen." />
    {a.coach !== 'off' && <div className="flex flex-wrap items-end gap-2 py-2">
      {voices.length > 0 && <label className="min-w-0 grow"><span className="mb-1 block font-medium">Voice</span><select id="coach-voice" value={a.voice ?? ''} onChange={e => set({ voice: e.target.value || null })} className="min-h-11 w-full rounded-xl border border-(--line) bg-deep px-3"><option value="">Best on this device</option>{voices.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>}
      <Button disabled={a.silent} onClick={() => { voice.stop(); void voice.say('You showed up today. That was the hardest stroke, and it is already behind you.') }}><Volume2 aria-hidden size={18} />Hear it</Button>
    </div>}
  </>
}
export const Sound = () => <Page title="Sound" intro="A spoken coach, water, weather and nature. There is no music in RowQuest."><Panel><SoundOptions /></Panel></Page>

export function Access() {
  const app = useApp(), { access, play } = useAppState(s => s.settings)
  const set = (patch: Partial<typeof access>) => app.change(s => ({ ...s, access: { ...s.access, ...patch } }))
  const setPlay = (patch: Partial<typeof play>) => app.change(s => ({ ...s, play: { ...s.play, ...patch } }))
  return (
    <Page title="Comfort and access">
      <div className="space-y-4">
        <Panel title="Reading">
          <Choices label="Text size" value={access.textScale} onChange={textScale => set({ textScale })} options={[{ value: 1, name: 'Standard' }, { value: 1.15, name: 'Large' }, { value: 1.3, name: 'Largest' }]} />
          <Toggle label="High contrast" hint="Solid panels and stronger lines" checked={access.highContrast} onChange={highContrast => set({ highContrast })} />
          <p className="text-mist">Lanes, targets and results always use position, shape or words as well as colour.</p>
        </Panel>
        <Panel title="Motion">
          <Choices label="Movement on screen" value={access.motion} onChange={motion => set({ motion })} options={[{ value: 'system', name: 'Follow this device' }, { value: 'reduced', name: 'Reduced' }, { value: 'full', name: 'Full' }]} hint="Reduced removes camera sway, spray, weather and screen transitions." />
          <LookChoice />
          <Choices label="Graphics" value={play.graphics} onChange={graphics => setPlay({ graphics })} options={[{ value: 'auto', name: 'Automatic' }, { value: 'low', name: 'Light' }, { value: 'high', name: 'Sharp' }]} />
        </Panel>
        <Panel title="While rowing">
          <Toggle label="Stroke guide" hint="A moving marker at the stroke rate the next moment suits" checked={play.pacer} onChange={pacer => setPlay({ pacer })} />
          <Choices label="Remind me that I could stop" value={play.reminderMinutes} onChange={reminderMinutes => setPlay({ reminderMinutes })} options={[{ value: 0, name: 'Never' }, ...[10, 15, 20, 30, 45].map(value => ({ value, name: `After ${value} min` }))]} />
        </Panel>
        <Panel title="Controls">
          <table className="w-full text-left"><thead><tr className="text-mist"><th className="py-2 pr-3 font-normal">Action</th><th className="pr-3 font-normal">Keyboard</th><th className="font-normal">Controller</th></tr></thead>
            <tbody>{[['Change lane', '← → or A D, or a clicker', 'D-pad or stick'], ['Pause, resume', 'Space, P, Esc', 'Start'], ['Demo: stroke rate', '↑ ↓', 'D-pad up, down'], ['Demo: take a stroke', 'Enter', 'A'], ['Menus', 'Tab, Enter', 'D-pad, A, B']].map(r => <tr key={r[0]} className="border-t border-(--line)">{r.map((c, i) => <td key={i} className="py-2 pr-3">{c}</td>)}</tr>)}</tbody></table>
          <p className="mt-3 text-mist">On a touchscreen, tap the left or right side of the water. Everything else has a button.</p>
        </Panel>
      </div>
    </Page>
  )
}

export function Data() {
  const app = useApp(), sessions = useAppState(s => s.sessions)
  const [asking, setAsking] = useState(false), [note, setNote] = useState(''), [note2, setNote2] = useState('')
  const save = (kind: 'json' | 'csv') => {
    const text = kind === 'json' ? sessionsToJson(sessions, Date.now()) : sessionsToCsv(sessions)
    app.ports.platform.saveFile(`rowquest-sessions.${kind}`, kind === 'json' ? 'application/json' : 'text/csv', text)
    setNote(`Saving ${sessions.length} sessions. If no file appears, use Copy.`)
  }
  return (
    <Page title="Data and privacy" intro="Everything is stored in this browser, on this device. RowQuest sends nothing anywhere.">
      <div className="space-y-4">
        <Panel title="Take your data with you">
          <p className="mb-3 text-mist">{sessions.length ? `${sessions.length} saved ${sessions.length === 1 ? 'session' : 'sessions'} for this player. Values the machine did not send are left blank.` : 'No sessions yet.'}</p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={!sessions.length} onClick={() => save('json')}><Download aria-hidden size={18} />JSON, everything</Button>
            <Button disabled={!sessions.length} onClick={() => save('csv')}><Download aria-hidden size={18} />CSV, one line per session</Button>
            <Button look="quiet" disabled={!sessions.length} onClick={() => void app.ports.platform.copy(sessionsToCsv(sessions)).then(ok => setNote(ok ? 'CSV copied.' : 'Copying was blocked by the browser.'))}>Copy CSV</Button>
          </div>
          {note && <p role="status" className="mt-3">{note}</p>}
        </Panel>
        <Panel title="Back up and restore">
          <p className="mb-3 text-mist">A backup holds every player, level, unlocked item and session on this device. Use it to move to another device or browser, and keep it private.</p>
          <div className="mb-4 flex flex-wrap gap-2">
            <Button onClick={() => void app.backup().then(t => { app.ports.platform.saveFile('rowquest-backup.json', 'application/json', t); setNote2('Saving your backup. If no file appears, use Copy.') })}><Download aria-hidden size={18} />Save a backup</Button>
            <Button look="quiet" onClick={() => void app.backup().then(t => app.ports.platform.copy(t)).then(ok => setNote2(ok ? 'Backup copied.' : 'Copying was blocked by the browser.'))}>Copy backup</Button>
          </div>
          {note2 && <p role="status" className="mb-3">{note2}</p>}
          <Restore />
        </Panel>
        <Panel title="Delete everything">
          <p className="mb-3 text-mist">Removes every player, session, setting and unlocked item from this device.</p>
          {asking ? <div role="alertdialog" aria-label="Delete everything"><p className="mb-3">Really delete all RowQuest data here? This cannot be undone.</p><div className="flex gap-2"><Button look="danger" onClick={() => void app.wipe().then(() => go('menu'))}>Delete everything</Button><Button onClick={() => setAsking(false)}>Keep it</Button></div></div>
            : <Button look="danger" onClick={() => setAsking(true)}><Trash2 aria-hidden size={18} />Delete all data</Button>}
        </Panel>
      </div>
    </Page>
  )
}
