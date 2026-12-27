import * as THREE from 'three'
import { Builder, GEO, hash2, part, seeded, type Rng } from './lowpoly'
import * as props from './props'

export const BIOMES = ['forest', 'lake', 'field', 'meadow', 'desert', 'suburb', 'city', 'ridge', 'bridge', 'snow', 'industrial', 'airport', 'swamp', 'moon', 'wasteland'] as const
export type Biome = (typeof BIOMES)[number]

export const BIOME_LABELS: Record<Biome, string> = {
  forest: 'Forest',
  lake: 'Lake',
  field: 'Farm fields',
  meadow: 'Grass field',
  desert: 'Desert',
  suburb: 'Suburb',
  city: 'City',
  ridge: 'Mountain ridge',
  bridge: 'Bridge',
  snow: 'Snowy forest',
  industrial: 'Industrial area',
  airport: 'Airport',
  swamp: 'Swamp',
  moon: 'The Moon',
  wasteland: 'Wasteland',
}

/** Distance from the road centre to the middle of the airport's runway. */
export const RUNWAY = 40

/** How far below the bridge deck the water is. */
const BRIDGE_DROP = 9

/** Length of one scenery chunk, metres. */
export const CHUNK = 48
const CHUNKS = 11
/** The rider is at x = 0, a metre in from the right edge of the road. */
export const ROAD_X = -2.3
export const ROAD_HALF = 3.3
const SHOULDER = 0.6
const EDGE = ROAD_HALF + SHOULDER

/** Ground grid columns, as distance from the road centre. Finer close to the road. */
const COLS = [EDGE, 7, 10, 13, 16, 20, 25, 31, 38, 47, 58, 72, 100]
const XS = [...COLS.map((d) => ROAD_X - d).reverse(), ...COLS.map((d) => ROAD_X + d)]
const ROWS = 6

/** Cows or horses grazing in a pasture, at a point in the chunk. */
interface Herd {
  x: number
  z: number
  kind: 'cow' | 'horse'
}

interface Plan {
  index: number
  biome: Biome
  prev: Biome
  /** Which side the lake is on: -1 left, 1 right. */
  lakeSide: number
  lakeEnter: boolean
  lakeExit: boolean
}

const GROUND: Record<Biome, { near: string; far: string; bumps: number }> = {
  forest: { near: '#c3e29b', far: '#a9d79a', bumps: 1.8 },
  lake: { near: '#cbe49d', far: '#b9dd9a', bumps: 1.0 },
  field: { near: '#cfe598', far: '#f4e093', bumps: 0.25 },
  meadow: { near: '#c6e894', far: '#a8dc8c', bumps: 1.3 },
  desert: { near: '#f2deb0', far: '#edcd97', bumps: 3.5 },
  suburb: { near: '#c1e49b', far: '#b2dc98', bumps: 0.15 },
  city: { near: '#dcd6e6', far: '#cfc9dc', bumps: 0 },
  ridge: { near: '#cbc6e2', far: '#aaa6cc', bumps: 4 },
  bridge: { near: '#eadfc4', far: '#e2d6bc', bumps: 0 },
  snow: { near: '#f8f7fd', far: '#e6eaf8', bumps: 1.8 },
  industrial: { near: '#d9d4de', far: '#cfcad8', bumps: 0.12 },
  airport: { near: '#c4e39c', far: '#b6dc98', bumps: 0 },
  swamp: { near: '#a9c08a', far: '#8fae80', bumps: 1.0 },
  moon: { near: '#cfcfda', far: '#b7b7c6', bumps: 2.4 },
  wasteland: { near: '#dcc3a2', far: '#caa98a', bumps: 1.3 },
}

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

/** Where the lake shore is, as distance from the road centre, at ground row `g`. */
function shoreAt(plan: Plan, g: number): number {
  const base = 10.5 + 2.5 * Math.sin(g * 0.45) + 1.5 * Math.sin(g * 0.21 + 1)
  const u = (g - plan.index * ROWS) / ROWS
  if (plan.lakeEnter) return 110 + (base - 110) * smooth(u * 1.2)
  if (plan.lakeExit) return base + (110 - base) * smooth(u * 1.2 - 0.2)
  return base
}

/** Ground height for one biome at a grid point. `plan` is given only for the chunk's own biome. */
function biomeHeight(biome: Biome, plan: Plan | null, col: number, g: number): number {
  const x = XS[col]
  const d = Math.abs(x - ROAD_X) - EDGE
  // Under a bridge the ground is the river bed, even below the deck.
  if (biome === 'bridge') return -BRIDGE_DROP - 1
  if (d <= 0.01) return 0
  const cfg = GROUND[biome]
  const noise = hash2(col, g)
  // The ridge drops into a valley on both sides, with mountain walls rising beyond.
  if (biome === 'ridge') return -Math.min(24, Math.pow(d, 1.25) * 0.5) + Math.max(0, d - 40) * 1.3 + noise * Math.min(cfg.bumps, d * 0.15)
  let h = noise * Math.min(cfg.bumps, Math.max(0, (d - 5) * 0.07))
  // Dunes: long rolling waves on top of the noise.
  if (biome === 'desert') h = (noise * 0.4 + Math.sin(col * 0.8 + g * 0.35)) * Math.min(cfg.bumps, Math.max(0, (d - 4) * 0.09))
  // Swamp: most of the ground away from the road sinks below the water, leaving hummocks.
  if (biome === 'swamp') h = noise * cfg.bumps * smooth((d - 2) / 5) - 0.62 * smooth((d - 3) / 7)
  // The Moon: a rim of grey mountains closes off the horizon.
  if (biome === 'moon') h += Math.max(0, d - 62) * 0.55
  if (biome === 'lake' && plan && Math.sign(x - ROAD_X) === plan.lakeSide) {
    const past = d + EDGE - shoreAt(plan, g)
    if (past > 0) h = -Math.min(1.2, past * 0.3)
    else h *= smooth(-past / 5)
  }
  return h
}

/** Ground height in a chunk. The first part of a new biome eases in from the previous one, so chunks always join up. */
function heightAt(plan: Plan, col: number, g: number): number {
  const own = biomeHeight(plan.biome, plan, col, g)
  if (plan.prev === plan.biome) return own
  const u = (g - plan.index * ROWS) / ROWS
  const before = biomeHeight(plan.prev, null, col, g)
  return before + (own - before) * smooth(u / 0.67)
}

/** Something in a chunk that moves on its own. Called every frame with the time and frame length in seconds. */
type Animate = (time: number, dt: number) => void

let flagMaterial: THREE.MeshLambertMaterial | undefined
/** White with a blue Nordic cross, 18 units by 11: bars 3 wide, the upright one 5 in from the hoist. */
function finnishFlagMaterial(): THREE.MeshLambertMaterial {
  if (flagMaterial) return flagMaterial
  const canvas = document.createElement('canvas')
  canvas.width = 180
  canvas.height = 110
  const c = canvas.getContext('2d')!
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, 180, 110)
  c.fillStyle = '#18447e'
  c.fillRect(50, 0, 30, 110)
  c.fillRect(0, 40, 180, 30)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return (flagMaterial = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }))
}

/** A flagpole with the Finnish flag flying from it. `away` is -1 or 1: which way the flag streams. */
export function flagpole(away: number): { group: THREE.Group; animate: Animate } {
  const group = new THREE.Group()
  const HEIGHT = 6
  const [W, H] = [2.7, 1.65]
  group.add(part(GEO.cyl8, '#fdfbff', [0, HEIGHT / 2, 0], [0.12, HEIGHT, 0.12]))
  group.add(part(GEO.cyl8, '#cfc9dc', [0, 0.15, 0], [0.5, 0.3, 0.5]))
  group.add(part(GEO.ico1, '#ffd97a', [0, HEIGHT + 0.08, 0], [0.24, 0.24, 0.24]))
  const cloth = new THREE.PlaneGeometry(W, H, 12, 1).translate(W / 2, 0, 0)
  const flag = new THREE.Mesh(cloth, finnishFlagMaterial())
  flag.position.set(away * 0.07, HEIGHT - H / 2 - 0.15, 0)
  flag.scale.x = away
  flag.userData.own = true
  group.add(flag)
  const at = cloth.attributes.position
  const animate: Animate = (time) => {
    // The cloth is pinned at the pole and ripples more towards the fly end.
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i)
      at.setZ(i, Math.sin(x * 2.4 - time * 5.5) * 0.2 * (x / W) + Math.sin(x * 1.1 - time * 3.1) * 0.12 * (x / W))
    }
    at.needsUpdate = true
    cloth.computeVertexNormals()
  }
  return { group, animate }
}

/** A rowing boat with a rower, facing -z. The rower sits backwards, as rowers do. */
function rowingBoat(r: Rng): { group: THREE.Group; animate: Animate } {
  const group = new THREE.Group()
  const hull = r.pick(['#fdf4e6', '#8f9fe0', '#e7788a', '#7fd6c2'])
  group.add(part(GEO.box, hull, [0, 0.12, 0], [1.2, 0.42, 3.0]))
  group.add(part(GEO.cone4, hull, [0, 0.12, -1.85], [0.85, 1.0, 0.42], [-Math.PI / 2, Math.PI / 4, 0]))
  group.add(part(GEO.box, '#c2907f', [0, 0.3, 0], [1.0, 0.06, 2.8]))
  group.add(part(GEO.box, '#f0b093', [0, 0.38, 0.45], [1.05, 0.06, 0.3]))
  const rower = new THREE.Group()
  rower.position.set(0, 0.42, 0.4)
  rower.add(part(GEO.box, r.pick(['#f0627e', '#ffd97a', '#6f86e8']), [0, 0.38, 0], [0.5, 0.7, 0.3]))
  rower.add(part(GEO.ico1, '#ffd2b8', [0, 0.92, 0], [0.32, 0.34, 0.32]))
  rower.add(part(GEO.cyl8, '#4a4468', [0, 1.08, 0], [0.36, 0.1, 0.36]))
  rower.add(part(GEO.box, '#4a4468', [0, 0.02, -0.3], [0.4, 0.16, 0.6]))
  group.add(rower)
  const oars = [-1, 1].map((s) => {
    const pivot = new THREE.Group()
    pivot.position.set(s * 0.62, 0.42, 0.0)
    pivot.add(part(GEO.box, '#c2907f', [s * 0.75, 0, 0], [2.3, 0.06, 0.06]))
    pivot.add(part(GEO.box, '#f0b093', [s * 1.9, 0, 0], [0.55, 0.04, 0.22]))
    group.add(pivot)
    return { pivot, s }
  })
  const offset = r.range(0, 6)
  const animate: Animate = (time, dt) => {
    const stroke = time * 2.1 + offset
    for (const { pivot, s } of oars) {
      // Sweep back through the water, lift, and return.
      pivot.rotation.y = s * Math.sin(stroke) * 0.55
      pivot.rotation.z = -s * (0.2 + Math.cos(stroke) * 0.13)
    }
    rower.rotation.x = Math.sin(stroke) * 0.28
    // The boat surges a little with every pull.
    group.position.z -= (0.35 + Math.max(0, Math.cos(stroke)) * 0.5) * dt
    group.rotation.z = Math.sin(stroke * 0.5) * 0.03
  }
  return { group, animate }
}

/** Frees a chunk's own geometry: the merged mesh, and anything built just for it (not the shared building blocks). */
function disposeChunk(mesh: THREE.Mesh) {
  mesh.geometry.dispose()
  mesh.traverse((o) => {
    if (o.userData.own) (o as THREE.Mesh).geometry.dispose()
  })
}

/** One 48 m stretch of road with its ground and scenery, merged into a single mesh. */
function buildChunk(plan: Plan): { mesh: THREE.Mesh; animate?: Animate; herd?: Herd } {
  const r = seeded(plan.index + 1)
  const b = new Builder()
  const g0 = plan.index * ROWS
  /** Where a herd is grazing in this chunk, if any: it can be heard as the rider goes by. */
  let herd: Herd | undefined

  // --- ground ---
  const heights: number[][] = []
  for (let j = 0; j <= ROWS; j++) heights.push(XS.map((_, i) => heightAt(plan, i, g0 + j)))
  const pos: number[] = []
  const col: number[] = []
  const c = new THREE.Color()
  const c2 = new THREE.Color()
  const dz = CHUNK / ROWS
  const groundColor = (biome: Biome, d: number, h: number, i: number) => {
    const cfg = GROUND[biome]
    c2.set(cfg.near).lerp(new THREE.Color(cfg.far), smooth((d - 4) / 10))
    if (biome === 'field' && d > 6 && i % 2 === 0) c2.multiplyScalar(0.96)
    if (h < -0.12 && biome === 'lake') c2.set('#f6e6bd')
    if (biome === 'swamp' && h < -0.25) c2.set('#8a9a78')
    if (biome === 'ridge') {
      // Green valley floor, bare rock above it, snow on the heights.
      if (h < -14) c2.set('#a9d3a2')
      else if (h > 16) c2.set('#f7f3fb')
    }
    return c2
  }
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < XS.length - 1; i++) {
      const x0 = XS[i], x1 = XS[i + 1]
      const z0 = -j * dz, z1 = -(j + 1) * dz
      const h00 = heights[j][i], h10 = heights[j][i + 1], h01 = heights[j + 1][i], h11 = heights[j + 1][i + 1]
      const flip = (i + j + plan.index) % 2 === 0
      const tris = flip
        ? [x0, h00, z0, x1, h10, z0, x1, h11, z1, x0, h00, z0, x1, h11, z1, x0, h01, z1]
        : [x0, h00, z0, x1, h10, z0, x0, h01, z1, x1, h10, z0, x1, h11, z1, x0, h01, z1]
      pos.push(...tris)
      const d = Math.abs((x0 + x1) / 2 - ROAD_X) - EDGE
      const h = Math.min(h00, h10, h01, h11)
      // Blend from the previous biome over the first part of the chunk.
      c.copy(groundColor(plan.biome, d, h, i))
      if (plan.prev !== plan.biome) {
        const mix = smooth(1 - (j + 0.5) / ROWS / 0.7)
        c.lerp(groundColor(plan.prev, d, h, i).clone(), mix)
      }
      for (let t = 0; t < 2; t++) {
        const f = 1 + (r.next() - 0.5) * 0.07
        for (let k = 0; k < 3; k++) col.push(c.r * f, c.g * f, c.b * f)
      }
    }
  }
  const ground = new THREE.BufferGeometry()
  ground.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  ground.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  ground.computeVertexNormals()
  b.addRaw(ground)

  // --- road ---
  const mid = -CHUNK / 2
  b.add(GEO.box, '#e6d6d2', [ROAD_X, 0.0, mid], [EDGE * 2, 0.06, CHUNK], [0, 0, 0], 0.02)
  for (let k = 0; k < 4; k++) {
    b.add(GEO.box, k % 2 ? '#b5a6d1' : '#b1a2ce', [ROAD_X, 0.01, -CHUNK / 8 - (k * CHUNK) / 4], [ROAD_HALF * 2, 0.07, CHUNK / 4], [0, 0, 0], 0.012)
  }
  for (const s of [-1, 1]) b.add(GEO.box, '#fff8ec', [ROAD_X + s * (ROAD_HALF - 0.22), 0.02, mid], [0.13, 0.07, CHUNK], [0, 0, 0], 0)
  for (let z = 1.5; z < CHUNK; z += 12) b.add(GEO.box, '#fff8ec', [ROAD_X, 0.02, -z - 1.5], [0.13, 0.07, 3], [0, 0, 0], 0)

  // --- scenery ---
  const lake = plan.biome === 'lake'
  const shoreLocal = (z: number) => shoreAt(plan, g0 + -z / dz)
  /** Places a prop `d` metres from the road centre on `side`, at local z, sitting on the ground. */
  // Finnish flags in the yards of houses and cottages: where each pole stands and which way its flag streams.
  const flags: { x: number; y: number; z: number; away: number }[] = []
  const yardFlag = (side: number, d: number, z: number) => {
    const x = ROAD_X + side * d
    const y = groundAt(x, Math.max(-CHUNK + 0.5, Math.min(-0.5, z)))
    if (y > -1) flags.push({ x, y, z, away: side })
  }
  const place = (side: number, d: number, z: number, build: () => void, scale = 1, yaw = r.range(0, Math.PI * 2), sink = 0.1) => {
    const x = ROAD_X + side * d
    const y = groundAt(x, z)
    // Where the ground is still dropping away from a bridge or ridge, leave it bare.
    if (y < -1.5 && plan.biome !== 'ridge') return
    b.push(x, y - sink, z, yaw, scale)
    build()
    b.pop()
  }
  function groundAt(x: number, z: number): number {
    let i = 0
    while (i < XS.length - 2 && XS[i + 1] < x) i++
    const j = Math.min(ROWS - 1, Math.floor(-z / dz))
    const fx = (x - XS[i]) / (XS[i + 1] - XS[i])
    const fz = -z / dz - j
    return (
      (heights[j][i] * (1 - fx) + heights[j][i + 1] * fx) * (1 - fz) +
      (heights[j + 1][i] * (1 - fx) + heights[j + 1][i + 1] * fx) * fz
    )
  }
  const dry = (side: number, d: number, z: number) => !(lake && side === plan.lakeSide && d > shoreLocal(z) - 1.5)
  const anyZ = () => -r.range(0.5, CHUNK - 0.5)
  const side = () => (r.chance(0.5) ? 1 : -1)

  const woods = (count: number, sides: number[], minD: number, maxD: number) => {
    for (let n = 0; n < count; n++) {
      const s = r.pick(sides)
      const d = EDGE + minD + Math.pow(r.next(), 1.5) * (maxD - minD)
      const z = anyZ()
      if (!dry(s, d, z)) continue
      const roll = r.next()
      const scale = r.range(0.9, 1.5)
      if (roll < 0.58) place(s, d, z, () => props.pine(b, r), scale)
      else if (roll < 0.82) place(s, d, z, () => props.birch(b, r), scale)
      else if (roll < 0.88) place(s, d, z, () => props.roundTree(b, r), scale)
      else if (roll < 0.95) place(s, d, z, () => props.rock(b, r, 1.6))
      else place(s, d, z, () => props.bush(b, r))
    }
  }
  const verge = (count: number) => {
    for (let n = 0; n < count; n++) {
      const s = side()
      const d = EDGE + r.range(0.3, 4)
      const z = anyZ()
      if (!dry(s, d, z)) continue
      if (r.chance(0.2)) place(s, d + 1, z, () => props.rock(b, r, 0.5))
      else if (plan.biome === 'snow') place(s, d + 0.6, z, () => props.snowDrift(b, r), 1, 0, 0.15)
      else place(s, d, z, () => props.tuft(b, r, plan.biome === 'desert' || plan.biome === 'wasteland' ? '#d9c690' : plan.biome === 'swamp' ? '#9fbf7a' : undefined), 1, 0, 0)
    }
  }

  let rower: ReturnType<typeof rowingBoat> | undefined

  if (plan.biome !== 'bridge' && plan.biome !== 'city' && plan.biome !== 'moon' && plan.biome !== 'airport' && plan.biome !== 'industrial') {
    verge(plan.biome === 'meadow' || plan.biome === 'snow' ? 30 : 16)
    place(1, EDGE + 0.5, -CHUNK / 2, () => props.roadPost(b), 1, 0, 0)
  }
  if (plan.biome === 'bridge' || plan.prev === 'bridge') {
    // The river, far below the deck. The banks rise out of it at either end of the bridge.
    const water = new THREE.PlaneGeometry(700, CHUNK, 28, 4).toNonIndexed()
    water.deleteAttribute('uv')
    water.rotateX(-Math.PI / 2)
    water.translate(ROAD_X, -BRIDGE_DROP, -CHUNK / 2)
    b.paint(water, '#93bbf2', 0.035)
    b.addRaw(water)
  }

  if (plan.biome === 'forest') {
    woods(95, [-1, 1], 3.5, 90)
    for (let n = 0; n < 5; n++) place(side(), EDGE + r.range(3, 9), anyZ(), () => props.bush(b, r))
    if (r.chance(0.15)) place(1, EDGE + 1.2, anyZ(), () => props.warningSign(b), 1, 0, 0)
    if (r.chance(0.3)) {
      // A pile of boulders, like the rocky corner of the reference scene.
      const s = side(), d = EDGE + r.range(8, 20), z = -r.range(8, CHUNK - 8)
      for (let n = 0; n < 5; n++) place(s, d + r.range(-3, 3), z + r.range(-3, 3), () => props.rock(b, r, r.range(1.5, 3.5)))
    }
  } else if (plan.biome === 'lake') {
    const s = plan.lakeSide
    woods(45, [-s], 3.5, 90)
    woods(3, [s], 1.5, 4)
    for (let n = 0; n < 12; n++) {
      const z = anyZ()
      const shore = shoreLocal(z)
      if (shore > 60) continue
      if (r.chance(0.65)) place(s, shore + r.range(0.5, 3), z, () => props.reeds(b, r), 1, 0, 0)
      else place(s, shore + r.range(-2, 2), z, () => props.rock(b, r, 1.3))
    }
    // Water surface, a little below the banks. Where the lake tapers in or out the rising ground hides it.
    const water = new THREE.PlaneGeometry(100, CHUNK, 7, 4).toNonIndexed()
    water.deleteAttribute('uv')
    water.rotateX(-Math.PI / 2)
    water.translate(ROAD_X + s * 60, -0.3, -CHUNK / 2)
    b.paint(water, '#a3c8f7', 0.035)
    b.addRaw(water)
    if (!plan.lakeEnter && !plan.lakeExit) {
      if (r.chance(0.3)) {
        const z = -r.range(10, CHUNK - 10)
        const shore = shoreLocal(z)
        b.push(ROAD_X + s * (shore - 1), -0.12, z, s > 0 ? 0 : Math.PI)
        props.pier(b, r, r.range(7, 11))
        b.pop()
      }
      if (r.chance(0.4)) {
        rower = rowingBoat(r)
        const z = -r.range(4, 20)
        rower.group.position.set(ROAD_X + s * (shoreLocal(z) + r.range(6, 18)), -0.34, z)
        if (r.chance(0.3)) rower.group.rotation.y = s * r.range(0.2, 0.5)
      }
      const islands = r.chance(0.5) ? 1 : r.chance(0.3) ? 2 : 0
      for (let n = 0; n < islands; n++) {
        b.push(ROAD_X + s * r.range(40, 90), -0.3, anyZ())
        props.island(b, r)
        b.pop()
      }
    }
    if (r.chance(0.2)) {
      const d = EDGE + r.range(10, 18), z = anyZ()
      place(-s, d, z, () => props.cottage(b, r), 1, -s * Math.PI / 2 + Math.PI / 2, 0.2)
      yardFlag(-s, d - 4.5, z + 5)
    }
  } else if (plan.biome === 'field') {
    for (const s of [-1, 1]) {
      b.push(ROAD_X + s * (EDGE + 2.6), 0, 0)
      props.fence(b, CHUNK)
      b.pop()
    }
    b.push(ROAD_X - EDGE - 5, 0, 0)
    props.powerPole(b)
    b.pop()
    for (const x of [-0.9, 0, 0.9]) b.add(GEO.box, '#6b6484', [ROAD_X - EDGE - 5 + x, 6.9, mid], [0.035, 0.035, CHUNK], [0, 0, 0], 0)
    // Livestock: a small herd of cows or a few horses in some of the pastures.
    if (r.chance(0.4)) {
      const s = side(), d = EDGE + r.range(9, 30), z = -r.range(8, CHUNK - 8)
      const cows = r.chance(0.6)
      herd = { x: ROAD_X + s * (d + 4), z, kind: cows ? 'cow' : 'horse' }
      const count = cows ? Math.floor(r.range(3, 7)) : Math.floor(r.range(2, 4))
      for (let n = 0; n < count; n++) {
        place(s, d + r.range(-4, 12), z + r.range(-7, 7), () => (cows ? props.cow(b, r) : props.horse(b, r)), r.range(0.9, 1.08), r.range(0, Math.PI * 2), 0)
      }
    }
    const bales = Math.floor(r.range(3, 10))
    for (let n = 0; n < bales; n++) place(side(), EDGE + r.range(7, 60), anyZ(), () => props.hayBale(b, r), 1, r.range(0, 3), 0.05)
    for (const s of [-1, 1]) {
      for (let n = 0; n < 14; n++) place(s, r.range(72, 98), anyZ(), () => (r.chance(0.7) ? props.pine(b, r) : props.birch(b, r)), r.range(1.2, 1.8))
    }
    if (r.chance(0.3)) {
      const s = side(), d = EDGE + r.range(22, 40), z = -r.range(12, CHUNK - 12)
      place(s, d, z, () => props.barn(b, r), 1, r.range(-0.3, 0.3), 0.1)
      const cz = z + r.range(-8, 8)
      place(s, d - 14, cz, () => props.cottage(b, r), 1, r.range(-0.3, 0.3) + Math.PI / 2, 0.1)
      yardFlag(s, d - 19, cz - 4)
      place(s, d - 9, z + 9, () => props.roundTree(b, r), 1.3)
    } else if (r.chance(0.5)) {
      place(side(), EDGE + r.range(10, 40), anyZ(), () => props.roundTree(b, r), r.range(1.2, 1.7))
    }
  } else if (plan.biome === 'snow') {
    for (let n = 0; n < 85; n++) {
      const d = EDGE + 3.5 + Math.pow(r.next(), 1.5) * 86
      const roll = r.next()
      const scale = r.range(0.9, 1.5)
      if (roll < 0.7) place(side(), d, anyZ(), () => props.snowPine(b, r), scale)
      else if (roll < 0.88) place(side(), d, anyZ(), () => props.bareTree(b, r), scale)
      else place(side(), d, anyZ(), () => props.rock(b, r, 1.6))
    }
    for (let n = 0; n < 14; n++) place(side(), EDGE + r.range(3, 40), anyZ(), () => props.snowDrift(b, r), r.range(1, 2.2), 0, 0.2)
    if (r.chance(0.4)) place(side(), EDGE + r.range(2, 6), -r.range(6, CHUNK - 6), () => props.snowman(b, r), r.range(0.9, 1.2), Math.PI / 2 + r.range(-0.5, 0.5), 0)
    // Ploughed snow lying over the edge lines, and slush between the wheel tracks.
    for (const s of [-1, 1]) {
      for (let z = 0; z < CHUNK; z += 4) {
        b.add(GEO.box, '#f6f5fc', [ROAD_X + s * (ROAD_HALF + 0.25 - r.range(0, 0.5)), 0.05, -z - 2], [1.3, 0.14, 4.05], [0, 0, 0], 0.015)
      }
    }
    for (let n = 0; n < 12; n++) b.add(GEO.box, '#dcdcf0', [ROAD_X + r.pick([-1.65, 0, 1.65]) + r.range(-0.2, 0.2), 0.03, anyZ()], [r.range(0.3, 0.6), 0.07, r.range(2, 6)], [0, 0, 0], 0.02)
  } else if (plan.biome === 'industrial') {
    for (const s of [-1, 1]) {
      const yaw = s > 0 ? 0 : Math.PI
      b.add(GEO.box, '#e4dfea', [ROAD_X + s * (EDGE + 1), 0.04, mid], [2, 0.1, CHUNK], [0, 0, 0], 0.015)
      b.push(ROAD_X + s * (EDGE + 2.3), 0, 0)
      props.meshFence(b, CHUNK)
      b.pop()
      const kind = r.next()
      if (kind < 0.5) {
        const w = r.range(18, 26), len = r.range(26, 38), h = r.range(8, 13)
        place(s, EDGE + 6 + w / 2, -CHUNK / 2 + r.range(-3, 3), () => props.factory(b, r, w, len, h), 1, yaw, 0)
        for (let n = 0; n < 2; n++) place(s, EDGE + 9 + w + r.range(0, 8), anyZ(), () => props.chimney(b, r, r.range(22, 38)), 1, 0, 0)
      } else if (kind < 0.75) {
        for (let n = 0; n < 4; n++) place(s, EDGE + r.range(9, 30), -6 - n * 11, () => props.tank(b, r), 1, yaw, 0)
      } else {
        for (let n = 0; n < 5; n++) place(s, EDGE + r.range(7, 26), -5 - n * 9, () => props.containers(b, r), 1, r.pick([0, Math.PI / 2]), 0)
      }
      for (let n = 0; n < 3; n++) place(s, r.range(58, 95), anyZ(), () => (r.chance(0.3) ? props.coolingTower(b) : props.chimney(b, r, r.range(30, 52))), 1, 0, 0)
      for (const lz of [-12, -36]) place(s, EDGE + 0.6, lz, () => props.streetLamp(b), 1, yaw, 0)
    }
    if (r.chance(0.3)) {
      b.push(ROAD_X, 0, -r.range(10, 38))
      props.pipeBridge(b, (EDGE + 1.4) * 2)
      b.pop()
    }
  } else if (plan.biome === 'airport') {
    // The road runs between the runway on one side and the apron and terminal on the other.
    const S = plan.lakeSide
    const T = -S
    const yawT = T > 0 ? 0 : Math.PI
    for (const s of [-1, 1]) {
      b.push(ROAD_X + s * (EDGE + 2.5), 0, 0)
      props.meshFence(b, CHUNK)
      b.pop()
    }
    const rx = ROAD_X + S * RUNWAY
    b.add(GEO.box, '#9a95b3', [rx, 0.03, mid], [44, 0.08, CHUNK], [0, 0, 0], 0.012)
    for (let z = 0; z < CHUNK; z += 12) {
      b.add(GEO.box, '#fff8ec', [rx, 0.05, -z - 3], [0.9, 0.08, 6], [0, 0, 0], 0)
      for (const e of [-1, 1]) b.add(GEO.box, '#ffe9a8', [rx + e * 22.8, 0.22, -z - 1], [0.3, 0.44, 0.3], [0, 0, 0], 0)
    }
    for (const e of [-1, 1]) b.add(GEO.box, '#fff8ec', [rx + e * 20.6, 0.05, mid], [0.45, 0.08, CHUNK], [0, 0, 0], 0)
    // Blue taxi lights and distance boards between the fence and the runway.
    for (let z = 0; z < CHUNK; z += 8) b.add(GEO.box, '#8fb4ff', [ROAD_X + S * (EDGE + 6), 0.18, -z - 2], [0.22, 0.36, 0.22], [0, 0, 0], 0)
    if (r.chance(0.5)) b.add(GEO.box, '#3b3560', [ROAD_X + S * (EDGE + 9), 0.7, anyZ()], [0.3, 1.1, 1.8], [0, 0, 0], 0)
    if (r.chance(0.3)) place(S, EDGE + 7, anyZ(), () => props.windsock(b), 1, 0, 0)
    for (let n = 0; n < 12; n++) place(S, r.range(72, 99), anyZ(), () => props.pine(b, r), r.range(1.2, 1.8))

    b.add(GEO.box, '#e4dfec', [ROAD_X + T * (EDGE + 41), 0.03, mid], [72, 0.07, CHUNK], [0, 0, 0], 0.012)
    b.add(GEO.box, '#ffd97a', [ROAD_X + T * (EDGE + 14), 0.05, mid], [0.3, 0.08, CHUNK], [0, 0, 0], 0)
    // Nose pointing away from the road, towards the terminal.
    const noseIn = -T * (Math.PI / 2)
    const kind = r.next()
    if (kind < 0.5) {
      place(T, EDGE + 66, -CHUNK / 2, () => props.terminal(b, r, CHUNK), 1, yawT, 0)
      for (const z of [-12, -36]) {
        place(T, EDGE + 57, z + 5.5, () => props.jetBridge(b, 9), 1, yawT, 0)
        if (r.chance(0.8)) place(T, EDGE + 31, z, () => props.airliner(b, r), 1, noseIn, 0)
      }
    } else if (kind < 0.75) {
      for (const z of [-12, -38]) place(T, EDGE + 58, z, () => props.hangar(b, r), 1, yawT, 0)
      place(T, EDGE + 28, -r.range(14, 34), () => props.airliner(b, r), 0.8, noseIn + r.range(-0.6, 0.6), 0)
    } else {
      for (const z of [-10, -36]) if (r.chance(0.75)) place(T, EDGE + r.range(30, 46), z, () => props.airliner(b, r), 1, noseIn + r.range(-0.3, 0.3), 0)
      place(T, EDGE + r.range(60, 70), -r.range(8, 40), () => props.controlTower(b), 1, 0, 0)
    }
    for (let n = 0; n < 2; n++) place(T, EDGE + r.range(8, 20), anyZ(), () => props.baggageCarts(b, r), 1, r.chance(0.5) ? 0 : Math.PI, 0)
  } else if (plan.biome === 'swamp') {
    const water = new THREE.PlaneGeometry(220, CHUNK, 14, 4).toNonIndexed()
    water.deleteAttribute('uv')
    water.rotateX(-Math.PI / 2)
    water.translate(ROAD_X, -0.3, -CHUNK / 2)
    b.paint(water, '#8cae9c', 0.03)
    b.addRaw(water)
    for (let n = 0; n < 46; n++) {
      const d = EDGE + 2 + Math.pow(r.next(), 1.4) * 85
      const roll = r.next()
      if (roll < 0.34) place(side(), d, anyZ(), () => props.deadTree(b, r), r.range(0.9, 1.5), undefined, 0.3)
      else if (roll < 0.62) place(side(), d + 2, anyZ(), () => props.swampTree(b, r), r.range(0.9, 1.5), undefined, 0.3)
      else if (roll < 0.74) place(side(), d, anyZ(), () => props.stump(b, r), 1, undefined, 0.2)
      else if (roll < 0.86) place(side(), d, anyZ(), () => props.bush(b, r))
      else place(side(), d, anyZ(), () => props.rock(b, r, 1.2))
    }
    for (let n = 0; n < 34; n++) place(side(), EDGE + r.range(1.5, 45), anyZ(), () => props.reeds(b, r), r.range(1, 1.5), 0, 0)
    for (let n = 0; n < 30; n++) {
      b.push(ROAD_X + side() * (EDGE + r.range(5, 70)), -0.27, anyZ())
      props.lilyPads(b, r)
      b.pop()
    }
    if (r.chance(0.3)) {
      const s = side()
      b.push(ROAD_X + s * (EDGE + r.range(12, 24)), -0.3, -r.range(8, CHUNK - 8), s > 0 ? 0 : Math.PI)
      props.shack(b, r)
      b.pop()
    }
  } else if (plan.biome === 'moon') {
    for (let n = 0; n < 9; n++) {
      const size = r.range(2, 9)
      place(side(), EDGE + size + 2 + r.range(0, 55), anyZ(), () => props.crater(b, r, size), 1, 0, 0.05)
    }
    for (let n = 0; n < 55; n++) place(side(), EDGE + 0.5 + Math.pow(r.next(), 1.5) * 90, anyZ(), () => props.moonRock(b, r, r.range(0.3, 2.8)))
    if (r.chance(0.2)) place(side(), EDGE + r.range(9, 20), -r.range(8, 40), () => props.lander(b), 1, r.range(0, 3), 0)
    if (r.chance(0.18)) place(side(), EDGE + r.range(4, 12), -r.range(8, 40), () => props.rover(b), 1, r.range(0, 3), 0)
    if (r.chance(0.25)) {
      const s = side()
      place(s, EDGE + r.range(2.5, 5), -r.range(8, 40), () => props.astronaut(b), 1, s > 0 ? 0 : Math.PI, 0)
    }
    if (r.chance(0.14)) place(side(), EDGE + r.range(28, 45), -CHUNK / 2, () => props.moonBase(b, r), 1, r.range(0, 3), 0)
  } else if (plan.biome === 'wasteland') {
    // The road has not been looked after: cracks, and sand blowing in from the sides.
    for (let n = 0; n < 12; n++) b.add(GEO.box, '#7d7396', [ROAD_X + r.range(-3, 3), 0.03, anyZ()], [r.range(0.06, 0.14), 0.075, r.range(1.5, 5)], [0, r.range(-0.7, 0.7), 0], 0)
    for (let n = 0; n < 7; n++) b.add(GEO.dodeca, '#e3caa6', [ROAD_X + side() * ROAD_HALF * r.range(0.65, 1.15), 0, anyZ()], [r.range(1.5, 3.5), 0.22, r.range(2, 6)], [0, r.range(0, 3), 0], 0.03)
    for (const s of [-1, 1]) {
      const yaw = s > 0 ? 0 : Math.PI
      for (let k = 0; k < 2; k++) {
        if (!r.chance(0.75)) continue
        const w = r.range(8, 14), len = r.range(8, 16)
        place(s, EDGE + 5 + w / 2 + r.range(0, 14), -12 - k * 24 + r.range(-4, 4), () => props.ruin(b, r, w, len, r.range(5, 18)), 1, yaw, 0.1)
      }
      for (let n = 0; n < 2; n++) place(s, r.range(55, 95), anyZ(), () => props.brokenTower(b, r), 1, 0, 0.5)
    }
    for (let n = 0; n < 2; n++) place(1, EDGE + 1.5, -6 - n * 24, () => props.leaningPole(b, r), 1, 0, 0.1)
    if (r.chance(0.7)) place(side(), EDGE + r.range(0.6, 3), anyZ(), () => props.wreck(b, r), 1, r.range(-0.6, 0.6), 0.05)
    if (r.chance(0.25)) {
      // An abandoned car left in the oncoming lane.
      b.push(ROAD_X - ROAD_HALF / 2, 0, -r.range(8, 40), r.range(2.6, 3.6))
      props.wreck(b, r)
      b.pop()
    }
    for (let n = 0; n < 14; n++) place(side(), EDGE + r.range(1, 50), anyZ(), () => props.rubble(b, r))
    for (let n = 0; n < 12; n++) place(side(), EDGE + r.range(3, 80), anyZ(), () => props.deadTree(b, r, '#8a7468'), r.range(0.8, 1.4))
    for (let n = 0; n < 4; n++) place(side(), EDGE + r.range(1.5, 12), anyZ(), () => props.barrel(b, r), 1, undefined, 0)
    if (r.chance(0.3)) {
      const s = side()
      place(s, EDGE + r.range(5, 9), -r.range(8, 40), () => props.billboard(b, r), 1, s > 0 ? 0.3 : Math.PI - 0.3, 0.1)
    }
  } else if (plan.biome === 'meadow') {
    for (let n = 0; n < 130; n++) place(side(), EDGE + 0.5 + Math.pow(r.next(), 1.6) * 60, anyZ(), () => props.flowers(b, r), r.range(0.9, 1.6), 0, 0)
    for (let n = 0; n < 45; n++) place(side(), EDGE + r.range(1, 70), anyZ(), () => props.tuft(b, r, '#b5dc84'), r.range(1, 1.8), 0, 0)
    for (let n = 0; n < 5; n++) place(side(), EDGE + r.range(6, 80), anyZ(), () => (r.chance(0.6) ? props.roundTree(b, r) : props.birch(b, r)), r.range(1.1, 1.8))
    for (let n = 0; n < 6; n++) place(side(), EDGE + r.range(4, 60), anyZ(), () => (r.chance(0.5) ? props.bush(b, r) : props.rock(b, r, 1.2)))
    for (const s of [-1, 1]) for (let n = 0; n < 10; n++) place(s, r.range(78, 98), anyZ(), () => props.birch(b, r), r.range(1.3, 1.9))
    if (r.chance(0.18)) place(side(), EDGE + r.range(22, 45), -r.range(10, CHUNK - 10), () => props.windmill(b, r), 1, r.range(-0.6, 0.6), 0.1)
  } else if (plan.biome === 'desert') {
    for (let n = 0; n < 16; n++) place(side(), EDGE + 2.5 + Math.pow(r.next(), 1.4) * 75, anyZ(), () => props.cactus(b, r), r.range(0.8, 1.4))
    for (let n = 0; n < 14; n++) place(side(), EDGE + r.range(1.5, 60), anyZ(), () => props.deadBush(b, r), r.range(1, 1.8), 0, 0)
    for (let n = 0; n < 9; n++) {
      const s = side(), d = EDGE + r.range(4, 70), z = anyZ()
      place(s, d, z, () => b.add(GEO.dodeca, r.pick(['#eeb08f', '#e99c86', '#f3c3a0']), [0, 0.3, 0], [r.range(1, 3.2), r.range(0.7, 1.8), r.range(1, 2.6)], [r.range(0, 3), r.range(0, 3), 0], 0.07))
    }
    const mesas = r.chance(0.5) ? 2 : 1
    for (let n = 0; n < mesas; n++) place(side(), r.range(48, 92), anyZ(), () => props.mesa(b, r), 1, 0, 1.5)
  } else if (plan.biome === 'suburb') {
    for (const s of [-1, 1]) {
      const yaw = s > 0 ? 0 : Math.PI
      // Pavement, then a row of houses with hedges, driveways and mailboxes.
      b.add(GEO.box, '#e9e4f0', [ROAD_X + s * (EDGE + 1.1), 0.05, mid], [2.2, 0.12, CHUNK], [0, 0, 0], 0.015)
      for (let k = 0; k < 3; k++) {
        const z = -8 - k * 16 + r.range(-1, 1)
        const d = EDGE + r.range(12.5, 15)
        place(s, d, z, () => props.house(b, r), 1, yaw, 0)
        // About one front garden in seven flies the flag, on the lawn away from the driveway.
        if (r.chance(0.15)) yardFlag(s, EDGE + 8.2, z - s * 4.6)
        b.add(GEO.box, '#dcd6e6', [ROAD_X + s * (EDGE + 5.6), 0.03, z + s * 7], [6.8, 0.08, 3.2], [0, 0, 0], 0.015)
        place(s, EDGE + 2.6, z + s * 4.6, () => props.mailbox(b, r), 1, yaw, 0)
        b.push(ROAD_X + s * (EDGE + 3.4), 0, z + 4.2)
        props.hedge(b, r, 8)
        b.pop()
        if (r.chance(0.7)) place(s, EDGE + r.range(5.5, 8), z - 2 + r.range(-2, 2), () => (r.chance(0.5) ? props.roundTree(b, r) : props.birch(b, r)), r.range(0.8, 1.1))
        if (r.chance(0.5)) place(s, EDGE + r.range(5, 8), z + 2, () => props.bush(b, r))
        // A second street of houses behind.
        place(s, EDGE + r.range(34, 40), z + r.range(-2, 2), () => props.house(b, r), 1, yaw + Math.PI, 0)
      }
      for (const z of [-12, -36]) place(s, EDGE + 0.5, z, () => props.streetLamp(b), 1, yaw, 0)
      for (let n = 0; n < 16; n++) place(s, r.range(24, 95), anyZ(), () => (r.chance(0.5) ? props.roundTree(b, r) : r.chance(0.5) ? props.birch(b, r) : props.pine(b, r)), r.range(1, 1.5))
    }
  } else if (plan.biome === 'city') {
    const PAVEMENT = 4.6
    for (const s of [-1, 1]) {
      const yaw = s > 0 ? 0 : Math.PI
      b.add(GEO.box, '#ece7f2', [ROAD_X + s * (EDGE + PAVEMENT / 2), 0.07, mid], [PAVEMENT, 0.16, CHUNK], [0, 0, 0], 0.015)
      b.add(GEO.box, '#cfc9dc', [ROAD_X + s * (EDGE + 0.12), 0.08, mid], [0.24, 0.18, CHUNK], [0, 0, 0], 0)
      // A wall of buildings along the street, taller blocks behind.
      let z = 0
      while (z < CHUNK - 3) {
        const len = Math.min(CHUNK - z, r.range(8, 15))
        const depth = r.range(10, 15)
        const h = r.range(9, 30)
        place(s, EDGE + PAVEMENT + depth / 2, -z - len / 2, () => props.building(b, r, depth, len - 0.4, h, s > 0 ? 1 : -1), 1, yaw, 0)
        z += len
      }
      for (let n = 0; n < 5; n++) {
        const size = r.range(14, 24)
        place(s, r.range(36, 90), anyZ(), () => props.building(b, r, size, size, r.range(24, 75), 1, false), 1, yaw, 0)
      }
      for (const lz of [-12, -36]) place(s, EDGE + 0.7, lz, () => props.streetLamp(b), 1, yaw, 0)
      for (const tz of [-24, -46]) {
        if (!r.chance(0.7)) continue
        b.add(GEO.box, '#b9a9c9', [ROAD_X + s * (EDGE + 1.4), 0.2, tz], [1.3, 0.3, 1.3])
        place(s, EDGE + 1.4, tz, () => props.roundTree(b, r), 0.6, 0, 0)
      }
      if (r.chance(0.6)) place(s, EDGE + 3.6, -r.range(4, 44), () => props.bench(b), 1, yaw, 0)
    }
    if (r.chance(0.35)) {
      // Zebra crossing.
      const cz = -r.range(8, 40)
      for (let x = -ROAD_HALF + 0.5; x < ROAD_HALF; x += 0.95) b.add(GEO.box, '#fff8ec', [ROAD_X + x, 0.022, cz], [0.5, 0.07, 3], [0, 0, 0], 0)
    }
  } else if (plan.biome === 'ridge') {
    for (const s of [-1, 1]) {
      b.push(ROAD_X + s * (EDGE + 0.25), 0, 0)
      props.guardRail(b, CHUNK)
      b.pop()
    }
    for (let n = 0; n < 8; n++) place(side(), EDGE + r.range(8, 40), anyZ(), () => props.crag(b, r), 1, 0, 2)
    for (let n = 0; n < 22; n++) place(side(), EDGE + r.range(22, 46), anyZ(), () => props.pine(b, r), r.range(1, 1.6))
    for (let n = 0; n < 14; n++) place(side(), EDGE + r.range(1.5, 26), anyZ(), () => props.pine(b, r), r.range(0.7, 1.2))
    for (let n = 0; n < 12; n++) place(side(), EDGE + r.range(1, 30), anyZ(), () => props.rock(b, r, r.range(1, 3)))
  } else if (plan.biome === 'bridge') {
    const TOWER = '#f08aa0'
    b.add(GEO.box, '#cfc9dc', [ROAD_X, -0.5, mid], [EDGE * 2 + 0.7, 0.9, CHUNK], [0, 0, 0], 0.015)
    for (const pz of [-12, -36]) b.add(GEO.box, '#bdb7ce', [ROAD_X, -BRIDGE_DROP / 2 - 1, pz], [5.5, BRIDGE_DROP, 2.4])
    for (const s of [-1, 1]) {
      const x = ROAD_X + s * (EDGE + 0.15)
      for (let z = 0; z <= CHUNK; z += 3) b.add(GEO.box, '#8f8aa8', [x, 0.55, -z], [0.1, 1.1, 0.1])
      for (const y of [0.55, 1.08]) b.add(GEO.box, '#dcd9ee', [x, y, mid], [0.07, 0.09, CHUNK], [0, 0, 0], 0.02)
      // A tower in the middle of each span, cables running down to the deck at both ends.
      const tx = ROAD_X + s * (EDGE + 1.1)
      b.add(GEO.box, TOWER, [tx, 7, mid], [1.2, 34, 1.5])
      for (const dir of [-1, 1]) {
        b.add(GEO.box, TOWER, [tx, 12.3, mid + dir * 12], [0.14, 0.14, 32.8], [dir * 0.745, 0, 0], 0)
        for (let k = 1; k < 4; k++) {
          const t = k / 4
          const top = 1.1 + (23.5 - 1.1) * (1 - t)
          b.add(GEO.box, '#dcd9ee', [tx, (top + 0.4) / 2, mid + dir * 24 * t], [0.05, top - 0.4, 0.05], [0, 0, 0], 0)
        }
      }
    }
    for (const y of [15, 23.5]) b.add(GEO.box, TOWER, [ROAD_X, y, mid], [EDGE * 2 + 2.2, 0.9, 1.2])
    if (r.chance(0.5)) {
      b.push(ROAD_X + side() * r.range(28, 85), -BRIDGE_DROP, anyZ(), r.range(0, 6))
      props.sailboat(b, r)
      b.pop()
    }
    if (r.chance(0.3)) {
      b.push(ROAD_X + side() * r.range(45, 90), -BRIDGE_DROP, anyZ())
      props.island(b, r)
      b.pop()
    }
  }

  const mesh = b.build()
  mesh.castShadow = true
  mesh.receiveShadow = true
  if (rower) mesh.add(rower.group)
  const poles = flags.map((f) => {
    const pole = flagpole(f.away)
    pole.group.position.set(f.x, f.y - 0.05, f.z)
    mesh.add(pole.group)
    return pole
  })
  const animate: Animate | undefined =
    rower || poles.length
      ? (time, dt) => {
          rower?.animate(time, dt)
          for (const p of poles) p.animate(time, dt)
        }
      : undefined
  return { mesh, animate, herd }
}

/** The endless road: a ring of chunks that slide past the rider and are rebuilt far ahead. */
export class Road {
  readonly group = new THREE.Group()
  private chunks: { mesh: THREE.Mesh; plan: Plan; animate?: Animate; herd?: Herd }[] = []
  private time = 0
  private nextIndex = 0
  private rng: Rng = seeded(Math.floor(Math.random() * 1e6))
  /** Environments the road may pass through; more open up as the ride gets longer. */
  private allowed: Biome[] = ['forest']
  private upNext: Biome | null = null
  private stretch = { biome: 'forest' as Biome, prev: 'forest' as Biome, left: 5, total: 5, lakeSide: 1 }

  constructor() {
    for (let i = 0; i < CHUNKS; i++) this.append(CHUNK - i * CHUNK)
  }

  private plan(): Plan {
    const s = this.stretch
    if (s.left === 0) {
      const options = this.allowed.filter((b) => b !== s.biome)
      s.prev = s.biome
      if (this.upNext) s.biome = this.upNext
      else if (options.length) s.biome = this.rng.pick(options)
      this.upNext = null
      s.total = s.left = Math.floor(s.biome === 'bridge' ? this.rng.range(3, 6) : this.rng.range(5, 10))
      s.lakeSide = this.rng.chance(0.5) ? 1 : -1
    }
    const first = s.left === s.total
    const plan: Plan = {
      index: this.nextIndex++,
      biome: s.biome,
      prev: first ? s.prev : s.biome,
      lakeSide: s.lakeSide,
      lakeEnter: s.biome === 'lake' && first,
      lakeExit: s.biome === 'lake' && s.left === 1,
    }
    s.left--
    return plan
  }

  /**
   * Sets which environments the road passes through. With `show`, that one comes up next,
   * a few hundred metres ahead, so a newly reached environment is seen straight away.
   */
  allow(biomes: Biome[], show?: Biome) {
    this.allowed = biomes.length ? biomes : ['forest']
    if (show) {
      this.upNext = show
      this.stretch.left = 0
    }
  }

  /** Debug: rebuild the road so the given environment starts right here. */
  setBiome(biome: Biome) {
    for (const c of this.chunks) {
      this.group.remove(c.mesh)
      disposeChunk(c.mesh)
    }
    this.chunks = []
    // `left` below `total` marks the stretch as already under way, so nothing eases in.
    this.stretch = { biome, prev: biome, left: 9, total: 10, lakeSide: this.rng.chance(0.5) ? 1 : -1 }
    for (let i = 0; i < CHUNKS; i++) this.append(CHUNK - i * CHUNK)
  }

  private append(z: number) {
    const plan = this.plan()
    const { mesh, animate, herd } = buildChunk(plan)
    mesh.position.z = z
    this.group.add(mesh)
    this.chunks.push({ mesh, plan, animate, herd })
  }

  /** How close the nearest grazing herd of this kind is: 1 right beside the rider, 0 out of earshot (80 m). */
  herdNearness(kind: Herd['kind']): number {
    let best = 0
    for (const c of this.chunks) {
      if (c.herd?.kind !== kind) continue
      const d = Math.hypot(c.herd.x, c.mesh.position.z + c.herd.z)
      best = Math.max(best, 1 - d / 80)
    }
    return best
  }

  /** Where the lake is at `z`: which side of the road, and how far from the road centre its shore runs. Null off the lake. */
  shoreAt(z: number): { side: number; dist: number } | null {
    const chunk = this.chunks.find((c) => c.mesh.position.z >= z && c.mesh.position.z - CHUNK < z)
    if (!chunk || chunk.plan.biome !== 'lake') return null
    const g = chunk.plan.index * ROWS + ((chunk.mesh.position.z - z) / CHUNK) * ROWS
    return { side: chunk.plan.lakeSide, dist: shoreAt(chunk.plan, g) }
  }

  /** Biome at `z` metres along the road from the rider (negative is ahead). */
  biomeAt(z: number): Biome {
    for (const c of this.chunks) if (c.mesh.position.z >= z && c.mesh.position.z - CHUNK < z) return c.plan.biome
    return this.chunks[this.chunks.length - 1].plan.biome
  }

  /** Height of the ground at a point in the world, as the terrain mesh has it (between its grid points). */
  groundAt(x: number, z: number): number {
    const chunk = this.chunks.find((c) => c.mesh.position.z >= z && c.mesh.position.z - CHUNK < z)
    if (!chunk || x <= XS[0] || x >= XS[XS.length - 1]) return 0
    const row = ((chunk.mesh.position.z - z) / CHUNK) * ROWS
    const j = Math.min(ROWS - 1, Math.floor(row))
    let i = 0
    while (i < XS.length - 2 && XS[i + 1] <= x) i++
    const u = (x - XS[i]) / (XS[i + 1] - XS[i])
    const v = row - j
    const g = chunk.plan.index * ROWS + j
    const h = (di: number, dj: number) => heightAt(chunk.plan, i + di, g + dj)
    return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v
  }


  get side(): number {
    for (const c of this.chunks) if (c.mesh.position.z >= 0 && c.mesh.position.z - CHUNK < 0) return c.plan.lakeSide
    return 1
  }

  /** Biome the rider is in right now. */
  get biome(): Biome {
    for (const c of this.chunks) if (c.mesh.position.z >= 0 && c.mesh.position.z - CHUNK < 0) return c.plan.biome
    return this.chunks[0].plan.biome
  }

  /** Slides the world towards the rider by `distance` metres; `dt` drives the things that move by themselves. */
  update(distance: number, dt = 0) {
    this.time += dt
    for (const c of this.chunks) {
      c.mesh.position.z += distance
      c.animate?.(this.time, dt)
    }
    const first = this.chunks[0]
    if (first.mesh.position.z - CHUNK > 14) {
      this.chunks.shift()
      this.group.remove(first.mesh)
      disposeChunk(first.mesh)
      const last = this.chunks[this.chunks.length - 1]
      this.append(last.mesh.position.z - CHUNK)
    }
  }
}
