// Prints every spoken line with its file name, for record-voices.py.
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
const { SPOKEN, lineId } = await s.ssrLoadModule('/src/content/spoken.ts')
console.log(JSON.stringify(SPOKEN.map(text => ({ id: lineId(text), text }))))
await s.close()
