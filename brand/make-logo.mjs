// Draws the RowQuest mark and saves it as SVG and PNG. Run: node brand/make-logo.mjs
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'

const oar = side => `<g transform="scale(${side} 1)"><path d="M20 2 108 -22" stroke="#f0f8f5" stroke-width="14" stroke-linecap="round"/><path d="M98 -41 142 -53q16 -4 20 11t-12 19l-44 12z" fill="#f0f8f5"/></g>`
const ticks = [45, 135, 225, 315].map(a => `<path d="M0 -194V-170" stroke="#5fe0c8" stroke-width="14" stroke-linecap="round" transform="rotate(${a})"/>`).join('')
const mark = (corner = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<title>RowQuest</title>
<defs><radialGradient id="w" cy=".42" r=".75"><stop stop-color="#14566a"/><stop offset="1" stop-color="#071a1f"/></radialGradient></defs>
<rect width="512" height="512" rx="${corner}" fill="url(#w)"/>
<g transform="translate(256 256)" fill="none">
<circle r="204" stroke="#5fe0c8" stroke-width="18"/>${ticks}
<path d="M-34 134Q-46 154 -66 168M34 134Q46 154 66 168" stroke="#5fe0c8" stroke-width="13" stroke-linecap="round" opacity=".8"/>
${oar(-1)}${oar(1)}
<path d="M0 -170C62 -88 70 44 38 126Q18 144 0 144Z" fill="#f09a37"/>
<path d="M0 -170C-62 -88 -70 44 -38 126Q-18 144 0 144Z" fill="#ffd166"/>
<path d="M0 -92C31 -38 35 42 21 92Q10 100 0 100Q-10 100 -21 92C-35 42 -31 -38 0 -92Z" fill="#0b2e38"/>
<rect x="-33" y="10" width="66" height="18" rx="4" fill="#ffe7ab"/>
</g></svg>`

writeFileSync('brand/logo.svg', mark())
writeFileSync('public/icon.svg', mark(96))
const b = await chromium.launch({ channel: 'chrome' })
const shot = async (size, path, html = mark()) => {
  const p = await b.newPage({ viewport: { width: size, height: size } })
  await p.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${html}`)
  await p.screenshot({ path }); await p.close()
}
await shot(1024, 'brand/logo.png')
await shot(180, 'public/apple-touch-icon.png')
if (process.argv[2]) {
  const p = await b.newPage({ viewport: { width: 900, height: 560 } }), i = (s, r) => `<div style="width:${s}px;height:${s}px;border-radius:${r}px;overflow:hidden">${mark().replaceAll('id="w"', `id="w${s}"`).replaceAll('#w)', `#w${s})`)}</div>`
  await p.setContent(`<style>body{margin:0;display:flex;height:100vh}section{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px}svg{display:block}</style><section style="background:#fff">${i(280, 24)}<div style="display:flex;gap:22px;align-items:center">${i(80, 10)}${i(40, 6)}${i(20, 4)}</div></section><section style="background:#0d1117">${i(281, 24)}<div style="display:flex;gap:22px;align-items:center">${i(81, 10)}${i(41, 6)}${i(21, 4)}</div></section>`)
  await p.screenshot({ path: process.argv[2] })
}
await b.close()
