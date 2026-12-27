import { BufferAttribute, BufferGeometry, Color, InstancedMesh, type Material, Matrix4, MeshLambertMaterial, Mesh, Quaternion, Vector3, Group } from 'three'
import type { PropKind, World } from '../../content/worlds'
import { random } from '../../domain/game/random'
import { bendable } from './bend'
import { buildProp } from './kit'
import { neonLights, neonMaterial, withEdges } from './neon'
import { fbm, noise } from './noise'

const CHUNK = 50
const AHEAD = 7
const BEHIND = 1
const ROWS = 11 // rows per chunk
const COLS = 13
const LANDMARK_EVERY = 6

/** River banks and everything standing on them. Built from absolute position, so the same place always looks the same. */
export class Banks {
  readonly group = new Group()
  private mesh: Mesh
  private props: { mesh: InstancedMesh; density: number; kind: string; salt: number }[]
  private landmark: InstancedMesh
  private material: Material
  private landMaterial: Material
  private index = NaN
  private readonly colors: Color[]
  private readonly world: World
  private readonly half: number

  constructor(world: World, half: number, detail: number, neon: boolean) {
    // Reefs rise from the sea floor, far below the player.
    if (world.realm === 'deep') this.group.position.y = -6.6
    const [land, light] = neonLights(world.id)
    this.material = neon ? neonMaterial(light) : bendable(new MeshLambertMaterial({ vertexColors: true, flatShading: true }))
    this.landMaterial = neon ? neonMaterial(land, { grid: true }) : this.material
    const prop = (kind: PropKind, tint?: string) => (neon ? withEdges(buildProp(kind, tint)) : buildProp(kind, tint))
    this.world = world
    this.half = half
    this.colors = world.ground.map(c => new Color(c))
    const rows = (AHEAD + BEHIND) * ROWS + 1
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(rows * COLS * 2 * 3), 3))
    g.setAttribute('color', new BufferAttribute(new Float32Array(rows * COLS * 2 * 3), 3))
    const grid = new Float32Array(rows * COLS * 2 * 2)
    for (let i = 0; i < rows * COLS * 2; i++) grid.set([i % COLS, Math.floor(i / COLS) % rows], i * 2)
    g.setAttribute('grid', new BufferAttribute(grid, 2))
    const idx: number[] = []
    for (let s = 0; s < 2; s++) for (let r = 0; r < rows - 1; r++) for (let c = 0; c < COLS - 1; c++) {
      const a = s * rows * COLS + r * COLS + c, b = a + 1, d = a + COLS, e = d + 1
      if (s) idx.push(a, b, d, b, e, d)
      else idx.push(a, d, b, b, d, e)
    }
    g.setIndex(idx)
    this.mesh = new Mesh(g, this.landMaterial)
    this.mesh.frustumCulled = false
    this.group.add(this.mesh)
    this.props = world.props.map((p, i) => {
      const density = p.density * detail
      const mesh = new InstancedMesh(prop(p.kind, p.tint), this.material, Math.ceil(density + 1) * 2 * (AHEAD + BEHIND))
      mesh.frustumCulled = false
      this.group.add(mesh)
      return { mesh, density, kind: p.kind, salt: i * 7919 }
    })
    this.landmark = new InstancedMesh(prop(world.landmark), this.material, AHEAD + BEHIND)
    this.landmark.frustumCulled = false
    this.group.add(this.landmark)
  }

  private edge(side: number, z: number) { return this.half + 3 + noise(z * 0.018, side * 31 + 5) * 6 }
  /** Height of the bank at u (0 at the water, 1 at the far side). */
  private height(side: number, u: number, z: number): number {
    const { height, rough } = this.world.relief
    const steep = height > 25 ? 0.55 : 1.25
    const shape = Math.pow(u, steep)
    const bumps = fbm(u * 5 + side * 40, z * 0.03)
    return -0.9 + Math.min(1.3, u * 14) + height * shape * (1 - rough + rough * 1.6 * bumps)
  }
  private x(side: number, u: number, z: number) { return (side ? 1 : -1) * (this.edge(side, z) + u * u * this.world.relief.width * 3.2 + u * 6) }

  /** z is how far the boat has come, in scene units. */
  update(z: number) {
    const index = Math.floor(z / CHUNK)
    this.group.position.z = z - index * CHUNK
    if (index === this.index) return
    this.index = index
    this.shape(index)
    this.plant(index)
  }

  private shape(index: number) {
    const g = this.mesh.geometry, pos = g.getAttribute('position') as BufferAttribute, col = g.getAttribute('color') as BufferAttribute
    const rows = (AHEAD + BEHIND) * ROWS + 1, c = new Color()
    const [shore, mid, high] = this.colors as [Color, Color, Color]
    for (let s = 0; s < 2; s++) for (let r = 0; r < rows; r++) {
      const local = r * (CHUNK / ROWS) - BEHIND * CHUNK, z = index * CHUNK + local
      for (let k = 0; k < COLS; k++) {
        const u = k / (COLS - 1), i = s * rows * COLS + r * COLS + k, h = this.height(s, u, z)
        const jitter = (noise(z * 0.4 + 3, k * 1.7 + s * 9) - 0.5) * 2
        pos.setXYZ(i, this.x(s, u, z) + (k > 1 ? jitter * (this.world.relief.height > 25 ? 2.2 : 1) : 0), h, -local)
        const t = u < 0.1 ? 0 : Math.min(1, h / (this.world.relief.height * 0.9))
        if (u < 0.1) c.copy(shore)
        else c.copy(mid).lerp(high, t)
        // Steep walls show layers of stone.
        c.offsetHSL(0, 0, jitter * 0.018 + (this.world.relief.height > 25 && u >= 0.1 ? (noise(h * 0.55, z * 0.012 + s * 50) - 0.5) * 0.2 : 0))
        col.setXYZ(i, c.r, c.g, c.b)
      }
    }
    pos.needsUpdate = col.needsUpdate = true
    g.computeVertexNormals()
  }

  private plant(index: number) {
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), p = new Vector3(), s = new Vector3()
    const put = (mesh: InstancedMesh, n: number, side: number, u: number, z: number, size: number, turn: number, sink = 0.15) => {
      p.set(this.x(side, u, z), Math.max(this.height(side, u, z), -0.2) - sink, -(z - index * CHUNK))
      mesh.setMatrixAt(n, m.compose(p, q.setFromAxisAngle(up, turn), s.setScalar(size)))
    }
    for (const prop of this.props) {
      let n = 0
      const building = ['cottage', 'mudhouse', 'longhouse', 'tower', 'pylon', 'igloo', 'column', 'ruin'].includes(prop.kind)
      for (let c = index - BEHIND; c < index + AHEAD; c++) for (let side = 0; side < 2; side++) {
        const rnd = random(c * 131 + side * 17 + prop.salt + 99991)
        const count = Math.floor(prop.density) + (rnd() < prop.density % 1 ? 1 : 0)
        for (let i = 0; i < count && n < prop.mesh.instanceMatrix.count; i++) {
          const near = prop.kind === 'reeds' ? 0.01 + rnd() * 0.05 : building ? 0.12 + rnd() * 0.14 : 0.1 + Math.pow(rnd(), 1.5) * 0.7
          const turn = building ? (side ? -Math.PI / 2 : Math.PI / 2) + (rnd() - 0.5) * 0.7 : rnd() * 6.28
          put(prop.mesh, n++, side, near, (c + rnd()) * CHUNK, (building ? 1.25 : 1.05) + rnd() * 0.75, turn, building ? 0.5 : 0.15)
        }
      }
      prop.mesh.count = n
      prop.mesh.instanceMatrix.needsUpdate = true
    }
    let n = 0
    for (let c = index - BEHIND; c < index + AHEAD; c++) if (((c % LANDMARK_EVERY) + LANDMARK_EVERY) % LANDMARK_EVERY === 2) {
      const side = noise(c * 3.7, 2) > 0.5 ? 1 : 0
      put(this.landmark, n++, side, 0.13, (c + 0.5) * CHUNK, 1.7, side ? -0.9 : 0.9, 0.6)
    }
    this.landmark.count = n
    this.landmark.instanceMatrix.needsUpdate = true
  }

  dispose() {
    this.mesh.geometry.dispose()
    for (const p of this.props) { p.mesh.geometry.dispose(); p.mesh.dispose() }
    this.landmark.geometry.dispose()
    this.landmark.dispose()
    this.material.dispose()
    this.landMaterial.dispose()
  }
}
