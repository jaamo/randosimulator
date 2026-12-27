import * as THREE from 'three'
import { GEO, part } from './lowpoly'
import { addFlare } from './post'
import type { Perk } from './perks'
import { ALL_PERKS as PERKS } from './perks3'
import { ROAD_HALF, ROAD_X, RUNWAY, type Biome } from './road'

/** Something that shares the road for a while: an animal or a car. */
export interface Actor {
  group: THREE.Group
  /** Returns false when the actor is done and can be removed. */
  update(dt: number, scroll: number, riderSpeed: number): boolean
  kind: string
  /** Counts as traffic for the engine sound. */
  loud?: boolean
  /** Frees anything the actor created for itself, such as a texture. */
  dispose?: () => void
}

export interface Legged {
  group: THREE.Group
  legs: THREE.Group[]
  head: THREE.Group
  tail?: THREE.Object3D
}

export function leg(color: string, x: number, y: number, z: number, w: number, h: number): THREE.Group {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  g.add(part(GEO.box, color, [0, -h / 2, 0], [w, h, w]))
  return g
}

/** All animals are built facing -z (the way the rider travels) and turned by their actor. */
export function fox(): Legged {
  const group = new THREE.Group()
  const C = '#f59c5e'
  group.add(part(GEO.box, C, [0, 0.42, 0], [0.24, 0.24, 0.72]))
  group.add(part(GEO.box, '#fdf4e6', [0, 0.34, -0.1], [0.2, 0.1, 0.4]))
  const head = new THREE.Group()
  head.position.set(0, 0.52, -0.42)
  head.add(part(GEO.box, C, [0, 0, -0.06], [0.24, 0.2, 0.22]))
  head.add(part(GEO.cone4, '#fdf4e6', [0, -0.04, -0.24], [0.13, 0.2, 0.11], [-Math.PI / 2, 0, 0]))
  head.add(part(GEO.box, '#4a4468', [0, -0.03, -0.34], [0.04, 0.04, 0.04]))
  for (const s of [-1, 1]) head.add(part(GEO.cone4, '#4a4468', [s * 0.08, 0.16, -0.02], [0.09, 0.16, 0.07]))
  const tail = new THREE.Group()
  tail.position.set(0, 0.44, 0.34)
  tail.add(part(GEO.cone, C, [0, 0.04, 0.22], [0.2, 0.5, 0.2], [Math.PI / 2 - 0.2, 0, 0]))
  tail.add(part(GEO.cone, '#fdf4e6', [0, 0.1, 0.46], [0.11, 0.2, 0.11], [Math.PI / 2 - 0.2, 0, 0]))
  const legs = [
    leg('#4a4468', -0.08, 0.32, -0.27, 0.07, 0.32),
    leg('#4a4468', 0.08, 0.32, -0.27, 0.07, 0.32),
    leg('#4a4468', -0.08, 0.32, 0.27, 0.07, 0.32),
    leg('#4a4468', 0.08, 0.32, 0.27, 0.07, 0.32),
  ]
  group.add(head, tail, ...legs)
  return { group, legs, head, tail }
}

function squirrel(): Legged {
  const group = new THREE.Group()
  const C = '#e08a62'
  group.add(part(GEO.box, C, [0, 0.14, 0], [0.11, 0.12, 0.24], [0.2, 0, 0]))
  const head = new THREE.Group()
  head.position.set(0, 0.2, -0.15)
  head.add(part(GEO.box, C, [0, 0, 0], [0.1, 0.1, 0.12]))
  for (const s of [-1, 1]) head.add(part(GEO.cone4, C, [s * 0.035, 0.08, 0.02], [0.04, 0.08, 0.03]))
  const tail = new THREE.Group()
  tail.position.set(0, 0.16, 0.12)
  tail.add(part(GEO.ico, C, [0, 0.1, 0.07], [0.13, 0.22, 0.14]))
  tail.add(part(GEO.ico, '#f3b08c', [0, 0.25, 0.04], [0.12, 0.18, 0.12]))
  const legs = [
    leg(C, -0.04, 0.09, -0.08, 0.035, 0.09),
    leg(C, 0.04, 0.09, -0.08, 0.035, 0.09),
    leg(C, -0.04, 0.09, 0.09, 0.04, 0.09),
    leg(C, 0.04, 0.09, 0.09, 0.04, 0.09),
  ]
  group.add(head, tail, ...legs)
  group.scale.setScalar(1.5)
  return { group, legs, head, tail }
}

function moose(): Legged {
  const group = new THREE.Group()
  const C = '#94705f'
  const LIGHT = '#cdb8a8'
  group.add(part(GEO.box, C, [0, 1.75, 0.1], [0.75, 0.95, 2.0]))
  group.add(part(GEO.box, C, [0, 2.2, -0.55], [0.6, 0.4, 0.8]))
  group.add(part(GEO.box, C, [0, 1.9, -1.2], [0.4, 0.75, 0.7], [0.6, 0, 0]))
  const head = new THREE.Group()
  head.position.set(0, 2.25, -1.55)
  head.add(part(GEO.box, C, [0, 0, -0.3], [0.36, 0.42, 0.85], [0.25, 0, 0]))
  head.add(part(GEO.box, '#7c5c4f', [0, -0.16, -0.68], [0.4, 0.36, 0.34]))
  head.add(part(GEO.box, C, [0, -0.5, -0.2], [0.1, 0.4, 0.14]))
  for (const s of [-1, 1]) {
    head.add(part(GEO.cone4, C, [s * 0.2, 0.3, 0.02], [0.14, 0.3, 0.1], [0, 0, -s * 0.5]))
    head.add(part(GEO.box, '#eadfc6', [s * 0.55, 0.42, 0.05], [0.7, 0.07, 0.42], [0, s * 0.2, s * 0.35]))
    for (let i = 0; i < 4; i++) {
      head.add(part(GEO.cone4, '#eadfc6', [s * (0.55 + i * 0.13), 0.6 + i * 0.05, -0.12 + i * 0.08], [0.09, 0.32, 0.09], [0, 0, -s * 0.3]))
    }
  }
  const legs = [
    leg(LIGHT, -0.26, 1.35, -0.7, 0.17, 1.35),
    leg(LIGHT, 0.26, 1.35, -0.7, 0.17, 1.35),
    leg(LIGHT, -0.26, 1.35, 0.85, 0.17, 1.35),
    leg(LIGHT, 0.26, 1.35, 0.85, 0.17, 1.35),
  ]
  group.add(head, ...legs)
  return { group, legs, head }
}

export function bird(color: string): { group: THREE.Group; wings: THREE.Group[] } {
  const group = new THREE.Group()
  group.add(part(GEO.octa, color, [0, 0, 0], [0.22, 0.18, 0.7]))
  const wings = [-1, 1].map((s) => {
    const pivot = part(GEO.box, color, [s * 0.45, 0, 0], [0.9, 0.04, 0.34])
    const holder = new THREE.Group()
    holder.add(pivot)
    group.add(holder)
    return holder
  })
  return { group, wings }
}

/** Where an overtaking car drives while passing, and the centre of the rider's lane it returns to. */
export const PASS_X = ROAD_X - 0.9
export const LANE_X = ROAD_X + ROAD_HALF / 2

/** A spectator, facing -z, with arms that can be waved. */
export function person(): { group: THREE.Group; arms: THREE.Group[] } {
  const group = new THREE.Group()
  const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)]
  const jacket = pick(['#f0627e', '#ffd97a', '#6f86e8', '#7fd6c2', '#f5a487', '#b59ae6'])
  const trousers = pick(['#4a4468', '#6b6484', '#8f9fe0'])
  const skin = pick(['#ffd2b8', '#f2c0a0', '#c98a6a', '#8a5a4a'])
  for (const x of [-0.11, 0.11]) group.add(part(GEO.box, trousers, [x, 0.42, 0], [0.17, 0.84, 0.19]))
  group.add(part(GEO.box, jacket, [0, 1.16, 0], [0.48, 0.66, 0.28]))
  group.add(part(GEO.ico1, skin, [0, 1.68, 0], [0.32, 0.34, 0.32]))
  group.add(part(GEO.cyl8, pick(['#4a4468', '#f0627e', '#fdf4e6', '#8a5a4a']), [0, 1.83, 0.01], [0.34, 0.12, 0.34]))
  const arms = [-1, 1].map((s) => {
    const arm = new THREE.Group()
    arm.position.set(s * 0.3, 1.42, 0)
    arm.add(part(GEO.box, jacket, [0, 0.26, 0], [0.13, 0.56, 0.13]))
    arm.add(part(GEO.box, skin, [0, 0.58, 0], [0.12, 0.12, 0.12]))
    group.add(arm)
    return arm
  })
  group.scale.setScalar(0.95 + Math.random() * 0.15)
  return { group, arms }
}

/** A comic speech bubble that always faces the rider. */
export function speechBubble(text: string): { sprite: THREE.Sprite; dispose: () => void } {
  const canvas = document.createElement('canvas')
  const c = canvas.getContext('2d')!
  const font = "800 64px ui-rounded, 'Nunito', 'Segoe UI', system-ui, sans-serif"
  c.font = font
  const w = Math.ceil(c.measureText(text).width) + 90
  canvas.width = w
  canvas.height = 170
  c.font = font
  c.fillStyle = '#fffafc'
  c.strokeStyle = '#3b3560'
  c.lineWidth = 8
  c.lineJoin = 'round'
  c.beginPath()
  c.roundRect(6, 6, w - 12, 112, 44)
  c.fill()
  c.stroke()
  // Tail pointing down at the speaker.
  c.beginPath()
  c.moveTo(w / 2 - 26, 114)
  c.lineTo(w / 2 - 6, 162)
  c.lineTo(w / 2 + 30, 114)
  c.fill()
  c.stroke()
  c.fillRect(w / 2 - 22, 104, 48, 12)
  c.fillStyle = '#3b3560'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(text, w / 2, 64)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.SpriteMaterial({ map: texture, fog: false })
  const sprite = new THREE.Sprite(material)
  const height = 1.15
  sprite.scale.set((height * w) / 170, height, 1)
  return { sprite, dispose: () => (texture.dispose(), material.dispose()) }
}

interface DogBreed {
  coat: string
  accent: string
  /** Body length, body thickness and leg length, metres. */
  len: number
  girth: number
  leg: number
  ears: 'up' | 'floppy'
  tail: 'long' | 'curl' | 'stub'
  fluffy?: boolean
  spots?: boolean
}

const DOGS: DogBreed[] = [
  { coat: '#f3d9a4', accent: '#f3d9a4', len: 0.85, girth: 0.3, leg: 0.36, ears: 'floppy', tail: 'long' }, // labrador
  { coat: '#b9794f', accent: '#8a5a4a', len: 0.8, girth: 0.2, leg: 0.12, ears: 'floppy', tail: 'long' }, // dachshund
  { coat: '#f7f3fb', accent: '#f7f3fb', len: 0.85, girth: 0.28, leg: 0.4, ears: 'floppy', tail: 'long', spots: true }, // dalmatian
  { coat: '#9a98b4', accent: '#f7f3fb', len: 0.85, girth: 0.32, leg: 0.36, ears: 'up', tail: 'curl' }, // husky
  { coat: '#f7f3fb', accent: '#f7f3fb', len: 0.55, girth: 0.26, leg: 0.26, ears: 'floppy', tail: 'stub', fluffy: true }, // poodle
  { coat: '#f0a868', accent: '#fdf4e6', len: 0.6, girth: 0.26, leg: 0.12, ears: 'up', tail: 'stub' }, // corgi
  { coat: '#c99a6a', accent: '#4a4468', len: 0.95, girth: 0.32, leg: 0.42, ears: 'up', tail: 'long' }, // german shepherd
  { coat: '#4a4468', accent: '#4a4468', len: 0.4, girth: 0.2, leg: 0.16, ears: 'up', tail: 'curl' }, // small black terrier
]

function dog(breed: DogBreed): Legged {
  const group = new THREE.Group()
  const { coat, accent, len, girth, leg: legLen } = breed
  const top = legLen + girth
  group.add(part(GEO.box, coat, [0, legLen + girth / 2, 0], [girth * 0.9, girth, len]))
  if (accent !== coat) group.add(part(GEO.box, accent, [0, legLen + girth * 0.35, -len * 0.2], [girth * 0.92, girth * 0.7, len * 0.5]))
  if (breed.spots) {
    for (let i = 0; i < 7; i++) {
      const s = Math.random() < 0.5 ? -1 : 1
      group.add(part(GEO.box, '#4a4468', [s * girth * 0.45, legLen + girth * (0.25 + Math.random() * 0.6), (Math.random() - 0.5) * len * 0.8], [0.02, 0.07, 0.09]))
    }
  }
  const head = new THREE.Group()
  head.position.set(0, top + girth * 0.15, -len / 2 - girth * 0.1)
  const hs = girth * 0.85
  head.add(part(breed.fluffy ? GEO.ico1 : GEO.box, coat, [0, 0, 0], [hs * (breed.fluffy ? 1.3 : 1), hs * (breed.fluffy ? 1.3 : 1), hs]))
  head.add(part(GEO.box, accent, [0, -hs * 0.18, -hs * 0.7], [hs * 0.5, hs * 0.42, hs * 0.6]))
  head.add(part(GEO.box, '#3b3560', [0, -hs * 0.1, -hs * 1.02], [hs * 0.2, hs * 0.18, hs * 0.1]))
  for (const s of [-1, 1]) {
    if (breed.ears === 'up') head.add(part(GEO.cone4, breed.accent === coat ? coat : '#4a4468', [s * hs * 0.34, hs * 0.68, hs * 0.1], [hs * 0.34, hs * 0.55, hs * 0.22]))
    else head.add(part(GEO.box, breed.spots ? '#4a4468' : coat, [s * hs * 0.56, -hs * 0.1, hs * 0.05], [hs * 0.14, hs * 0.75, hs * 0.42], [0, 0, s * 0.2]))
  }
  const tail = new THREE.Group()
  tail.position.set(0, top - girth * 0.15, len / 2)
  if (breed.tail === 'long') tail.add(part(GEO.box, coat, [0, 0.14, 0.14], [0.06, 0.06, 0.4], [-0.8, 0, 0]))
  else if (breed.tail === 'curl') tail.add(part(GEO.ico, accent, [0, 0.12, 0.02], [0.16, 0.2, 0.16]))
  else tail.add(part(breed.fluffy ? GEO.ico : GEO.box, coat, [0, 0.05, 0.04], [0.1, 0.1, 0.1]))
  if (breed.fluffy) group.add(part(GEO.ico1, coat, [0, legLen + girth * 0.6, -len * 0.3], [girth * 1.25, girth * 1.2, girth * 1.2]))
  const lw = Math.min(0.09, girth * 0.3)
  const legs = [
    leg(coat, -girth * 0.28, legLen, -len * 0.36, lw, legLen),
    leg(coat, girth * 0.28, legLen, -len * 0.36, lw, legLen),
    leg(coat, -girth * 0.28, legLen, len * 0.36, lw, legLen),
    leg(coat, girth * 0.28, legLen, len * 0.36, lw, legLen),
  ]
  group.add(head, tail, ...legs)
  return { group, legs, head, tail }
}

/** A sitting cat, facing -z. */
function cat(): { group: THREE.Group; head: THREE.Group; tail: THREE.Group } {
  const group = new THREE.Group()
  const [coat, accent] = [
    ['#3b3560', '#3b3560'],
    ['#f0a868', '#fdf4e6'],
    ['#9a98b4', '#f7f3fb'],
    ['#f7f3fb', '#f7f3fb'],
    ['#4a4468', '#f7f3fb'],
  ][Math.floor(Math.random() * 5)]
  group.add(part(GEO.box, coat, [0, 0.17, 0.06], [0.2, 0.3, 0.24], [-0.25, 0, 0]))
  group.add(part(GEO.box, accent, [0, 0.15, -0.045], [0.14, 0.22, 0.06], [-0.25, 0, 0]))
  for (const s of [-1, 1]) group.add(part(GEO.box, accent, [s * 0.055, 0.09, -0.07], [0.05, 0.18, 0.05]))
  const head = new THREE.Group()
  head.position.set(0, 0.4, -0.04)
  head.add(part(GEO.box, coat, [0, 0, 0], [0.19, 0.16, 0.16]))
  head.add(part(GEO.box, accent, [0, -0.035, -0.085], [0.09, 0.06, 0.03]))
  for (const s of [-1, 1]) {
    head.add(part(GEO.cone4, coat, [s * 0.065, 0.11, 0.02], [0.08, 0.1, 0.05]))
    head.add(part(GEO.box, '#bfe38f', [s * 0.045, 0.02, -0.082], [0.03, 0.03, 0.01]))
  }
  const tail = new THREE.Group()
  tail.position.set(0, 0.05, 0.17)
  tail.add(part(GEO.box, coat, [0.14, 0, 0.02], [0.3, 0.05, 0.05]))
  group.add(head, tail)
  group.scale.setScalar(1.25)
  return { group, head, tail }
}

const hazeless = new Map<string, THREE.Material>()
/** Gives everything in `g` materials that the haze does not swallow, for things far off in the sky. */
function clearOfHaze(g: THREE.Group) {
  g.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || Array.isArray(m.material)) return
    let clear = hazeless.get(m.material.uuid)
    if (!clear) {
      clear = m.material.clone()
      ;(clear as THREE.MeshLambertMaterial).fog = false
      hazeless.set(m.material.uuid, clear)
    }
    m.material = clear
  })
}

function airplane(landing = false): THREE.Group {
  const group = new THREE.Group()
  const body = '#f7f3fb'
  group.add(part(GEO.cyl8, body, [0, 0, 0], [1.5, 13, 1.5], [Math.PI / 2, 0, 0]))
  group.add(part(GEO.cone, body, [0, 0, -7.6], [1.5, 2.4, 1.5], [-Math.PI / 2, 0, 0]))
  group.add(part(GEO.cone, body, [0, 0.2, 7.6], [1.4, 2.6, 1.4], [Math.PI / 2, 0, 0]))
  group.add(part(GEO.box, '#dcd9ee', [0, -0.2, 0.4], [15, 0.22, 2.4]))
  group.add(part(GEO.box, '#dcd9ee', [0, 0.3, 7.4], [5.5, 0.18, 1.5]))
  group.add(part(GEO.box, '#f0627e', [0, 1.5, 7.5], [0.2, 2.6, 1.8], [-0.3, 0, 0]))
  for (const s of [-1, 1]) group.add(part(GEO.cyl8, '#8f9fe0', [s * 3.6, -0.75, -0.2], [0.75, 1.9, 0.75], [Math.PI / 2, 0, 0]))
  if (landing) {
    // Wheels down, flaps out.
    for (const s of [-1, 1]) {
      group.add(part(GEO.box, '#6b6484', [s * 1.6, -1.1, 0.8], [0.14, 1.3, 0.14]))
      group.add(part(GEO.cyl8, '#3b3560', [s * 1.6, -1.65, 0.8], [0.6, 0.5, 0.6], [0, 0, Math.PI / 2]))
      group.add(part(GEO.box, '#dcd9ee', [s * 4.6, -0.42, 1.75], [5.4, 0.12, 0.9], [0.5, 0, 0]))
      group.add(part(GEO.box, '#fff6cf', [s * 1.0, -0.5, -5.2], [0.2, 0.2, 0.2], [0, 0, 0], '#fff0b0'))
      addFlare(group, { x: s * 1.0, y: -0.5, z: -5.32 }, LANDING_FLARE)
    }
    group.add(part(GEO.box, '#6b6484', [0, -1.1, -5.6], [0.12, 1.3, 0.12]))
    group.add(part(GEO.cyl8, '#3b3560', [0, -1.65, -5.6], [0.5, 0.36, 0.5], [0, 0, Math.PI / 2]))
    return group
  }
  // Contrails.
  const trail = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 })
  for (const s of [-1, 1]) {
    const line = new THREE.Mesh(GEO.box, trail)
    line.position.set(s * 3.6, -0.6, 62)
    line.scale.set(0.5, 0.3, 120)
    group.add(line)
  }
  return group
}

const wheelGeo = new THREE.TorusGeometry(0.33, 0.025, 5, 16)

/** A touring bike with bags, facing -z, leaning on its stand. */
/** A box tube of thickness `w` running between two points. */
export function tube(color: string, a: [number, number, number], b: [number, number, number], w = 0.04): THREE.Mesh {
  const from = new THREE.Vector3(...a)
  const dir = new THREE.Vector3(...b).sub(from)
  const m = part(GEO.box, color, [0, 0, 0], [w, w, dir.length()])
  m.position.copy(from).addScaledVector(dir, 0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize())
  return m
}

/** A touring bike, front towards -z, parked on its kickstand: tilt it upright (rotation.z = 0) to ride it. */
export function tourBike(color: string, bags = true): THREE.Group {
  const group = new THREE.Group()
  const DARK = '#4a4468'
  const BAG = '#f5a487'
  // Joints of a diamond frame in the bike's own plane (x = 0): [y, z].
  const REAR = [0.35, 0.5]
  const FRONT = [0.35, -0.5]
  const BB = [0.3, 0.06]
  const SEAT = [0.76, 0.2]
  const HEAD_TOP = [0.8, -0.38]
  const HEAD_LOW = [0.64, -0.34]
  const at = ([y, z]: number[], x = 0): [number, number, number] => [x, y, z]
  for (const axle of [REAR, FRONT]) {
    const wheel = new THREE.Mesh(wheelGeo, part(GEO.box, DARK, [0, 0, 0], [1, 1, 1]).material)
    wheel.position.set(0, axle[0], axle[1])
    wheel.rotation.y = Math.PI / 2
    group.add(wheel)
    group.add(part(GEO.cyl8, '#cfc9dc', at(axle), [0.05, 0.1, 0.05], [0, 0, Math.PI / 2]))
  }
  group.add(
    tube(color, at(SEAT), at(HEAD_TOP)),
    tube(color, at(BB), at(HEAD_LOW), 0.045),
    tube(color, at(BB), at(SEAT)),
    tube(color, at(HEAD_LOW), at(HEAD_TOP), 0.05),
    tube(color, at(HEAD_LOW), at(FRONT), 0.035),
  )
  for (const s of [-1, 1]) {
    group.add(tube(color, at(BB, s * 0.03), at(REAR, s * 0.05), 0.03), tube(color, at(SEAT, s * 0.02), at(REAR, s * 0.05), 0.03))
  }
  // Seatpost and saddle; stem and a flat bar.
  group.add(tube('#cfc9dc', at(SEAT), [0, 0.88, 0.25], 0.03), part(GEO.box, DARK, [0, 0.9, 0.23], [0.1, 0.04, 0.24]))
  group.add(tube(DARK, at(HEAD_TOP), [0, 0.86, -0.46], 0.035), part(GEO.box, DARK, [0, 0.86, -0.47], [0.44, 0.03, 0.03]))
  // Crank, a bag on the bars, a rack with panniers over the rear wheel.
  group.add(part(GEO.cyl8, '#cfc9dc', at(BB), [0.18, 0.03, 0.18], [0, 0, Math.PI / 2]))
  if (bags) {
    group.add(part(GEO.box, BAG, [0, 0.74, -0.58], [0.24, 0.17, 0.14]))
    group.add(part(GEO.box, DARK, [0, 0.74, 0.48], [0.14, 0.02, 0.4]), tube(DARK, at(SEAT), [0, 0.74, 0.3], 0.02))
    for (const s of [-1, 1]) group.add(part(GEO.box, BAG, [s * 0.12, 0.56, 0.5], [0.1, 0.3, 0.32]))
  }
  // Kickstand down to the ground on the left; the bike leans onto it.
  const LEAN = 0.2
  const footX = -0.22
  const stand = tube('#cfc9dc', at(BB, -0.03), [footX, Math.tan(LEAN) * -footX, 0.16], 0.025)
  stand.name = 'kickstand'
  group.add(stand)
  group.rotation.z = LEAN
  return group
}

const CAR_COLORS = ['#f08aa0', '#8f9fe0', '#ffd97a', '#7fd6c2', '#f7f3fb', '#f5a487', '#b59ae6']

/** Car lights flare at night: white ahead, red behind, each only from the side it shines to. */
const HEAD_FLARE = { color: new THREE.Color('#fff1d0'), strength: 1, range: 70, night: true, facing: new THREE.Vector3(0, 0, -1) }
const TAIL_FLARE = { color: new THREE.Color('#ff3a4a'), strength: 0.45, range: 45, night: true, facing: new THREE.Vector3(0, 0, 1) }
/** Landing lights are on whatever the time of day. */
const LANDING_FLARE = { color: new THREE.Color('#fff4d8'), strength: 0.8, range: 220 }

function car(headlight: THREE.MeshLambertMaterial, taillight: THREE.MeshLambertMaterial): THREE.Group {
  const group = new THREE.Group()
  const color = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)]
  const van = Math.random() < 0.3
  const len = van ? 4.9 : 4.2
  group.add(part(GEO.box, color, [0, 0.62, 0], [1.8, 0.62, len]))
  if (van) {
    group.add(part(GEO.box, color, [0, 1.42, 0.35], [1.76, 1.0, len - 1.0]))
    group.add(part(GEO.box, '#dfe8ff', [0, 1.42, -len / 2 + 0.62], [1.6, 0.7, 0.3], [0.35, 0, 0]))
  } else {
    group.add(part(GEO.box, '#dfe8ff', [0, 1.18, 0.15], [1.6, 0.52, 2.2]))
    group.add(part(GEO.box, color, [0, 1.46, 0.15], [1.64, 0.08, 2.0]))
    for (const z of [-0.95, 1.25]) group.add(part(GEO.box, color, [0, 1.18, z], [1.62, 0.52, 0.12], [z < 0 ? 0.5 : -0.4, 0, 0]))
  }
  for (const s of [-1, 1]) {
    for (const z of [-len * 0.3, len * 0.3]) {
      group.add(part(GEO.cyl8, '#4a4468', [s * 0.86, 0.34, z], [0.68, 0.24, 0.68], [0, 0, Math.PI / 2]))
    }
    const lamp = new THREE.Mesh(GEO.box, headlight)
    lamp.position.set(s * 0.62, 0.7, -len / 2 - 0.01)
    lamp.scale.set(0.34, 0.16, 0.06)
    group.add(lamp)
    addFlare(group, { x: s * 0.62, y: 0.7, z: -len / 2 - 0.05 }, HEAD_FLARE)
    const tail = new THREE.Mesh(GEO.box, taillight)
    tail.position.set(s * 0.62, 0.72, len / 2 + 0.01)
    tail.scale.set(0.34, 0.14, 0.06)
    group.add(tail)
    addFlare(group, { x: s * 0.62, y: 0.72, z: len / 2 + 0.05 }, TAIL_FLARE)
  }
  group.add(part(GEO.box, '#4a4468', [0, 0.36, -len / 2 - 0.02], [1.7, 0.16, 0.1]))
  group.traverse((o) => ((o as THREE.Mesh).castShadow = true))
  return group
}

/** Swings four legs in a trot. `gait` is the phase, `swing` the amplitude in radians. */
export function trot(a: Legged, gait: number, swing: number) {
  a.legs[0].rotation.x = Math.sin(gait) * swing
  a.legs[3].rotation.x = Math.sin(gait) * swing
  a.legs[1].rotation.x = -Math.sin(gait) * swing
  a.legs[2].rotation.x = -Math.sin(gait) * swing
}

/** Spawns animals and traffic every now and then, and moves them. */
export class Wildlife {
  readonly group = new THREE.Group()
  /** 0..1, how close the nearest car is. Drives the pass-by sound. */
  carNearness = 0
  onSighting?: (kind: string) => void

  private actors: Actor[] = []
  private nextAnimal = 300 + Math.random() * 600
  private nextCar = 14 + Math.random() * 15
  private nextCheer = 70 + Math.random() * 90
  private nextPerk = 150 + Math.random() * 240
  /** Which side of the road the airport's runway is on, and whether there is runway ahead to land on. */
  runwaySide = 1
  runwayClear = false
  /** 0..1: how hard a low-flying plane is shaking the air around the rider. */
  rumble = 0
  /** Fired when a plane comes in to land over the rider's head. */
  onJet?: () => void
  private nextLanding = 0
  private inAirport = false
  /** Biome at `z` metres along the road; set by the world. Lets a sight check there is room for it. */
  biomeAt: (z: number) => Biome = () => 'forest'
  /** Height of the ground at a point; the world supplies it. */
  groundAt: (x: number, z: number) => number = () => 0
  shoreAt: (z: number) => { side: number; dist: number } | null = () => null
  /** Plays a named sound effect, optionally with a volume 0..1. */
  onSound?: (name: string, volume?: number, pan?: number) => void
  /** 0..1: how much a passing wonder (an eclipse) dims the day. */
  darken = 0
  /** Rain falling on the rider, 0..1; set by the world. */
  wet = 0
  private sinceRain = 1e9
  /** Fired each time a chasing dog barks. */
  onBark?: () => void
  /** The rider's first name, shouted by the spectators. Empty for a guest. */
  playerName = ''
  private headlight = new THREE.MeshLambertMaterial({ color: '#fff6cf', emissive: '#fff0b0', emissiveIntensity: 0.3 })
  private taillight = new THREE.MeshLambertMaterial({ color: '#f0627e', emissive: '#a02040', emissiveIntensity: 1 })

  add(actor: Actor) {
    actor.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true
    })
    this.actors.push(actor)
    this.group.add(actor.group)
    this.onSighting?.(actor.kind)
  }

  /** An animal that runs across the road ahead of the rider. */
  private crosser(kind: string, model: Legged, speed: number, distance: number, hop: number, swing: number) {
    const dir = Math.random() < 0.5 ? 1 : -1
    const g = model.group
    g.position.set(ROAD_X - dir * (ROAD_HALF + 7), 0, -distance)
    g.rotation.y = -dir * Math.PI / 2
    let t = Math.random() * 6
    let pause = kind === 'squirrel' ? 0.6 : 0
    this.add({
      kind,
      group: g,
      update: (dt, scroll) => {
        g.position.z += scroll
        t += dt
        // Squirrels stop in the middle of the road for a moment, as squirrels do.
        if (pause > 0 && Math.abs(g.position.x - ROAD_X) < 0.5) {
          pause -= dt
          model.head.rotation.y = Math.sin(t * 9) * 0.5
          return true
        }
        g.position.x += dir * speed * dt
        const gait = t * speed * 2.6
        trot(model, gait, swing)
        g.position.y = Math.abs(Math.sin(gait)) * hop
        if (model.tail) model.tail.rotation.x = Math.sin(gait) * 0.25
        return g.position.z < 12 && Math.abs(g.position.x - ROAD_X) < 45
      },
    })
  }

  private spawnMoose(riderSpeed: number) {
    const model = moose()
    const g = model.group
    let t = 0
    if (Math.random() < 0.5) {
      // Standing at the edge of the trees, watching the rider go by.
      const side = Math.random() < 0.5 ? 1 : -1
      g.position.set(ROAD_X + side * (ROAD_HALF + 5 + Math.random() * 4), 0, -230)
      g.rotation.y = side * (Math.PI / 2 + 0.4)
      this.add({
        kind: 'moose',
        group: g,
        update: (dt, scroll) => {
          g.position.z += scroll
          t += dt
          model.head.rotation.y = Math.sin(t * 0.6) * 0.45
          model.head.rotation.x = Math.sin(t * 0.8) * 0.06
          return g.position.z < 15
        },
      })
    } else {
      // Crossing the road well ahead, in no hurry.
      const dir = Math.random() < 0.5 ? 1 : -1
      g.position.set(ROAD_X - dir * (ROAD_HALF + 1.5), 0, -Math.max(130, riderSpeed * 15))
      g.rotation.y = -dir * Math.PI / 2
      this.add({
        kind: 'moose',
        group: g,
        update: (dt, scroll) => {
          g.position.z += scroll
          t += dt
          g.position.x += dir * 1.7 * dt
          trot(model, t * 3.2, 0.35)
          model.head.rotation.x = Math.sin(t * 3.2) * 0.05
          return g.position.z < 15
        },
      })
    }
  }

  private spawnBirds(biome: Biome) {
    const g = new THREE.Group()
    const gulls = biome === 'lake' || biome === 'bridge'
    const count = 3 + Math.floor(Math.random() * 6)
    const birds = Array.from({ length: count }, (_, i) => {
      const b = bird(gulls ? '#f7f3fb' : '#5d5a86')
      const row = Math.ceil(i / 2)
      const s = i % 2 ? 1 : -1
      b.group.position.set(s * row * 1.6, Math.random() * 0.8, row * 1.5)
      b.group.scale.setScalar(gulls ? 1.5 : 1.1)
      g.add(b.group)
      return { ...b, phase: Math.random() * 6 }
    })
    const dir = Math.random() < 0.5 ? 1 : -1
    g.position.set(-dir * 90, 12 + Math.random() * 16, -70 - Math.random() * 110)
    const heading = dir * (Math.PI / 2) * (0.75 + Math.random() * 0.2)
    g.rotation.y = -heading
    const vx = Math.sin(heading) * 11
    const vz = -Math.cos(heading) * 11
    let t = 0
    this.add({
      kind: 'birds',
      group: g,
      update: (dt, scroll) => {
        t += dt
        g.position.x += vx * dt
        g.position.z += vz * dt + scroll * 0.6
        g.position.y += Math.sin(t * 0.7) * 0.5 * dt
        for (const b of birds) {
          const flap = Math.sin(t * 9 + b.phase) * 0.7
          b.wings[0].rotation.z = -flap
          b.wings[1].rotation.z = flap
        }
        return t < 30 && Math.abs(g.position.x) < 130
      },
    })
  }

  /** A few people at the roadside, jumping and shouting the rider on. */
  private spawnCheer() {
    const g = new THREE.Group()
    const side = Math.random() < 0.75 ? 1 : -1
    g.position.set(ROAD_X + side * (ROAD_HALF + 1.6), 0, -230)
    const count = 1 + Math.floor(Math.random() * 3)
    const fans = Array.from({ length: count }, (_, i) => {
      const p = person()
      p.group.position.set(side * (Math.random() * 1.2), 0, -i * 0.95 + Math.random() * 0.3)
      // Turned towards the road and the approaching rider.
      p.group.rotation.y = side * (2.55 + Math.random() * 0.3)
      g.add(p.group)
      return { ...p, phase: Math.random() * 6, speed: 7 + Math.random() * 3 }
    })
    const name = this.playerName.trim().split(/\s+/)[0].toUpperCase()
    const bubble = speechBubble(name ? `GO GO GO ${name}` : 'GO GO GO!')
    bubble.sprite.position.set(side * 0.4, 3.05, -((count - 1) * 0.95) / 2)
    g.add(bubble.sprite)
    let t = 0
    this.add({
      kind: 'cheer',
      group: g,
      dispose: bubble.dispose,
      update: (dt, scroll) => {
        g.position.z += scroll
        t += dt
        for (const f of fans) {
          const beat = t * f.speed + f.phase
          f.group.position.y = Math.max(0, Math.sin(beat)) * 0.22
          f.arms[0].rotation.z = 0.35 + Math.sin(beat * 1.3) * 0.45
          f.arms[1].rotation.z = -0.35 - Math.sin(beat * 1.3 + 1) * 0.45
        }
        bubble.sprite.position.y = 3.05 + Math.sin(t * 5) * 0.06
        return g.position.z < 14
      },
    })
  }

  /** A dog that spots the rider, runs along for a while barking, then gives up. */
  private spawnDog(riderSpeed: number) {
    const model = dog(DOGS[Math.floor(Math.random() * DOGS.length)])
    const g = model.group
    const side = Math.random() < 0.7 ? 1 : -1
    const lane = ROAD_X + side * (ROAD_HALF + 1.3)
    g.position.set(lane + side * 4, 0, -Math.max(55, riderSpeed * 8))
    g.rotation.y = side * 2.2
    let t = 0
    let chase = 0
    let done = false
    this.add({
      kind: 'dog',
      group: g,
      update: (dt, scroll, speed) => {
        t += dt
        const near = g.position.z > -16
        if (!near && chase === 0) {
          // Waiting, tail wagging.
          g.position.z += scroll
        } else if (!done) {
          if (chase === 0) this.onBark?.()
          chase += dt
          // Runs to the roadside and keeps pace just ahead of the front wheel.
          g.position.x += (lane - g.position.x) * Math.min(1, dt * 2)
          g.position.z += (-6.5 + Math.sin(t * 1.3) * 1.2 - g.position.z) * Math.min(1, dt * 0.9)
          g.rotation.y += (0 - g.rotation.y) * Math.min(1, dt * 5)
          const gait = t * (6 + speed * 1.6)
          trot(model, gait, 0.9)
          g.position.y = Math.abs(Math.sin(gait)) * 0.06
          if (Math.floor(chase * 1.4) !== Math.floor((chase - dt) * 1.4)) this.onBark?.()
          if (chase > 7 + Math.random() * 0.1) done = true
        } else {
          // Out of breath: stops and watches the rider go.
          g.position.z += scroll
          trot(model, 0, 0)
          g.position.y = 0
        }
        // A happy wag: the tail swings side to side from its root, not spun around.
        if (model.tail) {
          model.tail.rotation.z = Math.sin(t * 9) * 0.45
          model.tail.rotation.y = Math.sin(t * 9) * 0.2
        }
        model.head.rotation.x = Math.sin(t * 3) * 0.08
        return g.position.z < 14
      },
    })
  }

  /** A cat sitting by the road, watching the rider with mild contempt. */
  private spawnCat() {
    const model = cat()
    const g = model.group
    const side = Math.random() < 0.7 ? 1 : -1
    g.position.set(ROAD_X + side * (ROAD_HALF + 1.4 + Math.random() * 1.5), 0, -200)
    const facing = side * 2.3
    g.rotation.y = facing
    let t = 0
    this.add({
      kind: 'cat',
      group: g,
      update: (dt, scroll) => {
        g.position.z += scroll
        t += dt
        model.tail.rotation.y = Math.sin(t * 2.2) * 0.7
        // The head follows the rider past.
        const toRider = Math.atan2(g.position.x, g.position.z)
        let turn = toRider - facing
        turn = Math.atan2(Math.sin(turn), Math.cos(turn))
        model.head.rotation.y = Math.max(-1.3, Math.min(1.3, turn))
        return g.position.z < 12
      },
    })
  }

  /**
   * The airport's showpiece: an airliner comes in from behind, right over the rider's head,
   * and touches down on the runway ahead.
   */
  private spawnLanding() {
    const g = airplane(true)
    const S = this.runwaySide
    const SCALE = 2.6
    const GEAR = 1.9 * SCALE
    g.scale.setScalar(SCALE)
    const FROM = { x: S * 5, y: 21, z: 120 }
    const TOUCH_Z = -205
    const SPEED = 54
    const time = (FROM.z - TOUCH_Z) / SPEED
    g.position.set(FROM.x, FROM.y, FROM.z)
    g.rotation.order = 'YXZ'
    g.rotation.y = -Math.atan2(S * RUNWAY - FROM.x, FROM.z - TOUCH_Z)
    let t = 0
    let roll = SPEED
    this.onJet?.()
    this.add({
      kind: 'landing',
      group: g,
      update: (dt, scroll) => {
        t += dt
        if (t < time) {
          const f = t / time
          g.position.set(FROM.x + (S * RUNWAY - FROM.x) * f, FROM.y + (GEAR - FROM.y) * f, FROM.z + (TOUCH_Z - FROM.z) * f)
          // Nose up for the flare, wings rocking a little in the gusts.
          g.rotation.x = 0.07 + Math.max(0, f - 0.8) * 0.35
          g.rotation.z = Math.sin(t * 2.1) * 0.04
        } else {
          // Rolling out along the runway, which is sliding past with the rest of the world.
          roll = Math.max(9, roll - 9 * dt)
          g.position.z += scroll - roll * dt
          g.position.x = S * RUNWAY
          g.position.y = GEAR
          g.rotation.y *= 1 - Math.min(1, dt * 2)
          g.rotation.x *= 1 - Math.min(1, dt * 1.5)
          g.rotation.z = 0
        }
        this.rumble = Math.max(this.rumble, 1 - Math.hypot(g.position.x, g.position.y, g.position.z) / 110)
        // It starts behind the rider, so only the rollout is checked against the edges of the world.
        return t < time || (g.position.z < 60 && g.position.z > -700 && t < 80)
      },
    })
  }

  private spawnPlane() {
    const g = airplane()
    const dir = Math.random() < 0.5 ? 1 : -1
    // Low enough over the horizon to be inside the view, and far enough to cross it slowly.
    g.position.set(-dir * 420, 42 + Math.random() * 26, -280 - Math.random() * 100)
    const heading = dir * (Math.PI / 2) * (0.8 + Math.random() * 0.15)
    g.rotation.y = -heading
    g.scale.setScalar(2.4)
    clearOfHaze(g)
    const vx = Math.sin(heading) * 38
    const vz = -Math.cos(heading) * 38
    this.add({
      kind: 'plane',
      group: g,
      update: (dt) => {
        g.position.x += vx * dt
        g.position.z += vz * dt
        return Math.abs(g.position.x) < 700
      },
    })
    g.traverse((o) => (o.castShadow = false))
  }

  /** Fellow randonneurs who have called it a day: tents, bikes and a camp stove by the road. */
  private spawnCamp() {
    const g = new THREE.Group()
    const side = Math.random() < 0.65 ? 1 : -1
    g.position.set(ROAD_X + side * (ROAD_HALF + 6.5), 0, -230)
    // Built for the right-hand side; turned around for the left.
    if (side < 0) g.rotation.y = Math.PI
    const tents = 1 + Math.floor(Math.random() * 2)
    for (let i = 0; i < tents; i++) {
      const color = ['#f0627e', '#ffd97a', '#7fd6c2', '#8f9fe0', '#f5a487'][Math.floor(Math.random() * 5)]
      const tent = new THREE.Group()
      tent.position.set(1.2 + Math.random(), 0, -i * 3.4)
      tent.rotation.y = Math.PI / 2 + (Math.random() - 0.5) * 0.5
      tent.add(part(GEO.prism, color, [0, 0.4, 0], [1.9, 2.3, 1.6], [-Math.PI / 2, 0, 0]))
      tent.add(part(GEO.prism, '#4a4468', [0, 0.33, 1.16], [1.0, 0.03, 1.1], [-Math.PI / 2, 0, 0]))
      g.add(tent)
    }
    const riders = 1 + Math.floor(Math.random() * 2)
    const campers = Array.from({ length: riders }, (_, i) => {
      const p = person()
      const sitting = i > 0
      p.group.position.set(-1.6 + i * 0.4, sitting ? -0.42 : 0, 0.6 + i * 1.5)
      p.group.rotation.y = Math.PI / 2 + (sitting ? 2.2 : 0.6)
      g.add(p.group)
      const bike = tourBike(['#8f9fe0', '#f0627e', '#7fd6c2', '#fdf4e6'][Math.floor(Math.random() * 4)])
      bike.position.set(-2.6 - i * 0.5, 0, -1.2 - i * 1.3)
      bike.rotation.y = 0.3 + Math.random() * 0.5
      g.add(bike)
      return { ...p, sitting }
    })
    // Camp stove with a flame that shows up nicely in the dark.
    g.add(part(GEO.cyl8, '#6b6484', [-0.9, 0.12, 1.5], [0.3, 0.24, 0.3]))
    const flame = part(GEO.cone, '#ffd97a', [-0.9, 0.36, 1.5], [0.2, 0.3, 0.2], [0, 0, 0], '#ff9a3c')
    g.add(flame)
    let t = 0
    this.add({
      kind: 'camp',
      group: g,
      update: (dt, scroll) => {
        g.position.z += scroll
        t += dt
        flame.scale.y = 0.3 + Math.sin(t * 17) * 0.06
        // The one standing waves as you pass.
        const waver = campers[0]
        const close = Math.abs(g.position.z) < 45
        waver.arms[0].rotation.z = close ? 0.5 + Math.sin(t * 9) * 0.5 : 2.9
        waver.arms[1].rotation.z = -2.9
        for (const c of campers) if (c.sitting) c.arms.forEach((a, i) => (a.rotation.z = (i ? -1 : 1) * 2.6))
        return g.position.z < 16
      },
    })
  }

  private spawnCar(riderSpeed: number) {
    const g = car(this.headlight, this.taillight)
    const oncoming = Math.random() < 0.6
    const speed = (65 + Math.random() * 30) / 3.6
    if (oncoming) {
      g.position.set(ROAD_X - ROAD_HALF / 2, 0, -430)
      g.rotation.y = Math.PI
    } else {
      // Overtakes the rider, leaving a polite gap.
      g.position.set(PASS_X, 0, 45)
    }
    this.add({
      kind: 'car',
      group: g,
      update: (dt, scroll) => {
        g.position.z += oncoming ? scroll + speed * dt : scroll - speed * dt
        if (!oncoming) {
          // Once safely past the rider, merge back into the rider's lane.
          const merge = Math.min(1, Math.max(0, (-g.position.z - 9) / 28))
          const eased = merge * merge * (3 - 2 * merge)
          g.position.x = PASS_X + (LANE_X - PASS_X) * eased
          g.rotation.y = -Math.sin(merge * Math.PI) * 0.13
        }
        return oncoming ? g.position.z < 40 : g.position.z > -450
      },
    })
    void riderSpeed
  }

  update(dt: number, scroll: number, riderSpeed: number, biome: Biome, night: number) {
    this.headlight.emissiveIntensity = 0.3 + night * 3
    this.taillight.emissiveIntensity = 1 + night * 2.5

    const real = dt
    this.rumble = 0
    this.darken = 0
    this.sinceRain = this.wet > 0.3 ? 0 : this.sinceRain + dt
    if (biome === 'airport') {
      if (!this.inAirport) this.nextLanding = 4 + Math.random() * 5
      this.nextLanding -= dt
      if (this.nextLanding <= 0 && this.runwayClear) {
        this.nextLanding = 35 + Math.random() * 30
        this.spawnLanding()
      }
    }
    this.inAirport = biome === 'airport'
    // Nothing lives, drives or flies on the Moon: every timer waits until the road is back on Earth.
    if (biome === 'moon') dt = 0

    const wild = biome === 'forest' || biome === 'lake' || biome === 'field' || biome === 'meadow' || biome === 'snow'
    const roadside = biome !== 'bridge' && biome !== 'ridge'
    this.nextAnimal -= dt
    if (this.nextAnimal <= 0) {
      // Sightings are rare: about one every quarter of an hour.
      this.nextAnimal = 600 + Math.random() * 600
      const roll = Math.random()
      if (roll < 0.42 || !wild) this.spawnBirds(biome)
      else if (roll < 0.67) this.crosser('squirrel', squirrel(), 4.2, Math.max(28, riderSpeed * 4), 0.12, 0.9)
      else if (roll < 0.87) this.crosser('fox', fox(), 5.5, Math.max(45, riderSpeed * 6), 0.07, 0.8)
      else this.spawnMoose(riderSpeed)
    }
    this.nextCheer -= dt
    if (this.nextCheer <= 0) {
      // No room for spectators on a bridge; try again shortly.
      this.nextCheer = biome === 'bridge' ? 20 : 180 + Math.random() * 180
      if (biome !== 'bridge') this.spawnCheer()
    }
    // Other chance encounters, from a plane overhead to a dragon. Each belongs to certain places.
    // (The Moon has a few of its own, so this timer runs there too.)
    const moon = biome === 'moon'
    this.nextPerk -= real
    if (this.nextPerk <= 0) {
      this.nextPerk = 90 + Math.random() * 150
      const options: [number, () => void][] = [
        ...(moon ? [] : ([[3, () => this.spawnPlane()]] as [number, () => void][])),
        ...(roadside && biome !== 'moon' ? ([[4, () => this.spawnDog(riderSpeed)], [2.5, () => this.spawnCat()]] as [number, () => void][]) : []),
        ...(roadside && !moon && biome !== 'city' && biome !== 'industrial' && biome !== 'airport' ? ([[3, () => this.spawnCamp()]] as [number, () => void][]) : []),
        ...PERKS.filter((p) => (p.biomes ? p.biomes.includes(biome) : !moon) && (!p.ok || p.ok({ night, wet: this.wet, sinceRain: this.sinceRain }))).map((p): [number, () => void] => [p.weight, () => this.perk(p, riderSpeed, biome, night)]),
      ]
      let roll = Math.random() * options.reduce((sum, o) => sum + o[0], 0)
      for (const [weight, go] of options) {
        roll -= weight
        if (roll <= 0) {
          go()
          break
        }
      }
    }
    this.nextCar -= dt
    if (this.nextCar <= 0) {
      this.nextCar = 22 + Math.random() * 50
      if (!this.actors.some((a) => a.kind === 'car')) this.spawnCar(riderSpeed)
    }

    let nearest = Infinity
    this.actors = this.actors.filter((a) => {
      const alive = a.update(real, scroll, riderSpeed)
      if (!alive) {
        this.group.remove(a.group)
        a.dispose?.()
      }
      else if (a.kind === 'car' || a.loud) nearest = Math.min(nearest, Math.abs(a.group.position.z))
      return alive
    })
    this.carNearness = Math.max(0, 1 - nearest / 70)
  }

  /** Brings one of the rarer sights into the world, if the road ahead suits it. */
  private perk(p: Perk, riderSpeed: number, biome: Biome, night: number, force = false) {
    const z = p.z ?? -230
    // The place it belongs to has to last long enough for it to be passed there.
    if (!force && p.biomes && !(p.biomes.includes(this.biomeAt(z)) && p.biomes.includes(this.biomeAt(z + 70)))) {
      this.nextPerk = 20
      return
    }
    const made = p.make({ speed: riderSpeed, biome, side: this.runwaySide, night, z, sound: (name, volume, pan) => this.onSound?.(name, volume, pan), shake: (v) => (this.rumble = Math.max(this.rumble, v)), darken: (v) => (this.darken = Math.max(this.darken, v)), ground: (x, z) => this.groundAt(x, z), shore: (z) => this.shoreAt(z) })
    for (const actor of Array.isArray(made) ? made : [made]) this.add(actor)
  }

  /** For testing and screenshots: make something appear now. */
  spawn(kind: string, riderSpeed: number, biome: Biome) {
    if (kind === 'birds') this.spawnBirds(biome)
    else if (kind === 'squirrel') this.crosser('squirrel', squirrel(), 4.2, 28, 0.12, 0.9)
    else if (kind === 'fox') this.crosser('fox', fox(), 5.5, 45, 0.07, 0.8)
    else if (kind === 'moose') this.spawnMoose(riderSpeed)
    else if (kind === 'car') this.spawnCar(riderSpeed)
    else if (kind === 'cheer') this.spawnCheer()
    else if (kind === 'dog') this.spawnDog(riderSpeed)
    else if (kind === 'cat') this.spawnCat()
    else if (kind === 'plane') this.spawnPlane()
    else if (kind === 'landing') this.spawnLanding()
    else if (kind === 'camp') this.spawnCamp()
    else {
      const p = PERKS.find((x) => x.id === kind)
      if (p) this.perk(p, riderSpeed, biome, 0, true)
    }
  }
}
