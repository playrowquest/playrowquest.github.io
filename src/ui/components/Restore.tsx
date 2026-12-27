import { FileUp } from 'lucide-react'
import { useState } from 'react'
import { go, useApp } from '../context'
import { Button } from './kit'

/** Brings progress in from a backup file, or from pasted text where files are awkward. */
export function Restore() {
  const app = useApp(), [note, setNote] = useState(''), [pasted, setPasted] = useState('')
  const bring = async (text: string) => {
    const n = await app.restore(text)
    if (n === null) setNote('That is not a RowQuest backup, or it is damaged. Nothing was changed.')
    else { setNote(`Welcome back. ${n} ${n === 1 ? 'session' : 'sessions'} brought in.`); setPasted(''); go('menu') }
  }
  return (
    <div>
      <label className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-(--line) bg-reef/90 px-4 hover:bg-[#1c4a55] has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-sun">
        <FileUp aria-hidden size={18} />Choose a backup file
        <input id="restore-file" type="file" accept=".json,application/json,text/plain" className="sr-only" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void f.text().then(bring, () => setNote('That file could not be read.')) }} />
      </label>
      <label htmlFor="restore-text" className="mt-3 block text-mist">Or paste copied progress here</label>
      <div className="mt-1 flex gap-2"><input id="restore-text" value={pasted} onChange={e => setPasted(e.target.value)} autoComplete="off" spellCheck={false} className="min-h-11 min-w-0 grow rounded-xl border border-(--line) bg-deep/70 px-3" /><Button disabled={!pasted.trim()} onClick={() => void bring(pasted.trim())}>Restore</Button></div>
      {note && <p role="status" className="mt-3">{note}</p>}
    </div>
  )
}
