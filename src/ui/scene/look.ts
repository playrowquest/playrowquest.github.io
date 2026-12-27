import { Color, Vector3 } from 'three'
import { neonLights } from './neon'
import type { Time, Weather, World } from '../../content/worlds'

/** Light, sky and haze for one world at one time of day. */
export interface Look {
  top: Color; low: Color; fog: Color; sun: Color; sunDir: Vector3
  sunLight: number; skyLight: number; ground: Color; night: number; fogNear: number; fogFar: number; cloud: number; neon: boolean
}

export function lookFor(world: World, time: Time, weather: Weather, neon = false): Look {
  if (neon) return neonLook(world, weather)
  if (world.realm === 'deep') return deepLook(world, time)
  const top = new Color(world.card.sky[0]), low = new Color(world.card.sky[1])
  let sun = new Color('#fff3d6'), sunDir = new Vector3(-0.45, 0.62, -0.65), sunLight = 2.3, skyLight = 1.55, night = 0
  if (time === 'day') { top.lerp(new Color('#3f97d6'), 0.6) }
  if (time === 'dawn') { top.lerp(new Color('#7a93c9'), 0.5); low.lerp(new Color('#ffd0b8'), 0.65); sun = new Color('#ffd7b0'); sunDir = new Vector3(-0.5, 0.2, -0.85); sunLight = 1.9; skyLight = 1.35 }
  if (time === 'sunset') { top.lerp(new Color('#5b5a9c'), 0.6); low.lerp(new Color('#ff9a52'), 0.7); sun = new Color('#ffb066'); sunDir = new Vector3(0.35, 0.15, -0.92); sunLight = 2.1; skyLight = 1.15 }
  if (time === 'night') { top.lerp(new Color('#070d26'), 0.93); low.lerp(new Color('#24406b'), 0.86); sun = new Color('#cfdcff'); sunDir = new Vector3(0.3, 0.42, -0.85); sunLight = 1.0; skyLight = 0.75; night = 1 }
  let fogNear = 90, fogFar = 330, cloud = 0.45
  if (weather === 'mist') { fogNear = 25; fogFar = 210; cloud = 0.7 }
  if (weather === 'rain' || weather === 'snow') { const g = new Color(night ? '#1c2b44' : '#a9b8c2'); top.lerp(g, 0.6); low.lerp(g, 0.45); fogNear = 40; fogFar = 250; sunLight *= 0.6; cloud = 1 }
  if (weather === 'dust') { low.lerp(new Color('#e8c188'), 0.5); fogNear = 40; fogFar = 240 }
  return { top, low, fog: low.clone().lerp(top, 0.12), sun, sunDir: sunDir.normalize(), sunLight, skyLight, ground: new Color(world.ground[1]).multiplyScalar(night ? 0.3 : 0.7), night, fogNear, fogFar, cloud, neon }
}

/** The neon look has one time of day: a dark sky with the world's light along the horizon. */
function neonLook(world: World, weather: Weather): Look {
  const [land, light] = neonLights(world.id)
  const low = land.clone().multiplyScalar(0.07).lerp(new Color('#050a20'), 0.4)
  return {
    top: new Color('#01030c'), low, fog: low.clone().multiplyScalar(0.55), sun: light.clone(), sunDir: new Vector3(0.12, 0.17, -1).normalize(), sunLight: 1, skyLight: 1,
    ground: new Color('#020409'), night: 1, fogNear: weather === 'mist' ? 40 : 80, fogFar: weather === 'mist' ? 230 : 330, cloud: 0, neon: true,
  }
}

/** Under water the light comes from above, and everything far away turns blue. */
function deepLook(world: World, time: Time): Look {
  const dim = { day: 1, dawn: 0.85, sunset: 0.7, night: 0.38 }[time], top = new Color(world.card.sky[1]).multiplyScalar(dim), low = new Color(world.card.sky[0]).multiplyScalar(dim)
  if (time === 'sunset') top.lerp(new Color('#e8a07a'), 0.25)
  return { top, low, fog: low.clone().lerp(top, 0.12), sun: new Color('#dffaff'), sunDir: new Vector3(-0.2, 0.95, -0.2).normalize(), sunLight: 1.9 * dim, skyLight: 1.7 * dim, ground: new Color('#2f6f86').multiplyScalar(dim), night: time === 'night' ? 1 : 0, fogNear: 22, fogFar: 190, cloud: 0, neon: false }
}
