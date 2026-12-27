// Reads the progress saved at the old address and hands it to the player. Nothing is sent anywhere or deleted.
const $ = id => document.getElementById(id)
const wait = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })

async function progress() {
  const open = indexedDB.open('rowquest')
  // If there is nothing here, do not leave an empty database behind.
  open.onupgradeneeded = () => open.transaction.abort()
  const db = await wait(open)
  const store = name => wait(db.transaction(name).objectStore(name).getAll())
  const [profiles, sessions] = [await store('profiles'), await store('sessions')]
  db.close()
  return profiles.length ? { app: 'RowQuest', kind: 'backup', version: 1, at: Date.now(), profiles, sessions } : null
}

progress().then(p => {
  if (!p) return
  const text = JSON.stringify(p), many = p.sessions.length
  $('found').textContent = `${p.profiles.map(x => x.name).join(', ')}: ${many} ${many === 1 ? 'session' : 'sessions'} found in this browser.`
  $('bring').hidden = false
  $('save').onclick = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
    a.download = 'rowquest-backup.json'
    a.click()
    $('note').textContent = 'Saved to your downloads. If no file appeared, use Copy instead.'
  }
  $('copy').onclick = () => navigator.clipboard.writeText(text).then(() => { $('note').textContent = 'Copied. Paste it at the new address.' }, () => { $('note').textContent = 'Copying was blocked. Use Save instead.' })
}).catch(() => undefined)

navigator.serviceWorker?.getRegistration().then(r => r?.unregister()).catch(() => undefined)
