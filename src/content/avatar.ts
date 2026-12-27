export const HEADS = [
  { id: 'short', name: 'Short hair' }, { id: 'curly', name: 'Curly hair' }, { id: 'long', name: 'Long hair' }, { id: 'bun', name: 'Bun' }, { id: 'bald', name: 'No hair' },
  { id: 'kufi', name: 'Kufi' }, { id: 'hijab', name: 'Hijab' }, { id: 'turban', name: 'Turban' }, { id: 'cap', name: 'Sports cap' }, { id: 'sunhat', name: 'Sun hat' }, { id: 'hood', name: 'Hood' },
] as const
export const BEARDS = [{ id: 'none', name: 'None' }, { id: 'short', name: 'Short' }, { id: 'full', name: 'Full' }] as const
export const OUTFITS = [{ id: 'coat', name: 'Coat' }, { id: 'vest', name: 'Vest' }, { id: 'robe', name: 'Long robe' }] as const
export const GLASSES = [{ id: 'none', name: 'None' }, { id: 'round', name: 'Glasses' }, { id: 'sun', name: 'Sunglasses' }] as const

interface Swatch { name: string; color: string }
export const SKINS: Swatch[] = [{ name: 'Porcelain', color: '#f3d3bd' }, { name: 'Peach', color: '#e8b896' }, { name: 'Honey', color: '#d9a273' }, { name: 'Olive', color: '#c58d67' }, { name: 'Bronze', color: '#a86f48' }, { name: 'Chestnut', color: '#85532f' }, { name: 'Cocoa', color: '#623a22' }, { name: 'Ebony', color: '#432717' }]
export const HAIRS: Swatch[] = [{ name: 'Black', color: '#1d1a1c' }, { name: 'Dark brown', color: '#3f2a20' }, { name: 'Brown', color: '#6f4a2f' }, { name: 'Auburn', color: '#9a4a2a' }, { name: 'Blond', color: '#d8b069' }, { name: 'Grey', color: '#9a9ea3' }, { name: 'White', color: '#eceae4' }]
export const CLOTHS: Swatch[] = [{ name: 'Teal', color: '#2c6e7a' }, { name: 'Sea blue', color: '#2f6fc2' }, { name: 'Night', color: '#28305c' }, { name: 'Emerald', color: '#1f8a5b' }, { name: 'Olive', color: '#7d8a45' }, { name: 'Saffron', color: '#e0a02e' }, { name: 'Terracotta', color: '#c9603f' }, { name: 'Ruby', color: '#a8323f' }, { name: 'Plum', color: '#7a4a86' }, { name: 'Rose', color: '#d98aa0' }, { name: 'Sand', color: '#d9c7a0' }, { name: 'Pearl', color: '#f4efe2' }, { name: 'Slate', color: '#5a6872' }, { name: 'Charcoal', color: '#2f3539' }]

/** How a player looks. Everything is free from the start: nobody should have to earn being themselves. */
export interface Avatar {
  skin: string; head: (typeof HEADS)[number]['id']; headColor: string; hairColor: string
  beard: (typeof BEARDS)[number]['id']; glasses: (typeof GLASSES)[number]['id']; outfit: (typeof OUTFITS)[number]['id']; cloth: string; trim: string
}
export const DEFAULT_AVATAR: Avatar = { skin: '#c58d67', head: 'kufi', headColor: '#f4efe2', hairColor: '#3f2a20', beard: 'none', glasses: 'none', outfit: 'coat', cloth: '#2c6e7a', trim: '#e0a02e' }
/** Heads that show hair rather than something worn. */
export const showsHair = (head: Avatar['head']) => ['short', 'curly', 'long', 'bun'].includes(head)

/** Builds a look from numbers between 0 and 1, for the surprise button. */
export function randomAvatar(rnd: () => number): Avatar {
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length) % list.length]!
  const cloth = pick(CLOTHS).color, head = pick(HEADS).id
  return { skin: pick(SKINS).color, head, headColor: pick(CLOTHS).color, hairColor: pick(HAIRS).color, beard: ['long', 'bun', 'hijab'].includes(head) || rnd() < 0.55 ? 'none' : pick(BEARDS).id, glasses: rnd() < 0.7 ? 'none' : pick(GLASSES).id, outfit: pick(OUTFITS).id, cloth, trim: pick(CLOTHS.filter(c => c.color !== cloth)).color }
}
