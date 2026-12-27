import { AdditiveBlending, BackSide, Color, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, Vector3, type Material } from 'three'
import type { Realm, World } from '../../content/worlds'
import { random } from '../../domain/game/random'
import { bend, bendable, GLSL_BEND } from './bend'
import { buildFlier, buildIsland } from './kit'
import type { Look } from './look'
import { neonLights, neonMaterial, withEdges } from './neon'
import { GLSL_NOISE } from './noise'

export interface Layer { object: Group | Mesh; update(time: number, travel: number): void; dispose(): void }

const shader = (uniforms: Record<string, { value: unknown }>, vertexShader: string, fragmentShader: string, options = {}) => new ShaderMaterial({ uniforms: { uBend: bend, time: { value: 0 }, travel: { value: 0 }, ...uniforms }, vertexShader, fragmentShader, ...options })
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'

/** The sea floor, with moving light on it, or a sea of clouds far below. */
export function createGround(world: World, look: Look, realm: Realm, laneWidth: number): Layer {
  const geometry = new PlaneGeometry(520, 480, 52, 70)
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, 0, -200)
  const [land] = neonLights(world.id), cloud = realm === 'sky'
  const material = shader(
    { low: { value: new Color(cloud ? world.water.deep : world.ground[0]).multiplyScalar(look.night && !look.neon ? 0.3 : 1) }, high: { value: new Color(world.water.shallow).multiplyScalar(look.night && !look.neon ? 0.35 : 1) }, fog: { value: look.fog }, near: { value: look.fogNear }, far: { value: look.fogFar }, cloud: { value: cloud ? 1 : 0 }, neon: { value: look.neon ? 1 : 0 }, grid: { value: land }, lane: { value: laneWidth } },
    /* glsl */ `uniform float time, travel, cloud; varying vec2 w; varying float depth, lift; ${GLSL_NOISE} ${GLSL_BEND}
      void main(){ vec3 p=position; vec2 a=vec2(p.x,p.z-travel); lift=noise(a*.035+time*.01)*.65+noise(a*.09)*.35; p.y+=cloud>.5?lift*7.:lift*1.6; w=a; vec4 m=bendView(modelViewMatrix*vec4(p,1.)); depth=-m.z; gl_Position=projectionMatrix*m; }`,
    /* glsl */ `uniform float time, near, far, cloud, neon, lane; uniform vec3 low, high, fog, grid; varying vec2 w; varying float depth, lift; ${GLSL_NOISE}
      float web(vec2 p){ float a=abs(noise(p+time*.25)-.5), b=abs(noise(p*1.35-time*.2+7.)-.5); return smoothstep(.09,0.,a)+smoothstep(.07,0.,b); }
      void main(){
        vec3 c;
        if(cloud>.5){ float n=lift*.7+noise(w*.16+time*.03)*.22+noise(w*.4)*.08; c=mix(low,high,smoothstep(.22,.72,n)); }
        else { c=low*(.55+.35*lift)+low*high*web(w*.32)*.55/(1.+depth*.02); }
        if(neon>.5){ vec2 q=w/(lane*(cloud>.5?2.:1.)), d=max(fwidth(q),vec2(1e-4)), g=abs(fract(q-.5)-.5), l=(1.-smoothstep(d*.7,d*1.9,g))*(1.-smoothstep(.12,.6,d)); c=grid*(.015+.05*lift)+grid*max(l.x,l.y)*.55; }
        c=mix(c,fog,smoothstep(near,far,depth)); gl_FragColor=vec4(c,1.); ${END} }`)
  const mesh = new Mesh(geometry, material)
  mesh.position.y = cloud ? -19 : -7.4
  mesh.frustumCulled = false
  return { object: mesh, update(t, z) { material.uniforms.time!.value = t; material.uniforms.travel!.value = z % 10000 }, dispose() { geometry.dispose(); material.dispose() } }
}

/** Seen from below, the surface is a bright ceiling that fades into blue. */
export function createDepths(look: Look): Layer {
  const group = new Group()
  const dome = shader({ top: { value: look.top }, low: { value: look.low }, neon: { value: look.neon ? 1 : 0 } },
    'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    /* glsl */ `uniform vec3 top, low; uniform float time, neon; varying vec3 v; ${GLSL_NOISE}
      void main(){ vec3 d=normalize(v); float h=clamp(d.y,0.,1.); vec2 p=d.xz/(d.y+.22);
        float n=noise(p*3.+time*.12)*.6+noise(p*6.5-time*.16)*.4;
        vec3 c=mix(low,top,smoothstep(0.,.3,h)); c+=mix(top,vec3(1.),.35)*smoothstep(.28,.95,h)*(.35+n*.75)*(1.-neon*.7);
        gl_FragColor=vec4(c,1.); ${END} }`, { side: BackSide, depthWrite: false })
  const sky = new Mesh(new SphereGeometry(900, 32, 20), dome)
  sky.renderOrder = -10
  sky.frustumCulled = false
  group.add(sky)
  // Shafts of light that lean and sway.
  const beam = shader({ color: { value: look.top.clone().lerp(new Color('#ffffff'), 0.6) }, strength: { value: look.night ? 0.05 : 0.13 } },
    'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    `uniform vec3 color; uniform float strength; varying vec2 u; void main(){ float a=smoothstep(0.,.5,u.x)*smoothstep(1.,.5,u.x)*smoothstep(0.,.9,u.y); gl_FragColor=vec4(color,a*strength); }`, { transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending })
  const plane = new PlaneGeometry(9, 60), beams = Array.from({ length: 7 }, (_, i) => { const m = new Mesh(plane, beam); m.position.set((i - 3) * 15 + (i % 2) * 5, 14, -34 - (i * 29) % 70); m.renderOrder = 3; group.add(m); return m })
  return { object: group, update(t) { dome.uniforms.time!.value = t; beams.forEach((m, i) => { m.rotation.z = 0.32 + Math.sin(t * 0.18 + i * 1.7) * 0.09 }) }, dispose() { sky.geometry.dispose(); dome.dispose(); plane.dispose(); beam.dispose() } }
}

const CHUNK = 50, AHEAD = 7
/** Islands that hang in the air on both sides of the route. */
export function createIslands(world: World, half: number, detail: number, neon: boolean): Layer {
  const group = new Group(), [land] = neonLights(world.id)
  const material: Material = neon ? neonMaterial(land) : bendable(new MeshLambertMaterial({ vertexColors: true, flatShading: true }))
  const kinds = [...world.props.map(p => p.kind), world.landmark].map((kind, i) => { const g = buildIsland(world, kind, i); const m = new InstancedMesh(neon ? withEdges(g) : g, material, 40); m.frustumCulled = false; group.add(m); return m })
  let index = NaN
  const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), p = new Vector3(), s = new Vector3()
  return {
    object: group,
    update(_t, z) {
      const now = Math.floor(z / CHUNK)
      group.position.z = z - now * CHUNK
      if (now === index) return
      index = now
      const count = kinds.map(() => 0)
      for (let c = now - 1; c < now + AHEAD; c++) for (let side = 0; side < 2; side++) {
        const rnd = random(c * 193 + side * 31 + 5), n = detail < 1 ? 1 : 2
        for (let i = 0; i < n; i++) {
          const far = i === 0 ? rnd() * 14 : 22 + rnd() * 46, k = (c % 5 === 2 && i === 0 && side === 0) ? kinds.length - 1 : Math.floor(rnd() * (kinds.length - 1)), at = count[k]!++
          if (at >= 40) continue
          const size = 0.95 + rnd() * 0.7
          p.set((side ? 1 : -1) * (half + 7.5 * size + far), -5 + rnd() * (i ? 17 : 7), -((c + rnd()) * CHUNK - now * CHUNK))
          kinds[k]!.setMatrixAt(at, m.compose(p, q.setFromAxisAngle(up, rnd() * 6.28), s.setScalar(size)))
        }
      }
      kinds.forEach((mesh, i) => { mesh.count = Math.min(40, count[i]!); mesh.instanceMatrix.needsUpdate = true })
    },
    dispose() { kinds.forEach(k => { k.geometry.dispose(); k.dispose() }); material.dispose() },
  }
}

/** Fish or birds that wander alongside in loose groups. */
export function createSwarm(realm: Realm, colors: string[], neon: boolean, light: Color): Layer {
  const group = new Group(), material: Material = neon ? neonMaterial(light) : bendable(new MeshLambertMaterial({ vertexColors: true, flatShading: true }))
  const each = 14, meshes = colors.map(c => { const g = buildFlier(realm === 'deep' ? 'fish' : 'bird', c), m = new InstancedMesh(neon ? withEdges(g) : g, material, each); m.frustumCulled = false; group.add(m); return m })
  const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), up = new Vector3(0, 1, 0), roll = new Quaternion(), forward = new Vector3(0, 0, 1)
  return {
    object: group,
    update(t, z) {
      meshes.forEach((mesh, g) => {
        const rnd = random(g * 71 + 9), side = g % 2 ? 1 : -1, lap = 130 + g * 23, zc = ((z * 0.8 + g * 61) % lap) - lap + 30, xc = side * (15 + g * 4) + Math.sin(t * 0.16 + g) * 5, yc = (realm === 'deep' ? 1.5 : 8) + g * 1.6
        for (let i = 0; i < each; i++) {
          const a = rnd() * 6.28, r = 1.5 + rnd() * 5, w = t * (0.5 + rnd() * 0.3) + a
          p.set(xc + Math.cos(w) * r, yc + Math.sin(w * 1.3 + i) * 1.4, zc + Math.sin(w) * r * 1.2)
          q.setFromAxisAngle(up, -w)
          if (realm === 'sky') q.multiply(roll.setFromAxisAngle(forward, Math.sin(t * 6 + i) * 0.35))
          mesh.setMatrixAt(i, m.compose(p, q, s.set(1, realm === 'sky' ? 1 + Math.sin(t * 7 + i) * 0.5 : 1, 1).multiplyScalar((realm === 'sky' ? 0.5 : 0.8) * (1 + rnd() * 0.7))))
        }
        mesh.instanceMatrix.needsUpdate = true
      })
    },
    dispose() { meshes.forEach(x => { x.geometry.dispose(); x.dispose() }); material.dispose() },
  }
}
