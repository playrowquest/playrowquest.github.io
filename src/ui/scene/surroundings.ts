import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, PlaneGeometry, Points, ShaderMaterial, SphereGeometry, NormalBlending } from 'three'
import type { Weather, World } from '../../content/worlds'
import { bend, GLSL_BEND } from './bend'
import type { Look } from './look'
import { neonLights } from './neon'
import { fbm, GLSL_NOISE } from './noise'

export function createSky(look: Look) {
  const material = new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: look.top }, low: { value: look.low }, sun: { value: look.sun }, dir: { value: look.sunDir }, night: { value: look.night }, neon: { value: look.neon ? 1 : 0 }, cloud: { value: look.cloud }, time: { value: 0 } },
    vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */ `
      uniform vec3 top, low, sun, dir; uniform float night, neon, cloud, time; varying vec3 v; ${GLSL_NOISE}
      void main(){
        vec3 d=normalize(v); float h=clamp(d.y,0.,1.);
        vec3 c=mix(low,top,pow(h,.55));
        float s=max(dot(d,dir),0.);
        c+=sun*(pow(s,8.)*.16+pow(s,60.)*.25)*(1.-night*.5)*(1.-neon*.6);
        c=mix(c,mix(sun,vec3(1.),.55),smoothstep(.9988,.9993,s));
        vec2 p=d.xz/(d.y+.16)*1.3+vec2(time*.004,0.);
        float n=noise(p*1.4)*.55+noise(p*3.1+4.)*.3+noise(p*7.)*.15;
        float k=smoothstep(.62-.22*cloud,.86,n)*smoothstep(.02,.22,d.y);
        c=mix(c,mix(low,vec3(1.),.55-.5*night),k*(.75-.35*night));
        vec2 g=floor(d.xz/(d.y+.35)*150.); float st=step(.9965,hash(g))*smoothstep(.08,.4,d.y)*night*(1.-k);
        c+=st*(.5+.5*hash(g+3.));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new Mesh(new SphereGeometry(900, 32, 20), material)
  mesh.renderOrder = -10
  mesh.frustumCulled = false
  return { mesh, update(t: number) { material.uniforms.time!.value = t }, dispose() { mesh.geometry.dispose(); material.dispose() } }
}

/** Two far ranges of hills, hazier with distance. */
export function createRidges(world: World, look: Look) {
  const group = new Group(), rims: Line<BufferGeometry, LineBasicMaterial>[] = []
  const layers = [0, 1].map(layer => {
    const N = 120, W = 1500, g = new BufferGeometry(), pos: number[] = [], idx: number[] = []
    for (let i = 0; i <= N; i++) {
      const x = (i / N - 0.5) * W
      const n = fbm(i * 0.11 + layer * 40, layer * 9), sharp = Math.abs(((i * 0.21 + n * 3 + layer) % 2) - 1)
      const h = world.ridge.height * (0.45 + n * 0.8) * (1 - world.ridge.sharp * 0.45 + sharp * world.ridge.sharp * 0.75) * (layer ? 0.75 : 1.45) + 6
      pos.push(x, -60, 0, x, h, 0)
      if (i < N) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3)
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    g.setIndex(idx)
    const color = new Color(world.ridge.color).multiplyScalar(look.night ? 0.25 : 0.95).lerp(look.fog, layer ? 0.5 : 0.74)
    const mesh = new Mesh(g, new MeshBasicMaterial({ color, fog: false, side: DoubleSide }))
    if (look.neon) {
      mesh.material.color.set('#02040d').lerp(look.low, layer ? 0.12 : 0.3)
      const top = new BufferGeometry()
      top.setAttribute('position', new BufferAttribute(new Float32Array(pos.filter((_, i) => i % 6 > 2)), 3))
      const rim = new Line(top, new LineBasicMaterial({ color: look.sun, transparent: true, opacity: layer ? 0.75 : 0.4, fog: false }))
      rim.frustumCulled = false
      mesh.add(rim)
      rims.push(rim)
    }
    mesh.position.z = layer ? -480 : -640
    mesh.renderOrder = -9 + layer
    mesh.frustumCulled = false
    group.add(mesh)
    return mesh
  })
  return {
    group,
    update(winding: number) { layers.forEach((m, i) => { m.position.x = winding * (i ? 190000 : 130000) }) },
    dispose() { layers.forEach(m => { m.geometry.dispose(); m.material.dispose() }); rims.forEach(r => { r.geometry.dispose(); r.material.dispose() }) },
  }
}

export function createWater(world: World, look: Look, half: number, wake: string, laneWidth: number) {
  const [land] = neonLights(world.id)
  const geometry = new PlaneGeometry(420, 460, 60, 90)
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, 0, -190)
  const dim = look.night ? 0.32 : 1
  const material = new ShaderMaterial({
    uniforms: {
      uBend: bend, time: { value: 0 }, travel: { value: 0 }, boat: { value: 0 }, speed: { value: 0 }, half: { value: half },
      deep: { value: new Color(world.water.deep).multiplyScalar(dim) }, shallow: { value: new Color(world.water.shallow).multiplyScalar(dim) },
      top: { value: look.top }, low: { value: look.low }, sun: { value: look.sun }, dir: { value: look.sunDir }, wake: { value: new Color(wake).multiplyScalar(look.night ? 0.75 : 1) },
      neon: { value: look.neon ? 1 : 0 }, grid: { value: land }, lane: { value: laneWidth },
      fog: { value: look.fog }, near: { value: look.fogNear }, far: { value: look.fogFar },
    },
    vertexShader: /* glsl */ `
      uniform float time, travel; varying vec3 w; varying float depth; ${GLSL_BEND}
      void main(){ vec3 p=position; float a=p.z-travel;
        p.y+=sin(p.x*.35+time*1.1)*.07+sin(a*.28+time*1.4)*.09+sin((p.x+a)*.13+time*.7)*.1;
        w=p; vec4 m=bendView(modelViewMatrix*vec4(p,1.)); depth=-m.z; gl_Position=projectionMatrix*m; }`,
    fragmentShader: /* glsl */ `
      uniform float time, travel, boat, speed, half_, near, far, neon, lane; uniform vec3 grid, deep, shallow, top, low, sun, dir, wake, fog; varying vec3 w; varying float depth; ${GLSL_NOISE}
      float waves(vec2 p){ return noise(p*vec2(.55,.8)+vec2(time*.35,time*.2))*.6+noise(p*vec2(1.5,2.1)-vec2(time*.5,-time*.4))*.3+noise(p*4.3+time*.6)*.14; }
      void main(){
        vec2 p=vec2(w.x,w.z-travel); float e=.35, h=waves(p);
        float soft=1./(1.+depth*.03);
        vec3 n=normalize(vec3((h-waves(p+vec2(e,0.)))*1.5*soft,1.,(h-waves(p+vec2(0.,e)))*1.5*soft));
        vec3 eye=normalize(cameraPosition-w);
        float f=pow(1.-max(dot(n,eye),0.),4.);
        vec3 r=reflect(-eye,n); r.y=abs(r.y);
        vec3 sky=mix(low,top,pow(clamp(r.y,0.,1.),.55));
        float edge=smoothstep(half_-3.,half_+6.,abs(w.x));
        vec3 body=mix(deep,shallow,clamp(edge*.75+h*.45-.05,0.,1.));
        vec3 c=mix(body,sky,clamp(.1+f*.85,0.,.88));
        c+=sun*pow(max(dot(r,dir),0.),140.)*1.6;
        c+=smoothstep(.79,.86,h)*soft*.16;
        float back=w.z+2.4, dx=abs(w.x-boat);
        if(back>0.){
          float arm=abs(dx-back*.2-.55);
          float foam=smoothstep(.5+back*.045,0.,arm)*exp(-back*.075)+smoothstep(.95,0.,dx)*exp(-back*.13)*.8;
          c=mix(c,wake,clamp(foam*(.35+.9*noise(p*3.2+time))*clamp(speed,0.,1.2),0.,.85));
        }
        if(neon>.5){
          // Dark glass with a lit grid that slides past, and two ribbons of light behind the boat.
          c=grid*.012+sky*(.12+f*.5)+sun*pow(max(dot(r,dir),0.),90.)*.35;
          vec2 q=vec2((w.x+lane*.5)/lane,p.y/lane), d2=max(fwidth(q),vec2(1e-4)), g=abs(fract(q-.5)-.5);
          vec2 l=(1.-smoothstep(d2*.7,d2*1.9,g))*(1.-smoothstep(.12,.6,d2)), hz=(1.-smoothstep(vec2(0.),d2*6.+.03,g))*(1.-smoothstep(.05,.4,d2));
          c+=grid*(max(l.x,l.y)*.6+max(hz.x,hz.y)*.12);
          if(back>0.){
            float side=abs(dx-.55-back*.035), ribbon=smoothstep(.16,.05,side)+smoothstep(.9,.0,side)*.3;
            c+=wake*ribbon*exp(-back*.035)*clamp(speed,0.,1.);
          }
        }
        c=mix(c,fog,smoothstep(near,far,depth));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replaceAll('half_', 'halfWidth'),
  })
  material.uniforms.halfWidth = material.uniforms.half!
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  return {
    mesh,
    update(t: number, travel: number, boat: number, speed: number) {
      const u = material.uniforms
      u.time!.value = t; u.travel!.value = travel % 10000; u.boat!.value = boat; u.speed!.value = speed
    },
    dispose() { geometry.dispose(); material.dispose() },
  }
}

const FALL: Partial<Record<Weather, { count: number; color: string; size: number; fall: number; sway: number; streak: number; glow?: boolean }>> = {
  rain: { count: 900, color: '#cfe3ee', size: 26, fall: 26, sway: 0.2, streak: 1 },
  snow: { count: 700, color: '#ffffff', size: 15, fall: 2.6, sway: 1.6, streak: 0 },
  petals: { count: 260, color: '#ffc6d6', size: 20, fall: 1.5, sway: 2.6, streak: 0 },
  leaves: { count: 200, color: '#e08a35', size: 26, fall: 1.9, sway: 2.8, streak: 0 },
  fireflies: { count: 140, color: '#ffe58a', size: 24, fall: 0, sway: 1.2, streak: 0, glow: true },
  bubbles: { count: 420, color: '#d8fbff', size: 13, fall: -2.4, sway: 0.7, streak: 0 },
  dust: { count: 260, color: '#f3d7a2', size: 13, fall: 0.3, sway: 3.5, streak: 0 },
}
export function createWeather(weather: Weather) {
  const f = FALL[weather]
  if (!f) return null
  const pos = new Float32Array(f.count * 3), seed = new Float32Array(f.count)
  for (let i = 0; i < f.count; i++) { pos.set([(Math.random() - 0.5) * 70, Math.random() * 26, -Math.random() * 80 + 12], i * 3); seed[i] = Math.random() }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('seed', new BufferAttribute(seed, 1))
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: f.glow ? AdditiveBlending : NormalBlending,
    uniforms: { time: { value: 0 }, travel: { value: 0 }, color: { value: new Color(f.color) }, size: { value: f.size }, fall: { value: f.fall }, sway: { value: f.sway }, glow: { value: f.glow ? 1 : 0 }, streak: { value: f.streak } },
    vertexShader: /* glsl */ `
      attribute float seed; uniform float time, travel, size, fall, sway, glow; varying float a;
      void main(){ vec3 p=position; float top=mix(26.,7.,glow);
        p.y=mod(p.y-time*fall*(.7+seed*.6),top)+.2; p.x+=sin(time*(.5+seed)+seed*40.)*sway;
        p.z=mod(p.z+80.+travel,92.)-80.;
        vec4 m=modelViewMatrix*vec4(p,1.); a=mix(.75,.35+.65*sin(time*2.+seed*50.),glow)*smoothstep(1.,6.,-m.z);
        gl_PointSize=min(size*1.1,size*(.6+seed*.7)*14./-m.z); gl_Position=projectionMatrix*m; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color; uniform float glow, streak; varying float a;
      void main(){ vec2 c=gl_PointCoord-.5; if(streak>.5) c.x*=9.; float r=length(c); float k=mix(smoothstep(.5,.34,r),pow(max(0.,1.-r*2.),2.),glow);
        gl_FragColor=vec4(color,k*a*mix(1.,.45,streak)); 
        #include <colorspace_fragment>
      }`,
  })
  const points = new Points(g, material)
  points.frustumCulled = false
  return { points, update(t: number, travel: number) { material.uniforms.time!.value = t; material.uniforms.travel!.value = travel % 9200 }, dispose() { g.dispose(); material.dispose() } }
}
