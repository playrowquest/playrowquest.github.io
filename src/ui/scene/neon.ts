import { BufferAttribute, type BufferGeometry, Color, MeshBasicMaterial, Vector3 } from 'three'
import { bend, GLSL_BEND } from './bend'

/** Two light colours for each world: one for the land, one for buildings, the boat's trail and the sun. */
const LIGHTS: Record<string, [string, string]> = {
  emerald: ['#2dffb0', '#7ad7ff'], oasis: ['#ffb14a', '#38e8ff'], fjords: ['#5aa9ff', '#c8f4ff'], 'mountain-lake': ['#ff7ac0', '#8ab8ff'], tropics: ['#20ffd8', '#ffd75e'],
  autumn: ['#ff8a3c', '#ffe07a'], arctic: ['#9be8ff', '#b79bff'], future: ['#33e1ff', '#ff9a3d'], canyon: ['#ff6a4a', '#ffc46b'], golden: ['#ffc34d', '#5fd8ff'],
  coral: ['#ff7a9c', '#5ff0ff'], sunken: ['#3fd0ff', '#8affd6'], clouds: ['#8fd4ff', '#ffd27a'], heights: ['#ff8a5c', '#d49bff'], vale: ['#6affb0', '#ffb86a'],
}
export const neonLights = (worldId: string) => (LIGHTS[worldId] ?? LIGHTS.future!).map(c => new Color(c)) as [Color, Color]

/**
 * Marks the edges worth drawing. Each corner gets a barycentric coordinate; an edge between two nearly flat
 * neighbours is pushed out of reach, so a box shows its outline and not its diagonals.
 */
export function withEdges(g: BufferGeometry): BufferGeometry {
  const pos = g.getAttribute('position'), n = pos.count, edge = new Float32Array(n * 3)
  const key = (i: number) => `${Math.round(pos.getX(i) * 200)},${Math.round(pos.getY(i) * 200)},${Math.round(pos.getZ(i) * 200)}`
  const normals: Vector3[] = [], seen = new Map<string, number[]>()
  const a = new Vector3(), b = new Vector3(), c = new Vector3()
  const pair = (i: number, j: number) => { const p = key(i), q = key(j); return p < q ? `${p}|${q}` : `${q}|${p}` }
  for (let t = 0; t < n; t += 3) {
    a.fromBufferAttribute(pos, t); b.fromBufferAttribute(pos, t + 1); c.fromBufferAttribute(pos, t + 2)
    normals.push(b.sub(a).cross(c.sub(a)).normalize().clone())
    for (const [i, j] of [[1, 2], [0, 2], [0, 1]] as const) { const k = pair(t + i, t + j); seen.set(k, [...(seen.get(k) ?? []), t / 3]) }
  }
  for (let t = 0; t < n; t += 3) {
    const self = normals[t / 3]!
    const hide = ([[1, 2], [0, 2], [0, 1]] as const).map(([i, j]) => (seen.get(pair(t + i, t + j)) ?? []).some(o => o !== t / 3 && Math.abs(normals[o]!.dot(self)) > 0.93))
    for (let v = 0; v < 3; v++) for (let e = 0; e < 3; e++) edge[(t + v) * 3 + e] = hide[e] || v === e ? 1 : 0
  }
  g.setAttribute('edge', new BufferAttribute(edge, 3))
  return g
}

/** Dark faces with glowing lines. `own` lights each line in the part's own colour instead of the world's. */
export function neonMaterial(light: Color, options: { grid?: boolean; own?: boolean; opacity?: number } = {}): MeshBasicMaterial {
  const { grid = false, own = false, opacity = 1 } = options
  const material = new MeshBasicMaterial({ vertexColors: true, transparent: opacity < 1, opacity, depthWrite: opacity === 1 })
  material.onBeforeCompile = shader => {
    shader.uniforms.uBend = bend
    shader.uniforms.uLight = { value: light }
    const type = grid ? 'vec2' : 'vec3', name = grid ? 'grid' : 'edge'
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${GLSL_BEND}\nattribute ${type} ${name}; varying ${type} vEdge;`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvEdge = ${name};\nmvPosition = bendView(mvPosition);\ngl_Position = projectionMatrix * mvPosition;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uLight; varying ${type} vEdge;`)
      .replace('#include <color_fragment>', /* glsl */ `
        ${grid ? 'vec2 e = abs(fract(vEdge - 0.5) - 0.5);' : 'vec3 e = vEdge;'}
        ${type} w = max(fwidth(vEdge), 1e-4);
        ${type} line = 1.0 - smoothstep(w * 0.6, w * 1.8, e);
        ${type} halo = 1.0 - smoothstep(${type}(0.0), w * 7.0 + 0.02, e);
        float core = ${grid ? 'max(line.x, line.y)' : 'max(line.x, max(line.y, line.z))'};
        float glow = ${grid ? 'max(halo.x, halo.y)' : 'max(halo.x, max(halo.y, halo.z))'};
        float far = 1.0 - smoothstep(${grid ? '0.25, 0.9' : '0.35, 1.2'}, ${grid ? 'max(w.x, w.y)' : 'max(w.x, max(w.y, w.z))'});
        vec3 ray = ${own ? 'vColor.rgb * 1.6 + 0.08' : 'uLight'};
        diffuseColor.rgb = vColor.rgb * ${own ? '0.16' : '0.035'} + ray * (core * 0.95 + glow * 0.2) * mix(0.35, 1.0, far);`)
  }
  material.customProgramCacheKey = () => `neon-${grid}-${own}`
  return material
}
