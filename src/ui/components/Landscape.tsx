import { useId } from 'react'
import type { World } from '../../content/worlds'

/** A small drawn view of a world, made from the same palette as its 3D scenery. */
export function Landscape({ world, className = '' }: { world: World; className?: string }) {
  if (world.realm === 'deep') return <Deep world={world} className={className} />
  if (world.realm === 'sky') return <Sky world={world} className={className} />
  return <River world={world} className={className} />
}

function River({ world, className }: { world: World; className: string }) {
  const id = useId()
  const { ridge, ground, water, card, relief } = world
  const peak = (n: number, h: number, base: number) => Array.from({ length: n * 2 + 1 }, (_, i) => `${(i * 400) / (n * 2)} ${base - (i % 2 ? h * (0.7 + ((i * 7) % 5) / 9) : h * 0.18)}`)
  const sharp = ridge.sharp > 0.5
  const line = (p: string[]) => (sharp ? `L${p.join('L')}` : p.slice(1).map((q, i) => { const [x, y] = q.split(' ').map(Number), [a, b] = p[i]!.split(' ').map(Number); return `C${(a! + x!) / 2} ${b} ${(a! + x!) / 2} ${y} ${x} ${y}` }).join(''))
  const range = (n: number, h: number, base: number) => { const p = peak(n, h, base); return `M0 ${base + 60}L${p[0]}${line(p)}L400 ${base + 60}Z` }
  const wall = 26 + Math.min(80, relief.height * 1.7)
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}s`} x2="0" y2="1"><stop stopColor={card.sky[0]} /><stop offset="1" stopColor={card.sky[1]} /></linearGradient>
        <linearGradient id={`${id}w`} x2="0" y2="1"><stop stopColor={water.shallow} /><stop offset="1" stopColor={water.deep} /></linearGradient>
      </defs>
      <rect width="400" height="240" fill={`url(#${id}s)`} />
      <circle cx="262" cy="84" r="21" fill="#fff6dc" opacity=".95" />
      <path d={range(4, ridge.height * 1.15, 140)} fill={ridge.color} opacity=".55" />
      <path d={range(3, ridge.height * 0.75, 146)} fill={ridge.color} />
      <rect y="144" width="400" height="96" fill={`url(#${id}w)`} />
      <path d={`M0 ${150 - wall}C60 ${150 - wall * 0.9} 92 ${150 - wall * 0.3} 168 148C120 164 70 190 0 226Z`} fill={ground[2]} />
      <path d={`M0 ${170 - wall * 0.5}C50 ${168 - wall * 0.4} 90 150 168 148C120 164 70 190 0 226Z`} fill={ground[1]} />
      <path d={`M400 ${152 - wall * 0.9}C340 ${152 - wall * 0.7} 310 ${150 - wall * 0.2} 236 148C290 160 345 184 400 214Z`} fill={ground[2]} />
      <path d={`M400 ${170 - wall * 0.4}C350 ${166 - wall * 0.3} 300 150 236 148C290 160 345 184 400 214Z`} fill={ground[1]} />
      <path d="M0 226C70 190 120 164 168 148L176 148C130 168 84 196 0 238ZM400 214C345 184 290 160 236 148L230 148C284 164 336 190 400 226Z" fill={ground[0]} />
      {[[46, 168, 1.5], [88, 158, 1.05], [352, 162, 1.35], [312, 154, 0.95], [120, 152, 0.7]].map(([x, y, s], i) => <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><Plant world={world} /></g>)}
      <path d="M170 176h52M190 190h70M150 206h60M214 220h74" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".45" />
      <path d="M178 197q22 10 44 0l-6 10q-16 6-32 0z" fill="#ffd166" /><path d="M190 200l-24 12M210 200l24 12" stroke="#fff8e6" strokeWidth="2.4" strokeLinecap="round" /><circle cx="200" cy="189" r="4" fill="#0c282f" /><path d="M195 200q5-12 10 0z" fill="#0c282f" />
    </svg>
  )
}

function Plant({ world }: { world: World }) {
  const main = world.props[0]!
  const leaf = main.tint ?? { blossom: '#f4b3c6', broadleaf: '#3f8f4c', palm: '#3f9150', pine: '#2c6249' } [main.kind as string]
  switch (main.kind) {
    case 'palm': return <><path d="M0 0q4-18 2-32" stroke="#8a653f" strokeWidth="4" fill="none" /><path d="M2-32q-16-10-24 4q12-6 24-4q-8-16 6-20q-4 10-6 20q14-12 24-2q-12-2-24 2q16 2 18 14q-8-10-18-14q-8 4-10 14q-2-8 10-14z" fill={leaf} /></>
    case 'pine': return <path d="M0-44l9 16h-5l8 13h-5l8 14H-15l8-14h-5l8-13h-5z" fill={leaf} />
    case 'iceberg': return <path d="M-20 0l6-22 10 6 8-22 14 24 4 14z" fill="#eefaff" />
    case 'tower': return <><path d="M-7 0v-52l7-10 7 10v52z" fill="#c9dce4" /><path d="M-7-14h14M-7-28h14M-7-42h14" stroke="#36c9c0" strokeWidth="2" /></>
    case 'pillar': return <path d="M-14 0l5-30-4-8 4-18h16l4 18-4 8 6 30z" fill="#a94f36" />
    case 'mushroom': return <><path d="M-3 0q2-12 0-24h7q-2 12 0 24z" fill="#efe3cd" /><path d="M-16-22q16-26 34 0z" fill="#d2553f" /><circle cx="-4" cy="-28" r="2.4" fill="#fff3d6" /><circle cx="7" cy="-27" r="2.6" fill="#fff3d6" /></>
    case 'cypress': return <path d="M0-48q12 30 5 46h-10q-7-16 5-46z" fill="#2f6444" />
    default: return <><path d="M0 0v-18" stroke="#70503a" strokeWidth="4" /><circle cx="-7" cy="-22" r="10" fill={leaf} /><circle cx="7" cy="-22" r="11" fill={leaf} /><circle cx="0" cy="-32" r="12" fill={leaf} /></>
  }
}

function Deep({ world, className }: { world: World; className: string }) {
  const id = useId(), city = world.id === 'sunken'
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor={world.card.sky[1]} /><stop offset="1" stopColor={world.card.sky[0]} /></linearGradient></defs>
      <rect width="400" height="240" fill={`url(#${id})`} />
      <g fill="#fff" opacity=".14"><path d="M90 0h40L70 240H-10zM200 0h26l-34 240h-60zM300 0h44l0 240h-80z" /></g>
      <path d="M0 176q70-46 130-14t120-8 150 10v76H0z" fill={world.ridge.color} opacity=".7" />
      {city && <g fill="#9fc4bd" opacity=".75"><path d="M40 176v-54h8v54zM64 176v-54h8v54zM88 176v-54h8v54zM32 122l36-20 36 20zM318 180v-70h9v70zM346 180v-46h9v46zM374 180v-70h9v70z" /></g>}
      <path d="M0 206q100-26 200-6t200-8v48H0z" fill={world.ground[0]} />
      {[[46, 208, 1.3, '#ff7f6e'], [92, 214, 0.9, '#c77be0'], [330, 206, 1.4, '#ff9d6b'], [372, 214, 1, '#f0628c']].map(([x, y, s, c]) => <g key={x as number} transform={`translate(${x} ${y}) scale(${s})`} stroke={c as string} strokeWidth="7" strokeLinecap="round" fill="none"><path d="M0 0v-26M0-10q-12-2-13-15M0-14q12-2 13-17" /></g>)}
      <path d="M22 214q-9-22 0-42t-2-38M388 212q8-24-1-44t3-36" stroke="#4c9152" strokeWidth="6" fill="none" strokeLinecap="round" />
      <g transform="translate(200 126)"><path d="M46-4l22-13v28z" fill="#ffe7ab" /><ellipse rx="52" ry="24" fill="#ffd166" /><path d="M0-24a22 20 0 0 1 28 6q-14-4-44-3 6-3 16-3z" fill="#cdf6ff" /><circle cx="8" cy="-20" r="17" fill="#cdf6ff" opacity=".8" /><circle cx="8" cy="-22" r="6" fill="#0c282f" /><path d="M-2-6q10-14 20 0z" fill="#0c282f" />{[-26, -6].map(x => <circle key={x} cx={x} cy="4" r="5.5" fill="#0b4f7c" stroke="#fff" strokeWidth="2.5" />)}<path d="M6 12l22 20-30-6z" fill="#f09a37" /></g>
      {[[118, 88, 5], [130, 70, 3.4], [122, 52, 4.4], [286, 60, 4], [60, 62, 3]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="none" stroke="#fff" strokeWidth="1.8" opacity=".8" />)}
      {[[70, 96, '#ffb347'], [94, 108, '#ffb347'], [318, 92, '#6fd3ff'], [342, 104, '#6fd3ff']].map(([x, y, c]) => <path key={x as number} d={`M${x} ${y}q8-8 17 0q-9 8-17 0l-7-5v10z`} fill={c as string} />)}
    </svg>
  )
}

function Sky({ world, className }: { world: World; className: string }) {
  const id = useId(), [, grass] = world.ground
  const isle = (x: number, y: number, s: number) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><path d="M-40 0q40 14 80 0q-14 26-30 34t-14 22q-10-16-20-24t-16-32z" fill="#9a7a5a" /><ellipse rx="41" ry="9" fill={grass} /><circle cx="-14" cy="-15" r="11" fill="#3f8f52" /><circle cx="-4" cy="-19" r="9" fill="#4fa05c" /><path d="M10-2v-15h16v15zM7-17l11-10 11 10z" fill="#f0e4cc" /><path d="M7-17l11-10 11 10z" fill="#c2573c" /></g>
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor={world.card.sky[0]} /><stop offset="1" stopColor={world.card.sky[1]} /></linearGradient></defs>
      <rect width="400" height="240" fill={`url(#${id})`} /><circle cx="286" cy="66" r="24" fill="#fff6dc" opacity=".95" />
      {isle(72, 110, 1.15)}{isle(338, 134, 0.95)}{isle(196, 60, 0.5)}
      <g transform="translate(206 138)"><path d="M-4 0L-92-24q-8 10-2 18l92 22zM4 0L92-24q8 10 2 18L2 16z" fill="#ffd166" /><path d="M-46-12l-44-12q-8 10-2 18l46 12zM46-12l44-12q8 10 2 18L46 6z" fill="#f09a37" /><ellipse rx="11" ry="27" fill="#fff6dc" /><circle cy="-12" r="7" fill="#0c282f" /><path d="M-10 6q10-14 20 0z" fill="#0c282f" /></g>
      <g fill="#fff"><path d="M0 214q18-22 44-10 14-20 40-8 22-16 44 4 26-14 48 6 24-18 50-2 24-18 50 0 22-16 46 2 22-14 44 4l34-6v36H0z" opacity=".95" /><path d="M0 196q26-16 50 2t60 0 60 6 70-6 70 4 90-4v44H0z" opacity=".45" /></g>
      <path d="M112 60q8-8 14 0q6-8 14 0M250 40q6-6 11 0q5-6 11 0" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  )
}
