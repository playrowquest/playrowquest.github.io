import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Component, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Color, Fog, Group, NoToneMapping, type PerspectiveCamera } from 'three'
import type { Avatar } from '../../content/avatar'
import { DEFAULT_BOAT, type Boat, cosmeticById } from '../../content/cosmetics'
import { realmOf, type Time, type Weather, type World } from '../../content/worlds'
import type { GameEngine } from '../../domain/game/engine'
import { bend, windingAt } from './bend'
import { createBoat } from './boat'
import { neonLights } from './neon'
import { lookFor } from './look'
import { laneX, laneWidth, MomentsLayer } from './moments'
import { createDepths, createGround, createIslands, createSwarm, type Layer } from './realms'
import { Spray } from './spray'
import { createRidges, createSky, createWater, createWeather } from './surroundings'
import { Banks } from './terrain'

/** Scene units per second at the player's comfortable speed, whatever that speed is. */
const CRUISE_UNITS = 9

export interface StageSource {
  engine: GameEngine | null
  ghostAt: number | null
  strokeRate: number
  /** Companions who travel alongside, by colour. */
  party?: readonly { color: string; avatar: Avatar }[]
}
interface Props {
  world: World
  time: Time
  weather: Weather
  boat: Boat
  avatar: Avatar
  /** Looks at the rower instead of the river, for dressing up. */
  closeup?: boolean
  /** Read every frame. Without an engine the boat drifts along by itself, for menus. */
  read: () => StageSource
  reduced: boolean
  neon: boolean
  graphics: 'auto' | 'high' | 'low'
}

function River({ world, time, weather, boat, avatar, closeup, read, reduced, neon, graphics }: Props) {
  const scene = useThree(s => s.scene)
  const setDpr = useThree(s => s.setDpr)
  const lanes = read().engine?.config.lanes ?? 3
  const playing = !!read().engine
  const half = (lanes * laneWidth(lanes)) / 2 + 3
  const root = useRef<Group>(null), realm = realmOf(world)

  const parts = useMemo(() => {
    const look = lookFor(world, time, weather, neon), detail = graphics === 'low' ? 0.5 : 1, lights = neonLights(world.id)
    const layers: Layer[] = realm === 'river' ? [] : [createGround(world, look, realm, laneWidth(lanes)), createSwarm(realm, realm === 'deep' ? ['#ffb347', '#6fd3ff', '#ff7fa0', '#ffe07a'] : ['#ffffff', '#5b6f8a', '#f4e6c8'], neon, lights[1])]
    if (realm === 'deep') layers.push(createDepths(look))
    if (realm === 'sky') layers.push(createIslands(world, half, detail, neon))
    return {
      look, layers, sky: realm === 'deep' ? null : createSky(look), ridges: createRidges(world, look), banks: realm === 'sky' ? null : new Banks(world, half, detail, neon),
      water: realm !== 'river' ? null : createWater(world, look, half, neon && boat.wake === 'wake-foam' ? `#${neonLights(world.id)[1].getHexString()}` : cosmeticById(boat.wake)?.color ?? '#ffffff', laneWidth(lanes)),
      weather: reduced ? null : createWeather(weather),
      moments: playing ? new MomentsLayer(world, lanes, neon) : null, spray: new Spray(),
    }
  }, [world, realm, time, weather, half, lanes, playing, reduced, graphics, boat.wake, neon])
  const boatModel = useMemo(() => createBoat(boat, false, neon, realm, undefined, avatar), [boat, neon, realm, avatar])
  const ghostModel = useMemo(() => createBoat({ ...DEFAULT_BOAT, hull: boat.hull }, true, neon, realm, undefined, avatar), [boat.hull, neon, realm, avatar])
  const party = read().party
  const friends = useMemo(() => (party ?? []).map(f => createBoat(DEFAULT_BOAT, false, neon, realm, f.color, f.avatar)), [party, neon, realm])

  useEffect(() => {
    // Three.js scenes are configured by assignment.
    scene.fog = new Fog(parts.look.fog, parts.look.fogNear, parts.look.fogFar)
    return () => { for (const p of [parts.sky, parts.ridges, parts.banks, parts.water, parts.weather, parts.moments, parts.spray, ...parts.layers]) p?.dispose() }
  }, [parts, scene])
  useEffect(() => () => boatModel.dispose(), [boatModel])
  useEffect(() => () => ghostModel.dispose(), [ghostModel])
  useEffect(() => () => friends.forEach(f => f.dispose()), [friends])

  const s = useRef({ drift: 400, phase: 0, clock: 0, glints: 0, frames: 0, slow: 0, dpr: 0, effort: 0 })
  useFrame(({ camera, size }, rawDt) => {
    const st = s.current, dt = Math.min(rawDt, 0.1)
    const { engine, ghostAt, strokeRate } = read()
    st.clock += dt
    const scale = engine ? CRUISE_UNITS / engine.config.cruise : 1
    const moving = !engine || engine.phase === 'rowing'
    if (!engine) st.drift += dt * (reduced ? 1.5 : 5)
    const travel = engine ? engine.distance * scale + 400 : st.drift
    const speed = engine ? engine.speed / engine.config.cruise : 0.6
    const winding = windingAt(travel) * (reduced ? 0.4 : 1)
    bend.value[0] = winding

    const rate = engine ? strokeRate : 17
    st.effort += ((moving && rate > 5 ? 1 : 0) - st.effort) * Math.min(1, dt * 2.5)
    const before = st.phase
    if (moving && rate > 5) st.phase = (st.phase + (rate / 60) * dt) % 1
    boatModel.setPhase(st.phase, st.effort)
    const x = engine ? laneX(engine.lanePosition, lanes) : 0
    const surge = st.phase < 0.34 ? Math.sin((st.phase / 0.34) * Math.PI) : 0
    const b = boatModel.group
    b.position.set(x, Math.sin(st.clock * 1.5) * (realm === 'river' ? 0.06 : 0.16), reduced ? 0 : -surge * 0.35 * st.effort)
    b.rotation.set((reduced ? 0 : surge * 0.025) + Math.sin(st.clock * 1.1) * 0.012, engine ? (engine.lanePosition - engine.lane) * 0.16 : 0, engine ? (engine.lane - engine.lanePosition) * (realm === 'river' ? -0.09 : -0.42) : 0)
    if (before < 0.3 && st.phase >= 0.3 && st.effort > 0.4 && !reduced) for (const side of [-1, 1]) if (realm !== 'sky') parts.spray.burst(x + side * (realm === 'deep' ? 2.3 : 3.4), 0.2, 1.8, new Color('#eafcff'), 6, 2.4)

    if (engine && parts.moments) {
      parts.moments.update(engine, engine.distance, scale, st.clock)
      if (engine.tally.glints > st.glints && !reduced) parts.spray.burst(x, 1.4, -1, new Color('#ffdf7a'), 14, 5)
      st.glints = engine.tally.glints
    }
    ghostModel.group.visible = engine !== null && ghostAt !== null
    if (engine && ghostAt !== null) {
      ghostModel.group.position.set(laneX(lanes - 1, lanes), Math.sin(st.clock * 1.3) * 0.06, -(ghostAt - engine.distance) * scale)
      ghostModel.setPhase((st.phase + 0.5) % 1, st.effort)
    }
    friends.forEach((f, i) => {
      const s = i ? 1 : -1, t = st.clock + i * 2.1
      f.group.position.set(s * ((lanes * laneWidth(lanes)) / 2 + (realm === 'sky' ? 5 : 2.6)) + Math.sin(t * 0.4) * 0.5, Math.sin(t * 1.4) * 0.1 + (realm === 'river' ? 0 : Math.sin(t * 0.5) * 0.7), (i ? -19 : -12) + Math.sin(t * 0.23) * 2.2)
      f.setPhase((st.phase + 0.12 + i * 0.09) % 1, st.effort)
    })
    parts.banks?.update(travel)
    parts.water?.update(st.clock, travel, x, speed)
    parts.sky?.update(st.clock)
    for (const l of parts.layers) l.update(st.clock, travel)
    parts.ridges.update(winding)
    parts.weather?.update(st.clock, travel)
    parts.spray.update(dt)

    const cam = camera as PerspectiveCamera
    const upright = size.height > size.width
    const sway = reduced ? 0 : Math.sin(st.clock * 0.35) * 0.25
    if (engine) {
      cam.position.set(x * 0.8 + sway, upright ? 8.6 : 5.4, upright ? 17 : 11.5)
      cam.lookAt(x * 0.7, upright ? -4.6 : size.height < 480 ? -1.6 : 1.1, -17)
    } else if (closeup) {
      const turn = reduced ? 0.45 : 0.45 + Math.sin(st.clock * 0.35) * 0.55
      cam.position.set(Math.sin(turn) * 3.6, 2.25, 0.3 + Math.cos(turn) * 3.6)
      cam.lookAt(0, 1.12, 0.15)
    } else {
      const wide = size.width > 900
      cam.position.set((wide ? -5.5 : -4) + sway, 2.7, upright ? 14 : 9)
      cam.lookAt(wide ? -4.6 : 0, upright ? 0.4 : 2.1, -14)
    }
    const fov = upright ? 62 : 52
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix() }

    // On a slow device, trade sharpness for smoothness.
    if (graphics === 'auto') {
      st.frames++
      if (rawDt > 1 / 40) st.slow++
      if (st.frames >= 90) {
        if (st.slow > 45 && st.dpr < 3) { st.dpr++; setDpr([1.25, 1, 0.75, 0.6][st.dpr]!) }
        st.frames = st.slow = 0
      }
    }
  })

  const { look } = parts
  return (
    <group ref={root}>
      <hemisphereLight args={[look.low.clone().lerp(new Color('#ffffff'), look.night ? 0.1 : 0.5), look.ground, look.skyLight]} />
      <directionalLight color={look.sun} intensity={look.sunLight} position={[look.sunDir.x * 50 - 20, look.sunDir.y * 50 + 18, 26]} />
      {parts.sky && <primitive object={parts.sky.mesh} />}
      {parts.layers.map((l, i) => <primitive key={i} object={l.object} />)}
      {friends.map((f, i) => <primitive key={`f${i}`} object={f.group} />)}
      <primitive object={parts.ridges.group} />
      {parts.banks && <primitive object={parts.banks.group} />}
      {parts.water && <primitive object={parts.water.mesh} />}
      {parts.moments && <primitive object={parts.moments.group} />}
      {parts.weather && <primitive object={parts.weather.points} />}
      <primitive object={parts.spray.points} />
      <primitive object={boatModel.group} />
      <primitive object={ghostModel.group} />
    </group>
  )
}

/** Without WebGL the game still runs; only the picture is missing. */
class Fallback extends Component<{ children: ReactNode; world: World; onFail?: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFail?.() }
  render() {
    if (!this.state.failed) return this.props.children
    const { sky } = this.props.world.card
    return <div className="absolute inset-0" style={{ background: `linear-gradient(${sky[0]}, ${sky[1]} 45%, ${this.props.world.water.shallow} 46%, ${this.props.world.water.deep})` }} />
  }
}

export default function Stage(props: Props & { onFail?: () => void }) {
  const { onFail, ...rest } = props
  return (
    <Fallback world={props.world} {...(onFail ? { onFail } : {})}>
      <Canvas
        className="!absolute inset-0" flat={false} dpr={props.graphics === 'low' ? 0.8 : props.graphics === 'high' ? [1, 2] : [1, 1.6]}
        gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: NoToneMapping }} camera={{ fov: 52, near: 0.3, far: 1200, position: [0, 5, 12] }}
        aria-hidden="true"
      >
        <River {...rest} />
      </Canvas>
    </Fallback>
  )
}
