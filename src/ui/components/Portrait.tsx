import type { Avatar } from '../../content/avatar'

/** The flat picture of an avatar, for menus. Same parts as the 3D rower, and like them without a face. */
export function Portrait({ avatar: a, background, size = 44, className = '' }: { avatar: Avatar; background: string; size?: number; className?: string }) {
  const { skin, hairColor: hair, headColor: worn } = a
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className={`shrink-0 overflow-hidden rounded-full ${className}`}>
      <rect width="100" height="100" fill={background} />
      {a.head === 'long' && <path d="M26 40q-6 40 4 52h40q10-12 4-52z" fill={hair} />}
      <path d="M10 104q2-34 40-34t40 34z" fill={a.outfit === 'vest' ? a.trim : a.cloth} />
      {a.outfit === 'vest' && <path d="M42 70h16l-3 34H45z" fill={a.cloth} />}
      {a.outfit === 'robe' && <path d="M36 72q14 10 28 0l3 5q-10 8-13 7v20h-8V84q-3 1-13-7z" fill={a.trim} />}
      {a.outfit === 'coat' && <path d="M12 96h76v8H12z" fill={a.trim} />}
      <path d="M42 60h16v13q-8 7-16 0z" fill={skin} />
      {(a.head === 'hijab' || a.head === 'hood') && <path d={a.head === 'hijab' ? 'M50 12c-23 0-28 20-26 38 1 12-4 20-6 28 14 12 50 12 64 0-2-8-7-16-6-28 2-18-3-38-26-38z' : 'M50 8c-26 4-31 24-28 44 2 13 0 18-2 24 18 10 42 10 60 0-2-6-4-11-2-24 3-20-2-40-28-44z'} fill={worn} />}
      <ellipse cx="50" cy="44" rx={a.head === 'hijab' || a.head === 'hood' ? 18 : 22} ry={a.head === 'hijab' || a.head === 'hood' ? 22 : 25} fill={skin} />
      {a.beard === 'short' && <path d="M29 48q3 24 21 24t21-24q-6 8-12 7-9-3-18 0-6 1-12-7z" fill={hair} />}
      {a.beard === 'full' && <path d="M28 46q0 40 22 42 22-2 22-42-6 9-13 8-9-3-18 0-7 1-13-8z" fill={hair} />}
      {['short', 'curly', 'long', 'bun'].includes(a.head) && <path d="M27 42q-3-28 23-28t23 28q-6-12-14-15-16 4-23 2-7 4-9 13z" fill={hair} />}
      {a.head === 'curly' && [[30, 26], [40, 17], [52, 14], [63, 19], [71, 28], [27, 37], [73, 38]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="8.5" fill={hair} />)}
      {a.head === 'bun' && <circle cx="50" cy="12" r="9" fill={hair} />}
      {a.head === 'kufi' && <><path d="M28 32q2-19 22-19t22 19q-22-8-44 0z" fill={worn} /><path d="M27 34q23-9 46 0l-1-6q-22-8-44 0z" fill="#000" opacity=".14" /></>}
      {a.head === 'turban' && <><path d="M24 36q-4-26 26-28 30 2 26 28-26-12-52 0z" fill={worn} /><path d="M26 32q22-20 46-14M27 24q20-14 38-14" stroke="#000" strokeWidth="2.4" opacity=".16" fill="none" /></>}
      {a.head === 'cap' && <><path d="M27 34q0-21 23-21t23 21z" fill={worn} /><path d="M26 33h48q8 4 2 7-26-6-52 0-6-3 2-7z" fill={worn} /><path d="M26 33h48q8 4 2 7-26-6-52 0-6-3 2-7z" fill="#000" opacity=".2" /></>}
      {a.head === 'sunhat' && <><path d="M30 30q2-20 20-20t20 20z" fill={worn} /><path d="M30 26h40v6H30z" fill={a.trim} /><ellipse cx="50" cy="33" rx="37" ry="6.5" fill={worn} /></>}
      {a.glasses === 'round' && <g fill="none" stroke="#2a2d30" strokeWidth="2.4"><circle cx="41" cy="44" r="7" /><circle cx="59" cy="44" r="7" /><path d="M48 43q2-2 4 0" /></g>}
      {a.glasses === 'sun' && <path d="M32 39h36v6q-1 7-8 7t-8-8h-4q-1 8-8 8t-8-7z" fill="#15181b" />}
    </svg>
  )
}
