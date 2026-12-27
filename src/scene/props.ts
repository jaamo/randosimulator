import * as THREE from 'three'
import { Builder, GEO, LAMP, type Rng } from './lowpoly'

/** Street lamps flare at night, all sharing one setting. */
const LAMP_FLARE = { color: new THREE.Color('#ffe2a8'), strength: 0.4, range: 40, night: true }

/** Scenery props. Each one is added to a Builder at its own origin (use push/pop to place it). */

const PINE = ['#7fc4a3', '#6fb8a2', '#8ed3a1', '#62ab9c', '#9ad6a8']
const LEAF = ['#d6e58c', '#c8dd80', '#e3e895', '#bcd884']
const ROCK = ['#dcd6f0', '#cbc5e8', '#e9e4f6', '#c2bfe6']
const TRUNK = '#c2907f'
const WOOD = '#f0b093'
const WOOD_DARK = '#dd967f'
const CREAM = '#fdf4e6'

export function pine(b: Builder, r: Rng) {
  const h = r.range(0.85, 1.5)
  const color = r.pick(PINE)
  b.add(GEO.cyl, TRUNK, [0, 0.7 * h, 0], [0.32, 1.4 * h, 0.32])
  const tiers = r.chance(0.5) ? 3 : 4
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers
    const w = (2.9 - t * 2.0) * h
    b.add(GEO.cone, color, [0, (1.9 + i * 1.25) * h, 0], [w, 2.3 * h, w], [0, r.range(0, 1), 0], 0.08)
  }
}

export function birch(b: Builder, r: Rng) {
  const h = r.range(0.9, 1.4)
  b.add(GEO.cyl, '#f3eefa', [0, 1.9 * h, 0], [0.22, 3.8 * h, 0.22], [0, 0, r.range(-0.05, 0.05)])
  b.add(GEO.box, '#6b6484', [0, 1.2 * h, 0.1], [0.14, 0.08, 0.06])
  b.add(GEO.box, '#6b6484', [0.05, 2.3 * h, 0.09], [0.12, 0.07, 0.06])
  const color = r.pick(LEAF)
  const blobs = 2 + Math.floor(r.next() * 3)
  for (let i = 0; i < blobs; i++) {
    const s = r.range(1.5, 2.4) * h
    b.add(
      GEO.ico,
      color,
      [r.range(-0.7, 0.7) * h, (3.6 + r.range(0, 1.6)) * h, r.range(-0.7, 0.7) * h],
      [s, s * 0.9, s],
      [r.range(0, 3), r.range(0, 3), 0],
      0.08,
    )
  }
}

/** The round, yellow-green tree from the reference art. */
export function roundTree(b: Builder, r: Rng) {
  const h = r.range(0.8, 1.3)
  b.add(GEO.cyl, TRUNK, [0, 1.1 * h, 0], [0.4, 2.2 * h, 0.4])
  const color = r.pick(['#e6e08f', '#dedd86', '#ece79d'])
  for (let i = 0; i < 4; i++) {
    const s = r.range(1.6, 2.5) * h
    b.add(
      GEO.dodeca,
      color,
      [r.range(-0.9, 0.9) * h, (2.9 + r.range(0, 1.3)) * h, r.range(-0.9, 0.9) * h],
      [s, s, s],
      [r.range(0, 3), r.range(0, 3), 0],
      0.09,
    )
  }
}

export function rock(b: Builder, r: Rng, size = 1) {
  const s = r.range(0.5, 1.4) * size
  b.add(
    GEO.dodeca,
    r.pick(ROCK),
    [0, s * 0.25, 0],
    [s * r.range(1, 1.6), s * r.range(0.6, 1), s * r.range(1, 1.5)],
    [r.range(0, 3), r.range(0, 3), r.range(0, 3)],
    0.07,
  )
}

export function bush(b: Builder, r: Rng) {
  const s = r.range(0.8, 1.6)
  b.add(GEO.ico, r.pick(['#a9d894', '#b8de96', '#9bd09a']), [0, s * 0.3, 0], [s * 1.3, s * 0.8, s * 1.2], [r.range(0, 3), r.range(0, 3), 0], 0.08)
}

export function tuft(b: Builder, r: Rng, color = '#e9e392') {
  for (let i = 0; i < 3; i++) {
    const h = r.range(0.3, 0.6)
    b.add(GEO.cone4, color, [r.range(-0.15, 0.15), h / 2, r.range(-0.15, 0.15)], [0.09, h, 0.09], [r.range(-0.3, 0.3), 0, r.range(-0.3, 0.3)])
  }
}

export function reeds(b: Builder, r: Rng) {
  for (let i = 0; i < 6; i++) {
    const h = r.range(0.9, 1.7)
    const x = r.range(-0.6, 0.6)
    const z = r.range(-0.6, 0.6)
    b.add(GEO.cone4, '#cfd08a', [x, h / 2 - 0.3, z], [0.07, h, 0.07], [r.range(-0.1, 0.1), 0, r.range(-0.1, 0.1)])
    if (r.chance(0.5)) b.add(GEO.cyl, '#b98a7a', [x, h - 0.45, z], [0.09, 0.28, 0.09])
  }
}

/** Gable roof: a triangular prism lying along z, ridge on top. */
function roof(b: Builder, color: string, y: number, w: number, h: number, len: number) {
  // The prism is an equilateral triangle; squash it into the wanted width and height.
  b.add(GEO.prism, color, [0, y + h * 0.33, 0], [w * 1.16, len, h * 1.33], [-Math.PI / 2, 0, 0], 0.07)
}

export function cottage(b: Builder, r: Rng) {
  const wall = r.pick(['#e7788a', '#e7788a', '#f2d38c', '#f3ece4'])
  const w = r.range(4.5, 6)
  const len = r.range(5.5, 8)
  b.add(GEO.box, wall, [0, 1.5, 0], [w, 3, len])
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(GEO.box, CREAM, [(sx * w) / 2, 1.5, (sz * len) / 2], [0.25, 3, 0.25])
  roof(b, r.pick(['#8f9fe0', '#e56f8f', '#7f86c8']), 3, w + 0.8, 2.1, len + 0.8)
  // Windows glow a little, like the lit window in the reference.
  b.add(GEO.box, '#fff6cf', [w / 2 + 0.02, 1.7, len * 0.2], [0.08, 1.1, 1.0], [0, 0, 0], 0)
  b.add(GEO.box, '#fff6cf', [-w / 2 - 0.02, 1.7, -len * 0.2], [0.08, 1.1, 1.0], [0, 0, 0], 0)
  b.add(GEO.box, CREAM, [w / 2 + 0.02, 1.0, -len * 0.25], [0.08, 2.0, 1.0])
  b.add(GEO.box, '#b9a9c9', [w * 0.2, 4.6, -len * 0.2], [0.6, 1.6, 0.6])
}

export function barn(b: Builder, r: Rng) {
  const w = 8
  const len = r.range(11, 15)
  b.add(GEO.box, '#e0707f', [0, 2.3, 0], [w, 4.6, len])
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(GEO.box, CREAM, [(sx * w) / 2, 2.3, (sz * len) / 2], [0.3, 4.6, 0.3])
  roof(b, '#8f9fe0', 4.6, w + 1, 2.8, len + 1)
  b.add(GEO.box, CREAM, [0, 1.6, len / 2 + 0.03], [3, 3.2, 0.1])
  b.add(GEO.box, '#e0707f', [0, 1.6, len / 2 + 0.06], [2.6, 2.8, 0.1])
  b.add(GEO.box, CREAM, [0, 1.6, len / 2 + 0.09], [0.2, 3.3, 0.1], [0, 0, 0.75])
  b.add(GEO.box, CREAM, [0, 1.6, len / 2 + 0.09], [0.2, 3.3, 0.1], [0, 0, -0.75])
}

export function hayBale(b: Builder, r: Rng) {
  if (r.chance(0.35)) {
    // Wrapped silage bale, the white "tractor egg".
    b.add(GEO.cyl8, '#f7f3fb', [0, 0.65, 0], [1.3, 1.3, 1.3], [0, 0, Math.PI / 2], 0.03)
  } else {
    b.add(GEO.cyl8, '#f3e3a2', [0, 0.65, 0], [1.3, 1.3, 1.3], [0, 0, Math.PI / 2], 0.06)
  }
}

/** A run of fence along z, starting at the origin. */
export function fence(b: Builder, length: number) {
  for (let z = 0; z <= length; z += 3) b.add(GEO.box, WOOD_DARK, [0, 0.55, -z], [0.14, 1.1, 0.14], [0, 0, 0])
  for (const y of [0.45, 0.9]) b.add(GEO.box, WOOD, [0, y, -length / 2], [0.07, 0.12, length])
}

export function powerPole(b: Builder) {
  b.add(GEO.cyl, TRUNK, [0, 3.6, 0], [0.26, 7.2, 0.26])
  b.add(GEO.box, WOOD_DARK, [0, 6.6, 0], [2.2, 0.16, 0.16])
  for (const x of [-0.9, 0, 0.9]) b.add(GEO.cyl, '#f3eefa', [x, 6.8, 0], [0.12, 0.25, 0.12])
}

export function pier(b: Builder, r: Rng, length: number) {
  for (let i = 0; i < length; i += 0.55) b.add(GEO.box, i % 1.1 < 0.5 ? WOOD : WOOD_DARK, [i + 0.25, 0.25, 0], [0.5, 0.08, 1.6])
  for (let i = 0.5; i < length; i += 2.5) for (const z of [-0.7, 0.7]) b.add(GEO.cyl, TRUNK, [i, -0.1, z], [0.16, 1.1, 0.16])
  // Rowing boat tied to the end.
  const bx = length - 1
  const side = r.chance(0.5) ? 1 : -1
  b.add(GEO.box, CREAM, [bx, -0.22, side * 2.0], [2.8, 0.35, 1.1], [0, 0.1, 0])
  b.add(GEO.box, '#8f9fe0', [bx, -0.02, side * 2.0], [2.4, 0.08, 0.8], [0, 0.1, 0])
  b.add(GEO.box, WOOD, [bx, 0.0, side * 2.0], [0.25, 0.1, 1.0], [0, 0.1, 0])
}

/** Lakeside sauna with a chimney. */
export function sauna(b: Builder) {
  b.add(GEO.box, '#e7788a', [0, 1.1, 0], [3.2, 2.2, 3.8])
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(GEO.box, CREAM, [sx * 1.6, 1.1, sz * 1.9], [0.2, 2.2, 0.2])
  roof(b, '#7f86c8', 2.2, 3.9, 1.3, 4.4)
  b.add(GEO.box, '#b9a9c9', [0.8, 3.1, 0.8], [0.4, 1.2, 0.4])
  b.add(GEO.box, '#fff6cf', [1.62, 1.3, 0], [0.06, 0.6, 0.8], [0, 0, 0], 0)
}

/** Triangular warning sign. Elk warnings are everywhere on Finnish roads. */
export function warningSign(b: Builder) {
  b.add(GEO.cyl, '#cfcbe0', [0, 1.1, 0], [0.08, 2.2, 0.08])
  b.add(GEO.prism, '#f0627e', [0, 2.45, 0], [1.0, 0.06, 1.0], [-Math.PI / 2, 0, 0], 0)
  b.add(GEO.prism, '#ffe27a', [0, 2.43, 0.04], [0.72, 0.06, 0.72], [-Math.PI / 2, 0, 0], 0)
  b.add(GEO.box, '#4a4468', [0, 2.38, 0.08], [0.26, 0.16, 0.02], [0, 0, 0], 0)
  b.add(GEO.box, '#4a4468', [0.1, 2.5, 0.08], [0.1, 0.14, 0.02], [0, 0, 0], 0)
}

/** Blue kilometre post at the roadside. */
export function roadPost(b: Builder) {
  b.add(GEO.box, '#f7f3fb', [0, 0.5, 0], [0.12, 1.0, 0.05], [0, 0, 0], 0)
  b.add(GEO.box, '#f0627e', [0, 0.85, 0.03], [0.1, 0.16, 0.02], [0, 0, 0], 0)
}

export function island(b: Builder, r: Rng) {
  const s = r.range(6, 14)
  b.add(GEO.dodeca, '#c9df98', [0, -0.6, 0], [s, 2.2, s * r.range(0.7, 1.2)], [0, r.range(0, 3), 0], 0.06)
  const trees = 2 + Math.floor(r.next() * 4)
  for (let i = 0; i < trees; i++) {
    b.push(r.range(-s / 4, s / 4), 0.3, r.range(-s / 4, s / 4), 0, r.range(0.7, 1.1))
    pine(b, r)
    b.pop()
  }
  b.push(s * 0.3, 0.2, s * 0.1)
  rock(b, r, 1.5)
  b.pop()
  if (r.chance(0.35)) {
    b.push(-s * 0.15, 0.35, s * 0.15, r.range(0, 6))
    sauna(b)
    b.pop()
  }
}

/** A cow, facing -z. Grazing ones have their head down in the grass. */
export function cow(b: Builder, r: Rng) {
  const brown = r.chance(0.35)
  const coat = brown ? '#c98a6a' : '#f7f3fb'
  const dark = '#4a4468'
  const grazing = r.chance(0.6)
  b.add(GEO.box, coat, [0, 1.0, 0], [0.72, 0.76, 1.7])
  if (!brown) {
    b.add(GEO.box, dark, [0, 1.12, r.range(0.1, 0.5)], [0.74, 0.5, 0.6], [0, 0, 0], 0.02)
    b.add(GEO.box, dark, [0.02, 0.92, -0.55], [0.74, 0.4, 0.38], [0, 0, 0], 0.02)
  }
  for (const x of [-0.24, 0.24]) for (const z of [-0.65, 0.65]) b.add(GEO.box, coat, [x, 0.33, z], [0.17, 0.66, 0.17])
  b.add(GEO.box, '#f5b5b5', [0, 0.58, 0.45], [0.36, 0.2, 0.36])
  b.add(GEO.box, coat, [0, 0.95, 0.9], [0.07, 0.7, 0.07], [0.15, 0, 0])
  b.add(GEO.box, dark, [0, 0.58, 0.96], [0.1, 0.16, 0.1])
  const head: [number, number, number] = grazing ? [0, 0.42, -1.2] : [0, 1.3, -1.15]
  b.add(GEO.box, coat, grazing ? [0, 0.8, -0.98] : [0, 1.15, -0.92], [0.4, 0.5, 0.5], [grazing ? 0.9 : -0.3, 0, 0])
  b.add(GEO.box, brown ? coat : dark, head, [0.4, 0.4, 0.5], [grazing ? 0.9 : 0.1, 0, 0])
  b.add(GEO.box, '#f5b5b5', [head[0], head[1] - (grazing ? 0.22 : 0.08), head[2] - (grazing ? 0.14 : 0.3)], [0.32, 0.22, 0.22])
  for (const x of [-0.22, 0.22]) {
    b.add(GEO.cone4, '#fdf4e6', [x, head[1] + (grazing ? 0.1 : 0.26), head[2] + (grazing ? 0.26 : 0.12)], [0.08, 0.2, 0.08], [0, 0, -x * 2])
  }
}

/** A horse, facing -z. */
export function horse(b: Builder, r: Rng) {
  const coat = r.pick(['#b07a5a', '#8a5a4a', '#e3c9a8', '#6a5560'])
  const mane = coat === '#e3c9a8' ? '#fdf4e6' : '#3f3650'
  const grazing = r.chance(0.5)
  b.add(GEO.box, coat, [0, 1.28, 0], [0.56, 0.62, 1.65])
  for (const x of [-0.19, 0.19]) for (const z of [-0.62, 0.62]) {
    b.add(GEO.box, coat, [x, 0.5, z], [0.14, 1.0, 0.14])
    b.add(GEO.box, mane, [x, 0.07, z], [0.16, 0.14, 0.16])
  }
  b.add(GEO.box, mane, [0, 1.15, 0.92], [0.13, 0.8, 0.13], [0.25, 0, 0])
  if (grazing) {
    b.add(GEO.box, coat, [0, 1.0, -1.05], [0.3, 1.0, 0.36], [1.0, 0, 0])
    b.add(GEO.box, mane, [0, 1.16, -0.98], [0.1, 0.85, 0.14], [1.0, 0, 0])
    b.add(GEO.box, coat, [0, 0.42, -1.5], [0.26, 0.3, 0.6], [1.1, 0, 0])
  } else {
    b.add(GEO.box, coat, [0, 1.85, -0.9], [0.3, 0.95, 0.38], [-0.5, 0, 0])
    b.add(GEO.box, mane, [0, 1.95, -0.72], [0.1, 0.9, 0.14], [-0.5, 0, 0])
    b.add(GEO.box, coat, [0, 2.25, -1.32], [0.26, 0.3, 0.62], [0.35, 0, 0])
    for (const x of [-0.1, 0.1]) b.add(GEO.cone4, coat, [x, 2.5, -1.1], [0.08, 0.18, 0.08])
  }
}

// --- desert ---

export function cactus(b: Builder, r: Rng) {
  const h = r.range(2.2, 4.4)
  const color = r.pick(['#8fcf9a', '#7fc491', '#9bd6a0'])
  b.add(GEO.cyl, color, [0, h / 2, 0], [0.55, h, 0.55])
  b.add(GEO.ico, color, [0, h, 0], [0.55, 0.5, 0.55])
  for (const s of [-1, 1]) {
    if (!r.chance(0.75)) continue
    const y = h * r.range(0.35, 0.6)
    const up = r.range(0.7, 1.5)
    b.add(GEO.cyl, color, [s * 0.5, y, 0], [0.34, 0.8, 0.34], [0, 0, Math.PI / 2])
    b.add(GEO.cyl, color, [s * 0.85, y + up / 2, 0], [0.34, up, 0.34])
    b.add(GEO.ico, color, [s * 0.85, y + up, 0], [0.34, 0.32, 0.34])
  }
  if (r.chance(0.3)) b.add(GEO.ico, '#f08aa0', [0.1, h + 0.28, 0], [0.22, 0.2, 0.22])
}

/** A flat-topped rock tower in layers. */
export function mesa(b: Builder, r: Rng) {
  const w = r.range(12, 26)
  const h = r.range(9, 22)
  const layers = 3
  for (let i = 0; i < layers; i++) {
    const t = i / layers
    const lw = w * (1 - t * 0.28)
    b.add(GEO.cyl8, i % 2 ? '#e99c86' : '#f0b392', [r.range(-0.6, 0.6), h * (t + 0.5 / layers), r.range(-0.6, 0.6)], [lw, h / layers + 0.1, lw * r.range(0.7, 1)], [0, r.range(0, 3), 0], 0.06)
  }
  b.add(GEO.cyl8, '#f6cfa8', [0, h + 0.2, 0], [w * 0.7, 0.5, w * 0.55], [0, r.range(0, 3), 0])
}

export function deadBush(b: Builder, r: Rng) {
  for (let i = 0; i < 5; i++) {
    const h = r.range(0.4, 0.9)
    b.add(GEO.cone4, '#c9a886', [r.range(-0.2, 0.2), h / 2, r.range(-0.2, 0.2)], [0.06, h, 0.06], [r.range(-0.7, 0.7), 0, r.range(-0.7, 0.7)])
  }
}

// --- town ---

const HOUSE_WALLS = ['#f3ece4', '#f6dfb0', '#cfe0f4', '#f3c6cf', '#d6ead8', '#e9d6f2']
const ROOFS = ['#8f9fe0', '#e56f8f', '#7f86c8', '#e99c86', '#6b6484']

/** A suburban house with a garage, front towards -x. */
export function house(b: Builder, r: Rng) {
  const wall = r.pick(HOUSE_WALLS)
  const roofColor = r.pick(ROOFS)
  const w = r.range(7, 9)
  const len = r.range(8, 11)
  const two = r.chance(0.4)
  const h = two ? 5.6 : 3
  b.add(GEO.box, wall, [0, h / 2, 0], [w, h, len])
  roof(b, roofColor, h, w + 0.9, 2.3, len + 0.9)
  b.add(GEO.box, '#fdf4e6', [-w / 2 - 0.03, 1.05, len * 0.22], [0.1, 2.1, 1.1])
  b.add(GEO.box, roofColor, [-w / 2 - 0.6, 2.35, len * 0.22], [1.3, 0.12, 1.9])
  for (let y = 1.7; y < h; y += 2.7) {
    b.add(GEO.box, '#fff6cf', [-w / 2 - 0.03, y, -len * 0.2], [0.08, 1.1, 1.8], [0, 0, 0], 0)
    b.add(GEO.box, '#fff6cf', [0.5, y, len / 2 + 0.03], [1.6, 1.1, 0.08], [0, 0, 0], 0)
    b.add(GEO.box, '#fff6cf', [0.5, y, -len / 2 - 0.03], [1.6, 1.1, 0.08], [0, 0, 0], 0)
  }
  b.add(GEO.box, '#b9a9c9', [w * 0.2, h + 1.9, -len * 0.25], [0.6, 1.5, 0.6])
  // Garage.
  b.add(GEO.box, wall, [0.6, 1.35, len / 2 + 2.1], [5, 2.7, 4.2])
  b.add(GEO.box, roofColor, [0.6, 2.8, len / 2 + 2.1], [5.4, 0.25, 4.6])
  b.add(GEO.box, '#dcd6e6', [-1.93, 1.15, len / 2 + 2.1], [0.08, 2.1, 3.2])
}

export function hedge(b: Builder, r: Rng, length: number) {
  for (let z = 0; z < length; z += 1.5) {
    b.add(GEO.box, r.pick(['#9bd09a', '#a9d894', '#8ec792']), [r.range(-0.05, 0.05), 0.55, -z - 0.75], [0.8, r.range(1.0, 1.2), 1.55], [0, 0, 0], 0.07)
  }
}

export function mailbox(b: Builder, r: Rng) {
  b.add(GEO.box, '#c2907f', [0, 0.5, 0], [0.1, 1.0, 0.1])
  b.add(GEO.box, r.pick(['#f0627e', '#8f9fe0', '#fdf4e6']), [0, 1.08, 0], [0.26, 0.24, 0.42])
}

/** Street lamp with its arm reaching towards -x. */
export function streetLamp(b: Builder) {
  b.add(GEO.cyl, '#6b6484', [0, 3, 0], [0.16, 6, 0.16])
  b.add(GEO.box, '#6b6484', [-0.8, 5.95, 0], [1.7, 0.12, 0.14])
  b.add(GEO.box, LAMP, [-1.5, 5.85, 0], [0.6, 0.12, 0.3], [0, 0, 0], 0)
  b.light([-1.5, 5.8, 0], LAMP_FLARE)
}

export function bench(b: Builder) {
  b.add(GEO.box, '#f0b093', [0, 0.45, 0], [0.5, 0.08, 1.8])
  b.add(GEO.box, '#f0b093', [0.25, 0.8, 0], [0.08, 0.5, 1.8])
  for (const z of [-0.75, 0.75]) b.add(GEO.box, '#6b6484', [0, 0.22, z], [0.4, 0.44, 0.08])
}

/**
 * A city block building. `w` is its depth away from the street, `len` its length along it.
 * The front faces -x; `faceZ` says which end wall the rider sees while approaching.
 */
export function building(b: Builder, r: Rng, w: number, len: number, h: number, faceZ: number, detailed = true) {
  const wall = r.pick(['#f3c9d2', '#cfd6f6', '#f6e3b8', '#c9e6dc', '#e6d2f0', '#f2b9a8', '#f3ece4', '#b9c4ee'])
  b.add(GEO.box, wall, [0, h / 2, 0], [w, h, len], [0, 0, 0], 0.03)
  b.add(GEO.box, '#6b6484', [0, h + 0.2, 0], [w + 0.4, 0.4, len + 0.4])
  if (!detailed) return
  if (r.chance(0.5)) b.add(GEO.box, '#b9a9c9', [r.range(-1, 1), h + 1.2, r.range(-1, 1)], [2.2, 1.8, 2.2])
  const glass = r.chance(0.5) ? '#9db6ee' : '#fff3c4'
  // Shop front on the ground floor, with an awning.
  b.add(GEO.box, '#4a4468', [-w / 2 - 0.03, 1.5, 0], [0.08, 2.6, len - 1.2], [0, 0, 0], 0)
  b.add(GEO.box, r.pick(['#f0627e', '#7fd6c2', '#ffd97a', '#8f9fe0']), [-w / 2 - 0.7, 3.1, 0], [1.5, 0.14, len - 0.8], [0, 0, 0.18])
  const floors = Math.floor((h - 4.4) / 3.1)
  const bays = Math.max(1, Math.floor((len - 1) / 2.6))
  for (let f = 0; f < floors; f++) {
    const y = 5.6 + f * 3.1
    for (let k = 0; k < bays; k++) {
      const z = (k - (bays - 1) / 2) * 2.6
      b.add(GEO.box, r.chance(0.8) ? glass : '#fff3c4', [-w / 2 - 0.03, y, z], [0.08, 1.7, 1.5], [0, 0, 0], 0.03)
    }
    const side = Math.max(1, Math.floor((w - 1) / 3))
    for (let k = 0; k < side; k++) {
      b.add(GEO.box, glass, [(k - (side - 1) / 2) * 3, y, faceZ * (len / 2 + 0.03)], [1.5, 1.7, 0.08], [0, 0, 0], 0.03)
    }
  }
}

// --- mountain ridge ---

export function crag(b: Builder, r: Rng) {
  const h = r.range(8, 30)
  const w = h * r.range(0.7, 1.1)
  const rockColor = r.pick(['#b9b4d6', '#a9a6cc', '#c6c2e0'])
  b.add(GEO.cone, rockColor, [0, h / 2, 0], [w, h, w * r.range(0.8, 1.2)], [r.range(-0.08, 0.08), r.range(0, 3), r.range(-0.08, 0.08)], 0.09)
  b.add(GEO.cone, rockColor, [w * 0.3, h * 0.3, w * 0.15], [w * 0.7, h * 0.6, w * 0.7], [0, r.range(0, 3), 0.1], 0.09)
  if (h > 14) b.add(GEO.cone, '#f7f3fb', [0, h * 0.82, 0], [w * 0.37, h * 0.37, w * 0.37], [0, r.range(0, 3), 0], 0.03)
}

/** Steel guard rail along -z, starting at the origin. */
export function guardRail(b: Builder, length: number) {
  for (let z = 0; z <= length; z += 4) b.add(GEO.box, '#8f8aa8', [0, 0.35, -z], [0.1, 0.7, 0.1])
  b.add(GEO.box, '#dcd9ee', [0, 0.6, -length / 2], [0.06, 0.26, length], [0, 0, 0], 0.02)
}

// --- bridge ---

export function sailboat(b: Builder, r: Rng) {
  b.add(GEO.box, '#fdf4e6', [0, 0.3, 0], [1.6, 0.7, 5])
  b.add(GEO.cone4, '#fdf4e6', [0, 0.3, -3.1], [1.15, 1.4, 0.7], [-Math.PI / 2, Math.PI / 4, 0])
  b.add(GEO.cyl, '#c2907f', [0, 4, -0.3], [0.12, 7.5, 0.12])
  b.add(GEO.prism, r.pick(['#fdf4e6', '#f08aa0', '#ffd97a']), [0, 4.1, 1.0], [0.06, 3.3, 7.8], [0, 0, Math.PI / 2], 0.02)
}

// --- meadow ---

export function flowers(b: Builder, r: Rng) {
  const color = r.pick(['#fff8ec', '#ffe27a', '#f08aa0', '#b59ae6', '#f5a487', '#8f9fe0'])
  const n = 3 + Math.floor(r.next() * 4)
  for (let i = 0; i < n; i++) {
    const x = r.range(-0.6, 0.6)
    const z = r.range(-0.6, 0.6)
    const h = r.range(0.25, 0.5)
    b.add(GEO.cone4, '#9bd09a', [x, h / 2, z], [0.04, h, 0.04])
    b.add(GEO.ico, color, [x, h, z], [0.17, 0.12, 0.17], [0, 0, 0], 0.03)
  }
}

export function windmill(b: Builder, r: Rng) {
  b.add(GEO.taper, '#f3ece4', [0, 4.5, 0], [5, 9, 5])
  b.add(GEO.cone, '#e56f8f', [0, 10, 0], [3.6, 2.2, 3.6])
  b.add(GEO.box, '#4a4468', [0, 1.1, 2.3], [1.0, 2.2, 0.2])
  const turn = r.range(0, 1.5)
  for (let i = 0; i < 4; i++) {
    const a = turn + (i * Math.PI) / 2
    b.add(GEO.box, '#c2907f', [Math.cos(a) * 3.2, 8.6 + Math.sin(a) * 3.2, 2.0], [6.2, 0.16, 0.12], [0, 0, a])
    b.add(GEO.box, '#fdf4e6', [Math.cos(a) * 3.8 - Math.sin(a) * 0.5, 8.6 + Math.sin(a) * 3.8 + Math.cos(a) * 0.5, 2.05], [4.4, 0.9, 0.06], [0, 0, a])
  }
}

/** A pine with snow lying on every tier. */
export function snowPine(b: Builder, r: Rng) {
  const h = r.range(0.85, 1.5)
  const color = r.pick(['#5d9f96', '#6aa9a0', '#548f8f'])
  b.add(GEO.cyl, TRUNK, [0, 0.7 * h, 0], [0.32, 1.4 * h, 0.32])
  const tiers = r.chance(0.5) ? 3 : 4
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers
    const w = (2.9 - t * 2.0) * h
    const y = (1.9 + i * 1.25) * h
    const yaw = r.range(0, 1)
    b.add(GEO.cone, color, [0, y, 0], [w, 2.3 * h, w], [0, yaw, 0], 0.08)
    b.add(GEO.cone, '#fbfaff', [0, y + 0.42 * h, 0], [w * 0.74, 1.7 * h, w * 0.74], [0, yaw, 0], 0.025)
  }
}

/** A leafless birch with snow on its branches. */
export function bareTree(b: Builder, r: Rng) {
  const h = r.range(0.9, 1.4)
  b.add(GEO.cyl, '#e6dff0', [0, 1.7 * h, 0], [0.2, 3.4 * h, 0.2], [0, 0, r.range(-0.05, 0.05)])
  for (let i = 0; i < 5; i++) {
    const yaw = r.range(0, Math.PI * 2)
    const y = (1.8 + i * 0.4) * h
    const len = r.range(0.9, 1.6) * h
    b.push(0, y, 0, yaw)
    b.add(GEO.box, '#cfc6dc', [len * 0.42, len * 0.3, 0], [len, 0.07, 0.07], [0, 0, 0.62])
    b.add(GEO.box, '#fbfaff', [len * 0.44, len * 0.3 + 0.07, 0], [len * 0.7, 0.07, 0.11], [0, 0, 0.62], 0.02)
    b.pop()
  }
}

export function snowman(b: Builder, r: Rng) {
  const SNOW = '#fbfaff'
  b.add(GEO.ico1, SNOW, [0, 0.42, 0], [0.95, 0.9, 0.95], [0, 0, 0], 0.03)
  b.add(GEO.ico1, SNOW, [0, 1.08, 0], [0.7, 0.66, 0.7], [0, 0, 0], 0.03)
  b.add(GEO.ico1, SNOW, [0, 1.58, 0], [0.48, 0.46, 0.48], [0, 0, 0], 0.03)
  b.add(GEO.cone, '#f5a487', [0, 1.58, 0.3], [0.09, 0.3, 0.09], [Math.PI / 2, 0, 0])
  for (const s of [-1, 1]) {
    b.add(GEO.box, '#3b3560', [s * 0.1, 1.67, 0.21], [0.05, 0.05, 0.04])
    b.add(GEO.box, '#8a5a4a', [s * 0.6, 1.2, 0], [0.6, 0.04, 0.04], [0, 0, s * 0.5])
  }
  for (let i = 0; i < 3; i++) b.add(GEO.box, '#3b3560', [0, 0.9 + i * 0.17, 0.33 - i * 0.02], [0.05, 0.05, 0.04])
  const scarf = r.pick(['#f0627e', '#8f9fe0', '#ffd97a', '#7fd6c2'])
  b.add(GEO.cyl8, scarf, [0, 1.36, 0], [0.46, 0.1, 0.46])
  b.add(GEO.box, scarf, [0.16, 1.2, 0.2], [0.1, 0.3, 0.05], [0, 0, 0.2])
  if (r.chance(0.6)) {
    b.add(GEO.cyl8, '#3b3560', [0, 1.8, 0], [0.5, 0.04, 0.5])
    b.add(GEO.cyl8, '#3b3560', [0, 1.95, 0], [0.32, 0.3, 0.32])
  }
}

/** A smooth heap of snow, as the plough leaves at the roadside. */
export function snowDrift(b: Builder, r: Rng) {
  const w = r.range(1.2, 2.6)
  b.add(GEO.dodeca, r.pick(['#fbfaff', '#f1f1fb', '#e8ebf8']), [0, 0.05, 0], [w, r.range(0.4, 0.8), w * r.range(1, 1.8)], [0, r.range(0, 3), 0], 0.02)
}

// --- industrial area ---

/** A factory hall with a saw-tooth roof. The front, with doors and windows, faces -x. */
export function factory(b: Builder, r: Rng, w: number, len: number, h: number) {
  const wall = r.pick(['#cfd6e6', '#e3d5cc', '#bcc6da', '#d8e0d0', '#e6dccb'])
  b.add(GEO.box, wall, [0, h / 2, 0], [w, h, len], [0, 0, 0], 0.03)
  const teeth = Math.max(2, Math.floor(len / 6.5))
  for (let k = 0; k < teeth; k++) {
    const z = (k - (teeth - 1) / 2) * (len / teeth)
    b.add(GEO.prism, '#8f8aa8', [0, h + 0.85, z], [3.4, w, (len / teeth) * 1.12], [0, 0, Math.PI / 2], 0.04)
  }
  b.add(GEO.box, '#9db6ee', [-w / 2 - 0.03, h * 0.66, 0], [0.08, 1.5, len - 3], [0, 0, 0], 0.03)
  b.add(GEO.box, r.pick(['#f0627e', '#8f9fe0', '#ffd97a', '#7fd6c2']), [-w / 2 - 0.03, h - 0.5, 0], [0.08, 0.7, len], [0, 0, 0], 0)
  for (const z of [-len / 4, len / 4]) {
    b.add(GEO.box, '#6b6484', [-w / 2 - 0.04, 2.2, z], [0.1, 4.4, 5], [0, 0, 0], 0.02)
    for (let y = 0.6; y < 4.4; y += 0.8) b.add(GEO.box, '#5a5474', [-w / 2 - 0.09, y, z], [0.04, 0.08, 5], [0, 0, 0], 0)
  }
  // Ventilation on the roof and a loading ramp.
  b.add(GEO.cyl8, '#dcd9ee', [w * 0.25, h + 2.4, r.range(-len / 3, len / 3)], [1.3, 2.2, 1.3])
  b.add(GEO.box, '#cfc9dc', [-w / 2 - 1.6, 0.5, -len / 4], [3.2, 1, 6])
}

/** A tall striped chimney with a plume of smoke. */
export function chimney(b: Builder, r: Rng, h: number) {
  b.add(GEO.taper, '#e9e4f0', [0, h / 2, 0], [3.6, h, 3.6], [0, 0, 0], 0.03)
  for (const t of [0.7, 0.86]) b.add(GEO.cyl8, '#f0627e', [0, h * t, 0], [2.75 - t, h * 0.07, 2.75 - t], [0, 0, 0], 0.02)
  const lean = r.range(0.5, 1.6)
  for (let i = 0; i < 5; i++) {
    const s = 3 + i * 1.5
    b.add(GEO.ico1, i % 2 ? '#f3eefa' : '#e4dff0', [lean * i * i * 0.5, h + 2 + i * 3.2, r.range(-0.6, 0.6)], [s, s * 0.8, s], [r.range(0, 3), r.range(0, 3), 0], 0.03)
  }
}

export function coolingTower(b: Builder) {
  b.add(GEO.taper, '#ece7f2', [0, 15, 0], [34, 30, 34], [0, 0, 0], 0.03)
  b.add(GEO.cyl8, '#dcd6e6', [0, 30.3, 0], [21, 0.8, 21])
  for (let i = 0; i < 4; i++) b.add(GEO.ico1, '#f7f3fb', [i * 3, 34 + i * 6, i * 1.5], [14 + i * 4, 9 + i * 2, 14 + i * 4], [i, i * 2, 0], 0.02)
}

/** A storage tank with a ladder. */
export function tank(b: Builder, r: Rng) {
  const d = r.range(5, 9)
  const h = r.range(5, 11)
  const color = r.pick(['#f3eefa', '#cfd6f6', '#c9e6dc', '#f6e3b8'])
  b.add(GEO.cyl8, color, [0, h / 2, 0], [d, h, d], [0, r.range(0, 1), 0], 0.03)
  b.add(GEO.cone, color, [0, h + 0.5, 0], [d, 1, d], [0, 0, 0], 0.03)
  b.add(GEO.cyl8, '#8f9fe0', [0, h * 0.75, 0], [d * 1.01, 0.5, d * 1.01])
  b.add(GEO.box, '#6b6484', [-d / 2 - 0.1, h / 2, 0], [0.12, h, 0.6])
  b.add(GEO.cyl8, '#8f8aa8', [0, 0.6, d / 2 + 1.2], [0.6, 4, 0.6], [Math.PI / 2, 0, 0])
}

/** A stack of shipping containers. */
export function containers(b: Builder, r: Rng) {
  const colors = ['#f0627e', '#8f9fe0', '#ffd97a', '#7fd6c2', '#f5a487', '#6fb1f0', '#cbc5e8']
  for (let row = 0; row < 2; row++) {
    const high = 1 + Math.floor(r.next() * 3)
    for (let k = 0; k < high; k++) {
      const c = r.pick(colors)
      b.add(GEO.box, c, [row * 2.7, 1.3 + k * 2.62, r.range(-0.3, 0.3)], [2.5, 2.6, 6.1], [0, 0, 0], 0.03)
      b.add(GEO.box, '#4a4468', [row * 2.7, 1.3 + k * 2.62, -3.06], [2.1, 2.2, 0.05], [0, 0, 0], 0)
    }
  }
}

/** Tall wire fence running along -z. */
export function meshFence(b: Builder, length: number) {
  for (let z = 0; z <= length; z += 4) b.add(GEO.box, '#8f8aa8', [0, 1.05, -z], [0.09, 2.1, 0.09], [0, 0, 0], 0)
  for (const y of [0.25, 0.85, 1.45, 2.05]) b.add(GEO.box, '#a9a4c0', [0, y, -length / 2], [0.03, 0.04, length], [0, 0, 0], 0)
}

/** Pipes carried over the road on a gantry. `span` is the gap between the two towers. */
export function pipeBridge(b: Builder, span: number) {
  for (const s of [-1, 1]) {
    for (const z of [-0.8, 0.8]) b.add(GEO.box, '#8f8aa8', [s * (span / 2), 3.9, z], [0.25, 7.8, 0.25])
    b.add(GEO.box, '#8f8aa8', [s * (span / 2), 7.5, 0], [0.3, 0.25, 2])
    b.add(GEO.box, '#8f8aa8', [s * (span / 2), 3.9, 0], [0.12, 0.12, 2.4], [0.9, 0, 0])
  }
  b.add(GEO.box, '#8f8aa8', [0, 7.35, 0], [span, 0.2, 1.9])
  const pipes: [number, string, number][] = [[-0.6, '#f0627e', 0.5], [0, '#dcd9ee', 0.38], [0.55, '#ffd97a', 0.3]]
  for (const [z, color, d] of pipes) b.add(GEO.cyl8, color, [0, 7.5 + d / 2, z], [d, span + 6, d], [0, 0, Math.PI / 2], 0.02)
}

// --- airport ---

/** A parked airliner standing on its wheels, nose towards -z. About 30 m long. */
export function airliner(b: Builder, r: Rng) {
  const livery = r.pick(['#f0627e', '#8f9fe0', '#7fd6c2', '#ffd97a', '#f5a487'])
  const y = 3.3
  b.add(GEO.cyl8, '#f7f3fb', [0, y, 0], [3.2, 26, 3.2], [Math.PI / 2, 0, 0], 0.02)
  b.add(GEO.cone, '#f7f3fb', [0, y, -15.2], [3.2, 4.6, 3.2], [-Math.PI / 2, 0, 0], 0.02)
  b.add(GEO.cone, '#f7f3fb', [0, y + 0.4, 15.4], [3, 5.2, 3], [Math.PI / 2, 0, 0], 0.02)
  b.add(GEO.box, '#3b3560', [0, y + 0.75, -14.2], [2.2, 0.6, 1.6], [0.5, 0, 0], 0)
  b.add(GEO.box, livery, [0, y + 0.3, 0], [3.26, 0.35, 24], [0, 0, 0], 0)
  for (const s of [-1, 1]) {
    b.add(GEO.box, '#dcd9ee', [s * 8.2, y - 0.6, 1.6], [14, 0.4, 4.6], [0, -s * 0.38, s * 0.06], 0.02)
    b.add(GEO.cyl8, livery, [s * 5.6, y - 1.7, -0.4], [1.5, 3.6, 1.5], [Math.PI / 2, 0, 0], 0.02)
    b.add(GEO.box, '#dcd9ee', [s * 3.4, y + 0.6, 15.4], [5.4, 0.3, 2.6], [0, -s * 0.35, 0], 0.02)
    b.add(GEO.box, '#6b6484', [s * 2.6, 1.2, 1.5], [0.3, 2.4, 0.3])
    b.add(GEO.cyl8, '#3b3560', [s * 2.6, 0.55, 1.5], [1.1, 0.9, 1.1], [0, 0, Math.PI / 2])
  }
  b.add(GEO.box, livery, [0, y + 3.6, 15.6], [0.4, 5.6, 3.6], [-0.4, 0, 0], 0.02)
  b.add(GEO.box, '#6b6484', [0, 1.2, -11.5], [0.25, 2.4, 0.25])
  b.add(GEO.cyl8, '#3b3560', [0, 0.45, -11.5], [0.9, 0.6, 0.9], [0, 0, Math.PI / 2])
}

/** Terminal building running along z; the glass front faces -x. */
export function terminal(b: Builder, r: Rng, len: number) {
  b.add(GEO.box, '#f3eefa', [0, 5, 0], [18, 10, len], [0, 0, 0], 0.02)
  b.add(GEO.box, '#9db6ee', [-9.04, 5.4, 0], [0.1, 7.6, len - 1], [0, 0, 0], 0.04)
  for (let z = -len / 2 + 2; z < len / 2; z += 4) b.add(GEO.box, '#f7f3fb', [-9.1, 5.4, z], [0.14, 7.8, 0.3], [0, 0, 0], 0)
  // A wing-like roof that overhangs the front.
  b.add(GEO.box, '#dcd9ee', [-1.5, 10.6, 0], [24, 0.6, len], [0, 0, -0.07], 0.02)
  b.add(GEO.box, r.pick(['#f0627e', '#8f9fe0', '#7fd6c2']), [-9.2, 9.6, 0], [0.12, 0.7, len * 0.4], [0, 0, 0], 0)
}

/** Jet bridge reaching out along -x from a terminal. */
export function jetBridge(b: Builder, length: number) {
  b.add(GEO.box, '#dcd9ee', [-length / 2, 4.4, 0], [length, 2.4, 2.6], [0, 0, 0], 0.02)
  b.add(GEO.box, '#9db6ee', [-length / 2, 4.6, 1.32], [length - 1, 0.8, 0.05], [0, 0, 0], 0)
  b.add(GEO.box, '#8f8aa8', [-length + 1.5, 1.6, 0], [0.6, 3.2, 0.6])
  b.add(GEO.box, '#6b6484', [-length - 0.6, 4.4, 0], [1.6, 2.8, 3])
}

export function controlTower(b: Builder) {
  b.add(GEO.taper, '#f3eefa', [0, 12, 0], [6, 24, 6], [0, 0, 0], 0.02)
  b.add(GEO.cyl8, '#dcd9ee', [0, 24.4, 0], [8.5, 1, 8.5])
  b.add(GEO.cyl8, '#9db6ee', [0, 26.4, 0], [7.6, 3.2, 7.6], [0, 0, 0], 0.04)
  b.add(GEO.cyl8, '#6b6484', [0, 28.3, 0], [8.8, 0.7, 8.8])
  b.add(GEO.box, '#f0627e', [0, 31, 0], [0.2, 5, 0.2])
  b.add(GEO.box, '#dcd9ee', [1.5, 29.4, 0], [2.6, 1.4, 0.25], [0, 0.6, 0.3])
}

/** Arched hangar with its big door facing -x. */
export function hangar(b: Builder, r: Rng) {
  const color = r.pick(['#cfd6e6', '#e3d5cc', '#d8e0d0'])
  b.add(GEO.box, color, [0, 4.5, 0], [22, 9, 26], [0, 0, 0], 0.03)
  b.add(GEO.cyl8, '#8f8aa8', [0, 9, 0], [26, 22, 8], [0, 0, Math.PI / 2], 0.03)
  b.add(GEO.box, '#6b6484', [-11.05, 4, 0], [0.12, 8, 20], [0, 0, 0], 0.02)
  for (let z = -8; z <= 8; z += 4) b.add(GEO.box, '#5a5474', [-11.12, 4, z], [0.05, 8, 0.15], [0, 0, 0], 0)
}

export function windsock(b: Builder) {
  b.add(GEO.box, '#dcd9ee', [0, 3, 0], [0.14, 6, 0.14])
  b.add(GEO.cone, '#f5a487', [0, 5.7, 1.3], [0.9, 2.6, 0.9], [-Math.PI / 2 + 0.15, 0, 0], 0.02)
  b.add(GEO.cyl8, '#fdf4e6', [0, 5.82, 0.6], [0.75, 0.5, 0.75], [Math.PI / 2 + 0.15, 0, 0], 0)
}

/** A tug pulling a train of baggage carts along -z. */
export function baggageCarts(b: Builder, r: Rng) {
  b.add(GEO.box, '#ffd97a', [0, 0.7, 0], [1.4, 0.9, 2.2])
  b.add(GEO.box, '#3b3560', [0, 1.35, 0.3], [1.2, 0.5, 1])
  for (let k = 1; k <= 3; k++) {
    b.add(GEO.box, '#8f8aa8', [0, 0.45, k * 2.6], [1.5, 0.2, 2.2])
    for (let n = 0; n < 4; n++) {
      b.add(GEO.box, r.pick(['#f0627e', '#8f9fe0', '#7fd6c2', '#4a4468', '#f5a487']), [r.range(-0.4, 0.4), 0.8 + (n > 1 ? 0.45 : 0), k * 2.6 + (n % 2 ? 0.5 : -0.5)], [0.6, 0.45, 0.8], [0, r.range(-0.3, 0.3), 0])
    }
  }
}

// --- swamp ---

/** A dead, leaning tree with a few bare branches. */
export function deadTree(b: Builder, r: Rng, color = '#9a8c88') {
  const h = r.range(3, 7)
  const lean = r.range(-0.18, 0.18)
  b.add(GEO.taper, color, [Math.sin(-lean) * h * 0.5, h / 2 - 0.3, 0], [0.5, h, 0.5], [0, 0, lean], 0.06)
  for (let i = 0; i < 4; i++) {
    const yaw = r.range(0, Math.PI * 2)
    const y = h * r.range(0.45, 0.95)
    const len = r.range(0.8, 2)
    b.push(Math.sin(-lean) * y, y, 0, yaw)
    b.add(GEO.box, color, [len * 0.4, len * 0.32, 0], [len, 0.1, 0.1], [0, 0, 0.7], 0.06)
    b.pop()
  }
}

/** A swamp tree: flared roots, a broad dark crown and curtains of moss. */
export function swampTree(b: Builder, r: Rng) {
  const h = r.range(4, 7)
  b.add(GEO.taper, '#8f7f78', [0, h / 2 - 0.3, 0], [0.9, h, 0.9], [0, 0, r.range(-0.08, 0.08)], 0.06)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + r.range(-0.3, 0.3)
    b.add(GEO.box, '#8f7f78', [Math.cos(a) * 0.7, 0.3, Math.sin(a) * 0.7], [1.5, 0.18, 0.2], [0, -a, -0.5], 0.06)
  }
  const crown = r.pick(['#6f9f7a', '#7fae82', '#5f8f74'])
  for (let i = 0; i < 4; i++) {
    const x = r.range(-1.6, 1.6)
    const z = r.range(-1.6, 1.6)
    const s = r.range(2.8, 4.4)
    b.add(GEO.ico, crown, [x, h + r.range(-0.3, 0.8), z], [s, s * 0.55, s], [0, r.range(0, 3), 0], 0.08)
    for (let k = 0; k < 2; k++) {
      const len = r.range(1, 2.6)
      b.add(GEO.box, '#a9c49a', [x + r.range(-1.2, 1.2), h - 0.4 - len / 2, z + r.range(-1.2, 1.2)], [0.12, len, 0.12], [0, 0, 0], 0.05)
    }
  }
}

/** A handful of lily pads floating at the origin's height. */
export function lilyPads(b: Builder, r: Rng) {
  const n = 2 + Math.floor(r.next() * 4)
  for (let i = 0; i < n; i++) {
    const x = r.range(-1.6, 1.6)
    const z = r.range(-1.6, 1.6)
    const s = r.range(0.5, 1)
    b.add(GEO.cyl8, r.pick(['#8fd08a', '#7fc47f', '#a3d98f']), [x, 0, z], [s, 0.04, s], [0, r.range(0, 3), 0], 0.04)
    if (r.chance(0.25)) b.add(GEO.cone, '#f7b9d0', [x, 0.12, z], [0.28, 0.24, 0.28], [Math.PI, 0, 0])
  }
}

/** A fisherman's shack on stilts with a short jetty. */
export function shack(b: Builder, r: Rng) {
  for (const x of [-1.6, 1.6]) for (const z of [-1.4, 1.4]) b.add(GEO.box, '#8f7f78', [x, 0.6, z], [0.2, 2.6, 0.2])
  b.add(GEO.box, WOOD_DARK, [0, 1.75, 0], [4.2, 0.2, 3.6])
  b.add(GEO.box, WOOD, [0.3, 3, 0], [3, 2.3, 2.8], [0, 0, 0], 0.05)
  b.add(GEO.box, '#8a9a78', [0.3, 4.35, 0], [3.8, 0.2, 3.5], [0, 0, 0.12])
  b.add(GEO.box, '#4a4468', [-1.22, 2.8, 0.3], [0.06, 1.7, 0.8])
  b.add(GEO.box, '#fff3c4', [0.3, 3.2, -1.42], [0.9, 0.7, 0.06])
  b.add(GEO.box, WOOD_DARK, [-4, 1.55, 0.6], [4, 0.14, 1.1], [0, 0, r.range(-0.03, 0.03)])
  for (const x of [-5.6, -3.4]) b.add(GEO.box, '#8f7f78', [x, 0.5, 1.1], [0.16, 2.2, 0.16])
}

export function stump(b: Builder, r: Rng) {
  const s = r.range(0.5, 1)
  b.add(GEO.taper, '#9a8478', [0, 0.25 * s, 0], [s, 0.9 * s, s], [0, r.range(0, 3), 0], 0.06)
  b.add(GEO.cyl, '#e6cfb4', [0, 0.71 * s, 0], [s * 0.58, 0.03, s * 0.58])
}

// --- the moon ---

const MOON = ['#c9c9d6', '#bdbdcc', '#d6d6e0', '#b2b2c2']

/** A crater: a ring of raised rim around a darker floor. */
export function crater(b: Builder, r: Rng, size: number) {
  b.add(GEO.cyl8, '#a2a2b4', [0, 0.06, 0], [size * 1.9, 0.1, size * 1.9], [0, r.range(0, 1), 0], 0.03)
  const lumps = Math.max(8, Math.floor(size * 3))
  for (let i = 0; i < lumps; i++) {
    const a = (i / lumps) * Math.PI * 2
    const s = size * r.range(0.45, 0.75)
    b.add(GEO.dodeca, r.pick(MOON), [Math.cos(a) * size, 0, Math.sin(a) * size], [s, size * r.range(0.16, 0.3), s], [0, r.range(0, 3), 0], 0.04)
  }
}

export function moonRock(b: Builder, r: Rng, size: number) {
  b.add(GEO.dodeca, r.pick(MOON), [0, size * 0.25, 0], [size, size * r.range(0.5, 0.9), size * r.range(0.7, 1.2)], [r.range(0, 3), r.range(0, 3), 0], 0.06)
}

/** Lunar lander with a flag planted beside it. */
export function lander(b: Builder) {
  const GOLD = '#f2c96a'
  b.add(GEO.cyl8, GOLD, [0, 1.6, 0], [3.2, 1.4, 3.2], [0, 0.4, 0], 0.06)
  b.add(GEO.dodeca, '#dcd9ee', [0, 3, 0], [2.6, 2.2, 2.6], [0, 0.3, 0], 0.04)
  b.add(GEO.box, '#3b3560', [-1.1, 3.1, 0], [0.4, 0.6, 0.7])
  b.add(GEO.cone, '#6b6484', [0, 0.7, 0], [1.4, 0.9, 1.4])
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78
    b.add(GEO.box, '#dcd9ee', [Math.cos(a) * 1.9, 0.9, Math.sin(a) * 1.9], [0.1, 2.3, 0.1], [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6])
    b.add(GEO.cyl8, GOLD, [Math.cos(a) * 2.5, 0.06, Math.sin(a) * 2.5], [0.7, 0.12, 0.7])
  }
  b.add(GEO.cone, '#dcd9ee', [0.9, 4.5, 0.6], [1.2, 0.5, 1.2], [0.5, 0, -0.4])
  b.add(GEO.box, '#dcd9ee', [-4, 1.3, 1.5], [0.06, 2.6, 0.06])
  b.add(GEO.box, '#f0627e', [-3.4, 2.25, 1.5], [1.2, 0.7, 0.04])
  b.add(GEO.box, '#fdf4e6', [-3.4, 2.25, 1.5], [1.21, 0.2, 0.05], [0, 0, 0], 0)
}

export function rover(b: Builder) {
  b.add(GEO.box, '#dcd9ee', [0, 0.75, 0], [1.6, 0.25, 2.8])
  for (const x of [-0.95, 0.95]) for (const z of [-1, 1]) b.add(GEO.cyl8, '#6b6484', [x, 0.42, z], [0.84, 0.36, 0.84], [0, 0, Math.PI / 2])
  for (const x of [-0.4, 0.4]) b.add(GEO.box, '#f2c96a', [x, 1.15, 0.4], [0.55, 0.6, 0.55])
  b.add(GEO.box, '#dcd9ee', [0, 1.5, -1.2], [0.06, 1.3, 0.06])
  b.add(GEO.cone, '#f7f3fb', [0, 2.3, -1.2], [1.1, 0.4, 1.1], [0.6, 0, 0])
  b.add(GEO.box, '#8f9fe0', [0, 1.1, 1.3], [1.5, 0.05, 0.8], [0.3, 0, 0])
}

/** An astronaut waving at the passing cyclist; faces -x. */
export function astronaut(b: Builder) {
  const SUIT = '#f7f3fb'
  for (const z of [-0.2, 0.2]) b.add(GEO.box, SUIT, [0, 0.45, z], [0.32, 0.9, 0.3])
  b.add(GEO.box, SUIT, [0, 1.3, 0], [0.5, 0.85, 0.8], [0, 0, 0], 0.02)
  b.add(GEO.box, '#dcd9ee', [0.36, 1.35, 0], [0.3, 0.8, 0.6])
  b.add(GEO.ico1, SUIT, [0, 2.05, 0], [0.7, 0.7, 0.7], [0, 0, 0], 0.02)
  b.add(GEO.box, '#f2c96a', [-0.3, 2.07, 0], [0.12, 0.36, 0.46], [0, 0, 0], 0)
  b.add(GEO.box, SUIT, [0, 1.25, -0.55], [0.26, 0.75, 0.26], [0.2, 0, 0])
  b.add(GEO.box, SUIT, [0, 1.95, 0.6], [0.26, 0.8, 0.26], [-0.5, 0, 0])
  b.add(GEO.box, '#f0627e', [0, 1.62, 0], [0.52, 0.08, 0.82], [0, 0, 0], 0)
}

/** A small base: domes joined by a tube, with solar panels. */
export function moonBase(b: Builder, r: Rng) {
  for (const [x, s] of [[0, 9], [10, 6.5]] as const) {
    b.add(GEO.ico1, '#f3eefa', [x, 0, 0], [s, s * 0.9, s], [0, r.range(0, 3), 0], 0.03)
    b.add(GEO.box, '#9db6ee', [x - s * 0.44, s * 0.16, 0], [0.4, s * 0.16, s * 0.3], [0, 0, 0.25], 0)
  }
  b.add(GEO.cyl8, '#dcd9ee', [5, 1, 0], [1.8, 6, 1.8], [0, 0, Math.PI / 2])
  for (let k = 0; k < 3; k++) {
    b.add(GEO.box, '#8f8aa8', [-3 + k * 5, 1.2, 8], [0.15, 2.4, 0.15])
    b.add(GEO.box, '#6f86e8', [-3 + k * 5, 2.6, 8], [3.6, 0.1, 2.2], [0.5, 0, 0], 0.04)
  }
  b.add(GEO.box, '#dcd9ee', [10, 6, 0], [0.12, 6, 0.12])
  b.add(GEO.box, '#f0627e', [10, 9, 0], [0.3, 0.3, 0.3], [0, 0, 0], 0)
}

// --- wasteland ---

const CONCRETE = ['#b9aeb0', '#a89c9c', '#c6b9b4', '#9c9096']
const RUST = ['#b9694f', '#a9583f', '#c97a55', '#8f5a4a']

/** What is left of a building: broken walls of uneven height around a heap of rubble. Front faces -x. */
export function ruin(b: Builder, r: Rng, w: number, len: number, h: number) {
  const color = r.pick(CONCRETE)
  const wall = (x: number, z: number, along: 'x' | 'z', length: number) => {
    const pieces = Math.max(2, Math.floor(length / 3))
    for (let k = 0; k < pieces; k++) {
      const ph = h * r.range(0.15, 1)
      const o = (k - (pieces - 1) / 2) * (length / pieces)
      const size: [number, number, number] = along === 'z' ? [0.5, ph, length / pieces] : [length / pieces, ph, 0.5]
      b.add(GEO.box, color, [x + (along === 'x' ? o : 0), ph / 2, z + (along === 'z' ? o : 0)], size, [0, 0, r.range(-0.03, 0.03)], 0.05)
      // Empty window openings.
      for (let y = 2; y < ph - 1.2; y += 3) {
        const hole: [number, number, number] = along === 'z' ? [0.56, 1.5, 1.1] : [1.1, 1.5, 0.56]
        b.add(GEO.box, '#4a4050', [x + (along === 'x' ? o : 0), y, z + (along === 'z' ? o : 0)], hole, [0, 0, 0], 0)
      }
    }
  }
  wall(-w / 2, 0, 'z', len)
  wall(w / 2, 0, 'z', len)
  wall(0, -len / 2, 'x', w)
  wall(0, len / 2, 'x', w)
  if (h > 9) b.add(GEO.box, color, [r.range(-1, 1), h * 0.45, r.range(-1, 1)], [w * 0.8, 0.4, len * 0.6], [0, 0, r.range(-0.3, 0.3)], 0.05)
  for (let n = 0; n < 7; n++) {
    const s = r.range(0.8, 2.4)
    b.add(GEO.dodeca, r.pick(CONCRETE), [r.range(-w / 2 - 2, w / 2), s * 0.2, r.range(-len / 2, len / 2)], [s, s * 0.6, s], [r.range(0, 3), r.range(0, 3), 0], 0.06)
  }
  b.add(GEO.box, '#8f5a4a', [-w / 2 - 0.6, h * 0.3, r.range(-len / 3, len / 3)], [0.08, h * 0.5, 0.08], [0.2, 0, 0.3])
}

/** A burnt-out, rusting car, nose towards -z. */
export function wreck(b: Builder, r: Rng) {
  const c = r.pick(RUST)
  const tilt = r.range(-0.12, 0.12)
  b.add(GEO.box, c, [0, 0.55, 0], [1.8, 0.7, 4.2], [0, 0, tilt], 0.07)
  b.add(GEO.box, c, [0, 1.15, 0.3], [1.6, 0.6, 2], [0, 0, tilt], 0.07)
  b.add(GEO.box, '#3b3040', [0, 1.17, 0.3], [1.64, 0.4, 1.7], [0, 0, tilt], 0)
  b.add(GEO.box, c, [0.2, 0.95, -1.6], [1.7, 0.08, 1.3], [-0.5, 0, tilt], 0.07)
  for (const [x, z] of [[-0.95, -1.3], [0.95, 1.3]] as const) b.add(GEO.cyl8, '#3b3040', [x, 0.3, z], [0.62, 0.3, 0.62], [0, 0, Math.PI / 2])
}

export function rubble(b: Builder, r: Rng) {
  for (let n = 0; n < 5; n++) {
    const s = r.range(0.4, 1.5)
    b.add(r.chance(0.5) ? GEO.dodeca : GEO.box, r.pick(CONCRETE), [r.range(-1.5, 1.5), s * 0.25, r.range(-1.5, 1.5)], [s, s * 0.6, s * r.range(0.6, 1.3)], [r.range(0, 0.6), r.range(0, 3), r.range(0, 0.6)], 0.06)
  }
  if (r.chance(0.4)) b.add(GEO.box, '#8f5a4a', [0, 0.9, 0], [0.07, 2, 0.07], [r.range(-0.6, 0.6), 0, r.range(-0.6, 0.6)])
}

/** A power pole that has given up, with its wire trailing on the ground. */
export function leaningPole(b: Builder, r: Rng) {
  const lean = r.range(0.2, 0.6) * (r.chance(0.5) ? 1 : -1)
  b.add(GEO.box, '#8f7f78', [-Math.sin(lean) * 3.2, 3.1, 0], [0.22, 6.8, 0.22], [0, 0, lean], 0.05)
  b.add(GEO.box, '#8f7f78', [-Math.sin(lean) * 6, 5.9, 0], [0.14, 0.14, 2.2], [0, 0, lean], 0.05)
  b.add(GEO.box, '#4a4050', [-Math.sin(lean) * 4, 0.06, 2.5], [0.05, 0.05, 6], [0, r.range(-0.5, 0.5), 0], 0)
}

export function barrel(b: Builder, r: Rng) {
  const tipped = r.chance(0.4)
  const rot: [number, number, number] = tipped ? [Math.PI / 2, r.range(0, 3), 0] : [0, 0, 0]
  const y = tipped ? 0.38 : 0.55
  b.add(GEO.cyl8, r.pick(RUST), [0, y, 0], [0.75, 1.1, 0.75], rot, 0.06)
  b.add(GEO.cyl8, '#bfe38f', [0, y, 0], [0.77, 0.25, 0.77], rot, 0)
  if (tipped) b.add(GEO.cyl8, '#bfe38f', [0.5, 0.03, 0.9], [1.6, 0.04, 1.2], [0, 0, 0], 0.03)
}

/** A torn, faded billboard. The face looks towards -x. */
export function billboard(b: Builder, r: Rng) {
  for (const z of [-2.6, 2.6]) b.add(GEO.box, '#8f5a4a', [0, 3.5, z], [0.25, 7, 0.25], [0, 0, r.range(-0.04, 0.04)])
  const fade = r.pick(['#e9c9b4', '#c9d0d8', '#e6dcb4'])
  b.add(GEO.box, fade, [-0.1, 6.2, -1.3], [0.15, 3.4, 4], [0, 0, 0], 0.05)
  b.add(GEO.box, fade, [-0.1, 6.6, 2.1], [0.15, 2.2, 2.2], [0.12, 0, 0], 0.05)
  b.add(GEO.box, r.pick(['#d98a7a', '#8aa6c9', '#d9c070']), [-0.2, 6.5, -1.3], [0.08, 1.2, 2.6], [0, 0, 0], 0.04)
  b.add(GEO.box, fade, [-0.3, 0.2, 2.6], [1.6, 0.1, 2], [0, 0.4, 0.1], 0.05)
}

/** A distant tower block, gutted and beginning to lean. */
export function brokenTower(b: Builder, r: Rng) {
  const w = r.range(12, 20)
  const h = r.range(28, 70)
  const lean = r.range(-0.07, 0.07)
  const color = r.pick(CONCRETE)
  b.add(GEO.box, color, [0, h / 2, 0], [w, h, w], [0, r.range(0, 1), lean], 0.05)
  for (let n = 0; n < 4; n++) {
    const ph = r.range(3, 12)
    b.add(GEO.box, color, [r.range(-w / 3, w / 3) - lean * h, h + ph / 2 - 1, r.range(-w / 3, w / 3)], [w * r.range(0.2, 0.4), ph, w * r.range(0.2, 0.4)], [0, 0, lean + r.range(-0.1, 0.1)], 0.05)
  }
  for (let y = 6; y < h - 4; y += 7) b.add(GEO.box, '#4a4050', [-lean * y, y, 0], [w * 1.02, 2.2, w * 0.7], [0, 0, lean], 0)
}
