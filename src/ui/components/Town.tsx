import type { ReactNode } from 'react'

/** The harbour at night. Each restored place wakes up with colour and light. */
export function Town({ places, className = '' }: { places: string[]; className?: string }) {
  const lit = (id: string) => places.includes(id), n = places.length
  const Spot = ({ id, x, y, children }: { id: string; x: number; y: number; children: (on: boolean) => ReactNode }) => <g transform={`translate(${x} ${y})`} style={lit(id) ? undefined : { filter: 'grayscale(1) brightness(.45)' }}>{lit(id) && <circle r="64" cy="-34" fill="url(#glow)" />}{children(lit(id))}</g>
  const win = (on: boolean) => (on ? '#ffe08a' : '#2b3440')
  return (
    <svg viewBox="0 0 900 380" className={className} role="img" aria-label={`The harbour town, with ${n} of 6 places restored`} preserveAspectRatio="xMidYMid slice">
      <defs><linearGradient id="tsky" x2="0" y2="1"><stop stopColor={n > 3 ? '#2a3f7a' : '#101c3c'} /><stop offset="1" stopColor={n > 5 ? '#f09a62' : n > 2 ? '#7a5a86' : '#2b3a5c'} /></linearGradient><radialGradient id="glow"><stop stopColor="#ffd98a" stopOpacity=".55" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></radialGradient></defs>
      <rect width="900" height="380" fill="url(#tsky)" />
      {[[80, 40], [190, 70], [300, 30], [430, 62], [560, 34], [650, 80], [800, 44], [860, 96]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.8" fill="#fff" opacity=".8" />)}
      <path d="M0 230C120 150 260 170 360 215S640 130 760 175 900 190 900 190V380H0Z" fill="#24405a" /><path d="M0 262C140 220 300 250 440 246S760 214 900 240V380H0Z" fill="#2f5a56" /><path d="M0 286C200 268 420 292 620 276S900 280 900 280V330H0Z" fill="#8a7a58" />
      <Spot id="lighthouse" x={800} y={238}>{on => <>{on && <path d="M0 -118L-330 -176V-92Z" fill="#ffe9ae" opacity=".28" />}<path d="M-15 0L-10 -104H10L15 0Z" fill="#f4efe2" /><path d="M-13 -34h26l2 18h-30zM-11 -72h22l1 16h-24z" fill="#d0503e" /><rect x="-12" y="-124" width="24" height="20" rx="3" fill={on ? '#ffe9a0' : '#39424e'} /><path d="M-15 -124L0 -142 15 -124Z" fill="#d0503e" /></>}</Spot>
      <Spot id="library" x={640} y={262}>{on => <><rect x="-52" y="-62" width="104" height="62" fill="#d8c9a8" /><path d="M-60 -62L0 -94 60 -62Z" fill="#5a7f9c" />{[-36, -12, 12, 36].map(x => <rect key={x} x={x - 5} y="-52" width="10" height="36" rx="5" fill={win(on)} />)}<rect x="-60" y="-4" width="120" height="6" fill="#b8a888" /></>}</Spot>
      <Spot id="workshop" x={490} y={270}>{on => <><rect x="-40" y="-50" width="80" height="50" fill="#a8674a" /><path d="M-48 -50L-20 -78 48 -50Z" fill="#54394a" /><rect x="-28" y="-38" width="22" height="18" fill={win(on)} /><rect x="8" y="-34" width="18" height="34" fill="#4a3028" />{on && [-30, -6, 18, 40].map((x, i) => <circle key={x} cx={x} cy={-54 + (i % 2) * 5} r="4" fill={['#ffd166', '#5fe0c8', '#ff8f70', '#8fb8ff'][i]} />)}</>}</Spot>
      <Spot id="garden" x={356} y={276}>{on => <>{[-34, 0, 34].map((x, i) => <g key={x}><rect x={x - 3} y="-24" width="6" height="24" fill="#6a4a34" /><circle cx={x} cy={-38 - (i % 2) * 6} r="18" fill="#3f8f52" />{on && [[-7, -42], [5, -34], [2, -48]].map(([a, b], j) => <circle key={j} cx={x + a!} cy={b! - (i % 2) * 6} r="3.4" fill="#ff9d3c" />)}</g>)}<rect x="-50" y="-6" width="24" height="4" fill="#c9a26a" /></>}</Spot>
      <Spot id="bakery" x={222} y={276}>{on => <><rect x="-38" y="-52" width="76" height="52" fill="#efdcb8" /><path d="M-46 -52L0 -80 46 -52Z" fill="#c2573c" /><path d="M-38 -34h76v9h-76z" fill="#e8806a" /><rect x="-28" y="-24" width="30" height="16" fill={win(on)} /><rect x="12" y="-24" width="16" height="24" fill="#7a4a30" /><rect x="18" y="-86" width="10" height="22" fill="#9a8a7a" />{on && <path d="M23 -90q-10 -10 0 -20t0 -20" fill="none" stroke="#fff" strokeWidth="4" opacity=".5" strokeLinecap="round" />}</>}</Spot>
      <rect y="318" width="900" height="62" fill="#123c50" /><path d="M0 318H900" stroke="#4f9aa8" strokeWidth="3" opacity=".6" />
      <Spot id="dock" x={96} y={322}>{on => <><path d="M-60 -6H70V2H-60Z" fill="#9a7048" />{[-50, -10, 30, 62].map(x => <rect key={x} x={x} y="0" width="6" height="26" fill="#6e4e34" />)}<path d="M-34 14q30 14 60 0l-8 14h-44z" fill="#ffd166" />{on && <><rect x="56" y="-44" width="4" height="40" fill="#5a4030" /><circle cx="58" cy="-48" r="7" fill="#ffe08a" /></>}</>}</Spot>
      {places.map((p, i) => <path key={p} d={`M${150 + i * 118} 336h34M${168 + i * 118} 350h22`} stroke="#ffe08a" strokeWidth="3" strokeLinecap="round" opacity=".55" />)}
    </svg>
  )
}
