import * as THREE from 'three'
import { GEO, part } from './lowpoly'
import { flagpole, ROAD_HALF, ROAD_X, type Biome } from './road'
import { bird, fox, LANE_X, leg, PASS_X, person, tourBike, trot, type Actor, type Legged } from './wildlife'

/**
 * The rarer sights along the road. Each one says where it belongs and how likely it is,
 * and builds the actor (or actors) that play it out.
 */
export interface PerkContext {
  /** Rider's speed, m/s. */
  speed: number
  biome: Biome
  /** Which side the lake (or runway) of the current stretch is on. */
  side: number
  night: number
  /** How far up the road it should appear (negative is ahead). */
  z: number
  /** Plays a sound; `pan` puts it left (-1) or right (1) of the rider: see `panOf`. */
  sound: (name: string, volume?: number, pan?: number) => void
  /** Shakes the camera, 0..1. Call every frame while it lasts. */
  shake: (amount: number) => void
  /** Dims the daylight, 0..1. Call every frame while it lasts. */
  darken: (amount: number) => void
  /** Height of the ground at a point in the world: the land away from the road is not flat. */
  ground: (x: number, z: number) => number
  /** Where the lake is at `z`: its side of the road and the shore's distance from the road centre. Null off the lake. */
  shore: (z: number) => { side: number; dist: number } | null
}

export interface Perk {
  id: string
  label: string
  /** Where it can turn up; null means anywhere. */
  biomes: Biome[] | null
  /** Chance relative to the others: 4 is a common sight, 0.5 a very rare one. */
  weight: number
  /** Where along the road it starts, if not the usual distance ahead. */
  z?: number
  /** Extra condition, such as darkness or the rain having just stopped. */
  ok?: (env: { night: number; wet: number; sinceRain: number }) => boolean
  make(ctx: PerkContext): Actor | Actor[]
}

export const rnd = (min: number, max: number) => min + Math.random() * (max - min)
export const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]
export const either = () => (Math.random() < 0.5 ? 1 : -1)
/** World x of a spot `d` metres off the edge of the road on `side`. */
export const off = (side: number, d: number) => ROAD_X + side * (ROAD_HALF + d)
/** 0..1: how close something is to the rider, reaching 1 on top of them and 0 at `range` metres. */
/** -1..1: where something is heard from, left or right of the rider. Things straight ahead or behind sit in the middle. */
export const panOf = (g: THREE.Object3D) => Math.max(-1, Math.min(1, g.position.x / Math.max(1, Math.hypot(g.position.x, g.position.z))))
export const near = (g: THREE.Object3D, range: number) => Math.max(0, 1 - Math.hypot(g.position.x, g.position.z) / range)

/** Something that stands by the road and slides past with it. `tick` animates it. */
export function scenery(kind: string, g: THREE.Group, tick?: (dt: number, t: number) => void | boolean, dispose?: () => void): Actor {
  let t = 0
  return {
    kind,
    group: g,
    dispose,
    update: (dt, scroll) => {
      g.position.z += scroll
      t += dt
      if (tick?.(dt, t) === false) return false
      return g.position.z < 40
    },
  }
}

/** A see-through, unlit material for light beams, dust and the like. */
export const glow = (color: string, opacity: number) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })

export function wheel(x: number, y: number, z: number, d: number, w: number, color = '#3b3560'): THREE.Mesh {
  return part(GEO.cyl8, color, [x, y, z], [d, w, d], [0, 0, Math.PI / 2])
}

/** A puff of smoke, dust, snow or spray. */
export const puff = (color: string, x: number, y: number, z: number, s: number) => part(GEO.ico1, color, [x, y, z], [s, s * 0.8, s], [rnd(0, 3), rnd(0, 3), 0])

// --- vehicles on the road ---

/** Drives a vehicle along the road: oncoming in the far lane, or overtaking the rider and pulling back in. */
export function drive(kind: string, g: THREE.Group, kmh: number, oncoming: boolean, tick?: (dt: number, t: number) => void): Actor {
  const speed = kmh / 3.6
  if (oncoming) {
    g.position.set(ROAD_X - ROAD_HALF / 2, 0, -430)
    g.rotation.y = Math.PI
  } else {
    g.position.set(PASS_X, 0, 45)
  }
  let t = 0
  return {
    kind,
    group: g,
    loud: true,
    update: (dt, scroll, rider) => {
      t += dt
      tick?.(dt, t)
      // Never slower than the rider when overtaking, or it would never get past.
      const v = oncoming ? speed : Math.max(speed, rider + 2.2)
      g.position.z += oncoming ? scroll + v * dt : scroll - v * dt
      if (!oncoming) {
        const merge = Math.min(1, Math.max(0, (-g.position.z - 11) / 28))
        const eased = merge * merge * (3 - 2 * merge)
        g.position.x = PASS_X + (LANE_X - PASS_X) * eased
        g.rotation.y = -Math.sin(merge * Math.PI) * 0.13
      }
      return oncoming ? g.position.z < 40 : g.position.z > -450 && t < 240
    },
  }
}

export function campervan(): THREE.Group {
  const g = new THREE.Group()
  const color = pick(['#f5a487', '#7fd6c2', '#ffd97a', '#8f9fe0', '#f08aa0'])
  g.add(part(GEO.box, '#fdf4e6', [0, 1.75, 0.2], [1.95, 1.3, 5.2]))
  g.add(part(GEO.box, color, [0, 0.85, 0], [2, 0.8, 5.7]))
  g.add(part(GEO.box, color, [0, 1.55, 0.2], [2.02, 0.2, 5.25]))
  g.add(part(GEO.box, '#dfe8ff', [0, 1.75, -2.5], [1.75, 0.8, 0.3], [0.3, 0, 0]))
  for (const s of [-1, 1]) {
    g.add(part(GEO.box, '#dfe8ff', [s * 0.99, 1.9, -0.6], [0.04, 0.6, 1.3]))
    g.add(part(GEO.box, '#dfe8ff', [s * 0.99, 1.9, 1.4], [0.04, 0.6, 1.1]))
    for (const z of [-1.8, 1.7]) g.add(wheel(s * 0.95, 0.4, z, 0.8, 0.28))
    g.add(part(GEO.box, '#fff6cf', [s * 0.7, 0.9, -2.86], [0.34, 0.2, 0.06], [0, 0, 0], '#fff0b0'))
    g.add(part(GEO.box, '#f0627e', [s * 0.7, 0.95, 2.86], [0.3, 0.16, 0.06], [0, 0, 0], '#a02040'))
  }
  // Pop-top roof, a surfboard, and two bikes on the back.
  g.add(part(GEO.box, '#fdf4e6', [0, 2.6, 0.6], [1.7, 0.5, 2.6], [-0.12, 0, 0]))
  g.add(part(GEO.box, pick(['#f0627e', '#8f9fe0', '#7fd6c2']), [0, 2.48, -1.5], [0.6, 0.08, 2.4]))
  // Rack: two arms off the back and a tray the wheels sit in.
  for (const x of [-0.6, 0.6]) g.add(part(GEO.box, '#4a4468', [x, 0.95, 3.05], [0.06, 0.06, 0.5]))
  g.add(part(GEO.box, '#4a4468', [0, 0.95, 3.25], [1.6, 0.05, 0.4]))
  // Facing opposite ways, so the handlebars do not clash.
  for (const [i, dz] of [3.1, 3.4].entries()) {
    const bike = tourBike(pick(['#f0627e', '#8f9fe0', '#ffd97a', '#7fd6c2']), false)
    bike.rotation.set(0, i ? -Math.PI / 2 : Math.PI / 2, 0)
    bike.getObjectByName('kickstand')!.visible = false
    bike.position.set(0, 0.98, dz)
    g.add(bike)
  }
  return g
}

function motorcycle(): THREE.Group {
  const g = new THREE.Group()
  const color = pick(['#f0627e', '#3b3560', '#ffd97a', '#7fd6c2'])
  g.add(wheel(0, 0.33, -0.75, 0.66, 0.14))
  g.add(wheel(0, 0.33, 0.75, 0.66, 0.18))
  g.add(part(GEO.box, '#4a4468', [0, 0.5, 0], [0.3, 0.4, 1.0]))
  g.add(part(GEO.box, color, [0, 0.82, -0.2], [0.34, 0.26, 0.7]))
  g.add(part(GEO.box, '#3b3560', [0, 0.8, 0.45], [0.3, 0.12, 0.6]))
  g.add(part(GEO.box, color, [0, 0.95, -0.75], [0.4, 0.4, 0.2], [0.4, 0, 0]))
  g.add(part(GEO.box, '#dcd9ee', [0, 0.7, -0.75], [0.07, 0.8, 0.07], [0.4, 0, 0]))
  g.add(part(GEO.box, '#3b3560', [0, 1.1, -0.6], [0.7, 0.05, 0.05]))
  g.add(part(GEO.cyl8, '#dcd9ee', [0.2, 0.42, 0.75], [0.1, 0.7, 0.1], [Math.PI / 2, 0, 0]))
  g.add(part(GEO.box, '#fff6cf', [0, 0.98, -0.88], [0.18, 0.14, 0.05], [0, 0, 0], '#fff0b0'))
  // Rider, tucked forward.
  const jacket = pick(['#3b3560', '#f0627e', '#8f9fe0'])
  g.add(part(GEO.box, jacket, [0, 1.3, 0.1], [0.42, 0.7, 0.3], [0.6, 0, 0]))
  g.add(part(GEO.ico1, pick(['#fdf4e6', '#f0627e', '#ffd97a']), [0, 1.72, -0.25], [0.34, 0.34, 0.36]))
  g.add(part(GEO.box, '#3b3560', [0, 1.72, -0.41], [0.26, 0.12, 0.06]))
  for (const s of [-1, 1]) {
    g.add(part(GEO.box, jacket, [s * 0.26, 1.25, -0.3], [0.12, 0.12, 0.6], [-0.3, 0, 0]))
    g.add(part(GEO.box, '#4a4468', [s * 0.2, 0.75, 0.2], [0.16, 0.5, 0.2], [-0.6, 0, 0]))
  }
  return g
}

export function tractor(color = '#f0627e'): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const g = new THREE.Group()
  const wheels: THREE.Object3D[] = []
  g.add(part(GEO.box, color, [0, 1.25, -0.9], [1.0, 0.8, 2.0]))
  g.add(part(GEO.box, color, [0, 1.1, 0.6], [1.5, 0.7, 1.4]))
  g.add(part(GEO.box, '#dfe8ff', [0, 2.2, 0.7], [1.4, 1.3, 1.3]))
  g.add(part(GEO.box, color, [0, 2.92, 0.7], [1.6, 0.14, 1.5]))
  g.add(part(GEO.box, '#4a4468', [0.3, 2.3, -1.4], [0.12, 1.3, 0.12]))
  g.add(part(GEO.box, '#fff6cf', [0, 1.3, -1.92], [0.7, 0.2, 0.05], [0, 0, 0], '#fff0b0'))
  g.add(part(GEO.ico1, '#ffd2b8', [0, 2.35, 0.7], [0.36, 0.38, 0.36]))
  g.add(part(GEO.box, '#6f86e8', [0, 1.85, 0.7], [0.5, 0.6, 0.3]))
  for (const s of [-1, 1]) {
    const back = new THREE.Group()
    back.position.set(s * 0.95, 0.85, 0.75)
    back.add(wheel(0, 0, 0, 1.7, 0.5), part(GEO.box, '#ffd97a', [0, 0, 0], [0.52, 0.7, 0.16]))
    const front = new THREE.Group()
    front.position.set(s * 0.72, 0.5, -1.45)
    front.add(wheel(0, 0, 0, 1.0, 0.3), part(GEO.box, '#ffd97a', [0, 0, 0], [0.32, 0.42, 0.12]))
    g.add(back, front)
    wheels.push(back, front)
  }
  return { group: g, wheels }
}

function hayTrailer(): THREE.Group {
  const g = new THREE.Group()
  g.add(part(GEO.box, '#8f7f78', [0, 0.85, 0], [2, 0.16, 4.2]))
  g.add(part(GEO.box, '#8f7f78', [0, 0.8, -2.6], [0.1, 0.1, 1.2]))
  for (const s of [-1, 1]) g.add(wheel(s * 1.0, 0.45, 0.4, 0.9, 0.3))
  for (let i = 0; i < 6; i++) {
    g.add(part(GEO.cyl8, i % 2 ? '#f4e093' : '#ecd47f', [(i % 2 ? 0.5 : -0.5), 1.55 + (i > 3 ? 1.1 : 0), -1.4 + Math.floor(i / 2) * 1.4 - (i > 3 ? 0.7 : 0)], [1.2, 0.95, 1.2], [0, 0, Math.PI / 2]))
  }
  return g
}

// --- animals ---

function wolf(): Legged {
  const group = new THREE.Group()
  const C = pick(['#8f8ea6', '#a3a2b8', '#77768f'])
  group.add(part(GEO.box, C, [0, 0.68, 0], [0.34, 0.38, 1.05]))
  group.add(part(GEO.box, '#dcd9ee', [0, 0.56, -0.1], [0.3, 0.14, 0.7]))
  group.add(part(GEO.box, C, [0, 0.8, -0.45], [0.38, 0.36, 0.3]))
  const head = new THREE.Group()
  head.position.set(0, 0.92, -0.62)
  head.add(part(GEO.box, C, [0, 0, -0.08], [0.3, 0.27, 0.3]))
  head.add(part(GEO.box, '#dcd9ee', [0, -0.06, -0.33], [0.15, 0.13, 0.26]))
  head.add(part(GEO.box, '#3b3560', [0, -0.03, -0.47], [0.06, 0.05, 0.04]))
  for (const s of [-1, 1]) {
    head.add(part(GEO.cone4, C, [s * 0.1, 0.2, 0], [0.1, 0.2, 0.08]))
    head.add(part(GEO.box, '#ffd97a', [s * 0.08, 0.05, -0.235], [0.04, 0.03, 0.01], [0, 0, 0], '#c9a030'))
  }
  const tail = new THREE.Group()
  tail.position.set(0, 0.72, 0.5)
  tail.add(part(GEO.cone, C, [0, -0.08, 0.26], [0.22, 0.6, 0.22], [Math.PI / 2 + 0.4, 0, 0]))
  const legs = [-1, 1].flatMap((s) => [leg(C, s * 0.12, 0.52, -0.38, 0.1, 0.52), leg(C, s * 0.12, 0.52, 0.4, 0.1, 0.52)])
  group.add(head, tail, ...legs)
  return { group, legs: [legs[0], legs[2], legs[1], legs[3]], head, tail }
}

function bear(): Legged & { body: THREE.Group } {
  const group = new THREE.Group()
  const body = new THREE.Group()
  const C = pick(['#8a5f4a', '#6f4a3c', '#9a6f55'])
  body.add(part(GEO.box, C, [0, 1.0, 0], [0.95, 0.9, 1.8]))
  body.add(part(GEO.box, C, [0, 1.2, -0.7], [0.85, 0.8, 0.7]))
  const head = new THREE.Group()
  head.position.set(0, 1.35, -1.2)
  head.add(part(GEO.box, C, [0, 0, 0], [0.6, 0.55, 0.55]))
  head.add(part(GEO.box, '#d9b89a', [0, -0.1, -0.36], [0.3, 0.26, 0.26]))
  head.add(part(GEO.box, '#3b3560', [0, -0.03, -0.5], [0.12, 0.1, 0.05]))
  for (const s of [-1, 1]) {
    head.add(part(GEO.ico, C, [s * 0.24, 0.3, 0.05], [0.2, 0.2, 0.12]))
    head.add(part(GEO.box, '#3b3560', [s * 0.15, 0.08, -0.28], [0.06, 0.06, 0.02]))
  }
  body.add(head)
  body.add(part(GEO.ico, C, [0, 1.15, 0.92], [0.24, 0.22, 0.2]))
  const legs = [-1, 1].flatMap((s) => [leg(C, s * 0.3, 0.6, -0.65, 0.3, 0.6), leg(C, s * 0.3, 0.6, 0.65, 0.32, 0.6)])
  body.add(legs[0], legs[2])
  group.add(body, legs[1], legs[3])
  return { group, body, legs: [legs[0], legs[2], legs[1], legs[3]], head }
}

function rat(): Legged {
  const group = new THREE.Group()
  const C = pick(['#8f8490', '#a3949a', '#6f6470'])
  group.add(part(GEO.box, C, [0, 0.09, 0], [0.11, 0.1, 0.26]))
  const head = new THREE.Group()
  head.position.set(0, 0.1, -0.16)
  head.add(part(GEO.cone4, C, [0, 0, -0.03], [0.1, 0.16, 0.09], [-Math.PI / 2, 0, 0]))
  for (const s of [-1, 1]) head.add(part(GEO.ico, '#e6a9b4', [s * 0.045, 0.05, 0.03], [0.05, 0.06, 0.02]))
  const tail = part(GEO.box, '#e6a9b4', [0, 0.07, 0.26], [0.02, 0.02, 0.28])
  const legs = [-1, 1].flatMap((s) => [leg(C, s * 0.05, 0.05, -0.08, 0.03, 0.05), leg(C, s * 0.05, 0.05, 0.08, 0.03, 0.05)])
  group.add(head, tail, ...legs)
  group.scale.setScalar(1.5)
  return { group, legs, head, tail }
}

/** A pack that runs across the road one after another. */
export function crossing(kind: string, models: Legged[], speed: number, z: number, hop: number, gapX: number): Actor {
  const g = new THREE.Group()
  const dir = either()
  g.position.z = z
  const runners = models.map((m, i) => {
    m.group.position.set(ROAD_X - dir * (ROAD_HALF + 8 + i * gapX), 0, rnd(-1.5, 1.5) - i * 0.8)
    m.group.rotation.y = (-dir * Math.PI) / 2 + rnd(-0.15, 0.15)
    g.add(m.group)
    return { m, phase: rnd(0, 6), pace: rnd(0.9, 1.1) }
  })
  let t = 0
  return {
    kind,
    group: g,
    update: (dt, scroll) => {
      g.position.z += scroll
      t += dt
      let gone = true
      for (const { m, phase, pace } of runners) {
        m.group.position.x += dir * speed * pace * dt
        const gait = t * speed * 2.4 + phase
        trot(m, gait, 0.8)
        m.group.position.y = Math.abs(Math.sin(gait)) * hop
        if (Math.abs(m.group.position.x - ROAD_X) < 50) gone = false
      }
      return g.position.z < 14 && !gone
    },
  }
}

// --- people ---

/** A swordsman in plate armour, facing -z. */
function knight(plume: string): { group: THREE.Group; sword: THREE.Group; shield: THREE.Group } {
  const g = new THREE.Group()
  const STEEL = '#c9cde0'
  for (const x of [-0.13, 0.13]) g.add(part(GEO.box, '#8f8aa8', [x, 0.45, 0], [0.2, 0.9, 0.22]))
  g.add(part(GEO.box, STEEL, [0, 1.22, 0], [0.56, 0.72, 0.34]))
  g.add(part(GEO.box, plume, [0, 1.15, -0.18], [0.3, 0.5, 0.02]))
  g.add(part(GEO.cyl8, STEEL, [0, 1.8, 0], [0.38, 0.42, 0.38]))
  g.add(part(GEO.box, '#3b3560', [0, 1.8, -0.19], [0.26, 0.06, 0.03]))
  g.add(part(GEO.cone, plume, [0, 2.16, 0.05], [0.14, 0.4, 0.3]))
  const sword = new THREE.Group()
  sword.position.set(0.36, 1.45, 0)
  sword.add(part(GEO.box, STEEL, [0, -0.25, 0], [0.14, 0.5, 0.14]))
  sword.add(part(GEO.box, '#8a5a4a', [0, -0.52, -0.1], [0.06, 0.06, 0.3]))
  sword.add(part(GEO.box, '#ffd97a', [0, -0.52, -0.22], [0.24, 0.05, 0.05]))
  sword.add(part(GEO.box, '#f3eefa', [0, -0.52, -0.78], [0.07, 0.03, 1.1]))
  const shield = new THREE.Group()
  shield.position.set(-0.36, 1.3, -0.1)
  shield.add(part(GEO.box, STEEL, [0, -0.2, 0.08], [0.14, 0.5, 0.14]))
  shield.add(part(GEO.cyl8, plume, [-0.06, -0.2, -0.12], [0.75, 0.06, 0.75], [Math.PI / 2, 0, 0]))
  shield.add(part(GEO.cyl8, '#ffd97a', [-0.06, -0.2, -0.16], [0.22, 0.04, 0.22], [Math.PI / 2, 0, 0]))
  g.add(sword, shield)
  return { group: g, sword, shield }
}

/** A swimmer seen from the shore: a head, a cap and two arms. */
function swimmer(): { group: THREE.Group; arms: THREE.Mesh[] } {
  const g = new THREE.Group()
  g.add(part(GEO.ico1, pick(['#ffd2b8', '#f2c0a0', '#c98a6a']), [0, 0.12, 0], [0.32, 0.32, 0.32]))
  g.add(part(GEO.ico1, pick(['#f0627e', '#ffd97a', '#fdf4e6', '#6f86e8']), [0, 0.2, 0.02], [0.33, 0.24, 0.33]))
  const arms = [-1, 1].map((s) => {
    const arm = part(GEO.box, '#ffd2b8', [s * 0.3, 0.05, -0.1], [0.1, 0.1, 0.55])
    g.add(arm)
    return arm
  })
  g.add(part(GEO.cyl8, '#eaf3ff', [0, -0.02, 0.2], [0.9, 0.02, 1.1]))
  return { group: g, arms }
}

// --- the perks themselves ---

export const PERKS: Perk[] = [
  {
    id: 'campervan',
    label: 'Campervan',
    biomes: ['forest', 'lake', 'field', 'meadow', 'desert', 'ridge', 'bridge', 'snow', 'swamp', 'suburb'],
    weight: 4,
    make: () => drive('campervan', campervan(), rnd(60, 78), Math.random() < 0.5),
  },
  {
    id: 'motorcycle',
    label: 'Motorcycle',
    biomes: ['forest', 'lake', 'field', 'meadow', 'desert', 'ridge', 'bridge', 'suburb', 'city', 'industrial', 'airport', 'swamp', 'wasteland'],
    weight: 4,
    make: (ctx) => {
      const g = motorcycle()
      ctx.sound('motorbike')
      return drive('motorcycle', g, rnd(95, 125), Math.random() < 0.5, (_dt, t) => (g.rotation.z = Math.sin(t * 0.8) * 0.05))
    },
  },
  {
    id: 'tractor-road',
    label: 'Tractor on the road',
    biomes: ['field', 'meadow', 'forest', 'lake'],
    weight: 3,
    make: () => {
      const { group, wheels } = tractor(pick(['#f0627e', '#7fd6c2', '#6f86e8']))
      const trailer = hayTrailer()
      trailer.position.z = 5.4
      group.add(trailer)
      const oncoming = Math.random() < 0.4
      return drive('tractor', group, oncoming ? 28 : 0, oncoming, (dt) => {
        for (const w of wheels) w.rotation.x -= dt * 6
        group.position.y = Math.sin(performance.now() / 90) * 0.015
      })
    },
  },
  {
    id: 'tractor-field',
    label: 'Tractor in the fields',
    biomes: ['field'],
    weight: 3.5,
    make: (ctx) => {
      const g = new THREE.Group()
      const side = either()
      const { group, wheels } = tractor('#7fd6c2')
      g.add(group)
      // A plough behind, a cloud of dust, and gulls following the furrow.
      g.add(part(GEO.box, '#6b6484', [0, 0.5, 2.6], [2.8, 0.2, 0.5]))
      for (let i = -2; i <= 2; i++) g.add(part(GEO.cone4, '#6b6484', [i * 0.6, 0.2, 2.7], [0.2, 0.5, 0.3], [Math.PI, 0, 0]))
      const dust = [0, 1, 2, 3].map((i) => {
        const d = new THREE.Mesh(GEO.ico1, glow('#e9d8a8', 0.5))
        d.position.set(rnd(-1, 1), 0.8 + i * 0.5, 4 + i * 2.2)
        d.scale.setScalar(1.5 + i * 0.9)
        g.add(d)
        return d
      })
      const gulls = [0, 1, 2, 3].map((i) => {
        const b = bird('#f7f3fb')
        b.group.position.set(rnd(-3, 3), 2.5 + i * 0.7, 6 + i * 1.5)
        g.add(b.group)
        return b
      })
      g.position.set(off(side, rnd(20, 34)), 0.1, ctx.z)
      return scenery('tractor-field', g, (dt, t) => {
        g.position.z -= 3.2 * dt
        for (const w of wheels) w.rotation.x -= dt * 4
        dust.forEach((d, i) => d.scale.setScalar(1.5 + i * 0.9 + Math.sin(t * 2 + i) * 0.3))
        gulls.forEach((b, i) => {
          b.group.position.y = 2.5 + i * 0.7 + Math.sin(t * 2 + i * 2) * 0.6
          b.group.position.x += Math.sin(t * 1.3 + i) * dt
          b.wings.forEach((w, k) => (w.rotation.z = Math.sin(t * 10 + i) * 0.7 * (k ? 1 : -1)))
        })
      })
    },
  },
  {
    id: 'wolves',
    label: 'Wolf pack',
    biomes: ['forest', 'snow', 'ridge'],
    weight: 2.5,
    make: (ctx) => {
      ctx.sound('howl')
      const pack = Array.from({ length: 2 + Math.floor(Math.random() * 3) }, wolf)
      return crossing('wolves', pack, 7, -Math.max(30, ctx.speed * 4.5), 0.1, 3.5)
    },
  },
  {
    id: 'bear',
    label: 'Bear',
    biomes: ['forest', 'snow'],
    weight: 2,
    make: (ctx) => {
      const model = bear()
      const g = model.group
      const side = either()
      g.position.set(off(side, rnd(2.5, 5)), 0, ctx.z)
      g.rotation.y = side * 2.2
      let up = 0
      let growled = false
      return scenery('bear', g, (dt, t) => {
        // Rears up on its hind legs to get a better look as the rider comes close.
        const want = g.position.z > -38 && g.position.z < 6 ? 1 : 0
        up += (want - up) * Math.min(1, dt * 2.5)
        model.body.rotation.x = up * 1.05
        model.body.position.set(0, up * 0.75, up * 0.5)
        model.head.rotation.x = -up * 0.7 + Math.sin(t * 2) * 0.06
        model.head.rotation.y = Math.sin(t * 0.9) * 0.3 * (1 - up)
        model.legs[0].rotation.x = up * (-0.8 + Math.sin(t * 5) * 0.3)
        model.legs[1].rotation.x = up * (-0.8 - Math.sin(t * 5) * 0.3)
        if (up > 0.6 && !growled) {
          growled = true
          ctx.sound('roar', 0.4)
        }
      })
    },
  },
  {
    id: 'helicopter',
    label: 'Helicopter',
    biomes: null,
    weight: 2.5,
    make: (ctx) => {
      const g = new THREE.Group()
      const color = pick(['#f0627e', '#ffd97a', '#7fd6c2', '#f7f3fb'])
      g.add(part(GEO.ico1, color, [0, 0, -0.6], [2.4, 2.2, 3.6]))
      g.add(part(GEO.box, '#dfe8ff', [0, 0.25, -1.9], [1.7, 1.0, 1.2], [0.5, 0, 0]))
      g.add(part(GEO.box, color, [0, 0.3, 2.6], [0.5, 0.5, 4.5]))
      g.add(part(GEO.box, color, [0, 1.0, 4.6], [0.14, 1.5, 0.8], [-0.4, 0, 0]))
      g.add(part(GEO.box, '#6b6484', [0, 1.25, -0.5], [0.3, 0.5, 0.3]))
      for (const s of [-1, 1]) {
        g.add(part(GEO.box, '#6b6484', [s * 1.0, -1.5, -0.6], [0.1, 0.1, 3.4]))
        for (const z of [-1.5, 0.4]) g.add(part(GEO.box, '#6b6484', [s * 0.85, -1.15, z], [0.08, 0.8, 0.08], [0, 0, s * 0.35]))
      }
      const rotor = new THREE.Group()
      rotor.position.set(0, 1.55, -0.5)
      for (let i = 0; i < 2; i++) rotor.add(part(GEO.box, '#3b3560', [0, 0, 0], [10.5, 0.06, 0.4], [0, (i * Math.PI) / 2, 0]))
      const tail = new THREE.Group()
      tail.position.set(0.3, 1.2, 4.7)
      tail.add(part(GEO.box, '#3b3560', [0, 0, 0], [0.05, 2.2, 0.2]))
      g.add(rotor, tail)
      // Follows the road towards the rider, low enough to feel it.
      const lane = rnd(-25, 25)
      const height = rnd(24, 40)
      g.position.set(lane, height, -480)
      g.rotation.y = Math.PI
      g.rotation.x = -0.14
      let beat = 0
      return {
        kind: 'helicopter',
        group: g,
        update: (dt) => {
          g.position.z += 42 * dt
          g.position.y = height + Math.sin(g.position.z * 0.02) * 2
          rotor.rotation.y += dt * 30
          tail.rotation.x += dt * 40
          const close = Math.max(0, 1 - Math.hypot(g.position.x, g.position.z) / 260)
          beat -= dt
          if (beat <= 0 && close > 0) {
            beat = 0.085
            ctx.sound('chop', close)
          }
          ctx.shake(Math.max(0, close - 0.75) * 0.9)
          return g.position.z < 300
        },
      }
    },
  },
  {
    id: 'ufo',
    label: 'UFO',
    biomes: null,
    weight: 0.7,
    make: (ctx) => {
      const g = new THREE.Group()
      g.add(part(GEO.cyl8, '#c9cde0', [0, 0, 0], [11, 0.9, 11]))
      g.add(part(GEO.cone, '#aab0cc', [0, -0.9, 0], [8, 1.2, 8], [Math.PI, 0, 0]))
      g.add(part(GEO.ico1, '#9fe8d6', [0, 0.9, 0], [5, 3.4, 5], [0, 0, 0], '#3fa890'))
      const lights = Array.from({ length: 10 }, (_, i) => {
        const m = new THREE.Mesh(GEO.ico, new THREE.MeshBasicMaterial({ color: '#ffd97a' }))
        const a = (i / 10) * Math.PI * 2
        m.position.set(Math.cos(a) * 5.1, -0.2, Math.sin(a) * 5.1)
        m.scale.setScalar(0.7)
        g.add(m)
        return m
      })
      const beam = new THREE.Mesh(GEO.cone, glow('#bfffe8', 0.28))
      beam.scale.set(9, 30, 9)
      beam.position.y = -16
      g.add(beam)
      // Over a field it helps itself to a cow.
      const cow = new THREE.Group()
      if (ctx.biome === 'field' || ctx.biome === 'meadow') {
        cow.add(part(GEO.box, '#fdf4e6', [0, 0, 0], [0.8, 0.8, 1.7]))
        cow.add(part(GEO.box, '#4a4468', [0.1, 0.1, 0.3], [0.82, 0.5, 0.6]))
        cow.add(part(GEO.box, '#fdf4e6', [0, 0.3, -1.0], [0.5, 0.5, 0.6]))
        for (const x of [-0.3, 0.3]) for (const z of [-0.6, 0.6]) cow.add(part(GEO.box, '#fdf4e6', [x, -0.7, z], [0.16, 0.7, 0.16]))
        cow.position.y = -29
        g.add(cow)
      }
      const side = either()
      const height = 30
      g.position.set(off(side, rnd(35, 60)), height, ctx.z)
      let leaving = 0
      ctx.sound('ufo')
      return scenery('ufo', g, (dt, t) => {
        g.rotation.y += dt * 0.8
        lights.forEach((m, i) => (m.material as THREE.MeshBasicMaterial).color.setHSL((t * 0.4 + i / 10) % 1, 0.8, 0.7))
        ;(beam.material as THREE.MeshBasicMaterial).opacity = 0.22 + Math.sin(t * 6) * 0.06
        cow.position.y = Math.min(-3, -29 + t * 2.2)
        cow.rotation.set(t * 0.7, t * 0.5, 0)
        // Once the rider has had a good look, it leaves the way these things do.
        if (g.position.z > -30 || leaving > 0) {
          leaving += dt
          g.position.y = height + leaving * leaving * 60
          g.position.x += side * leaving * 40 * dt
          beam.visible = false
          cow.visible = false
        } else {
          g.position.y = height + Math.sin(t * 1.7) * 1.2
        }
      })
    },
  },
  {
    id: 'dragon',
    label: 'Dragon',
    biomes: ['ridge', 'forest', 'meadow', 'field', 'desert', 'snow', 'wasteland', 'lake'],
    weight: 0.6,
    make: (ctx) => {
      const g = new THREE.Group()
      const C = pick(['#d9455f', '#5fae9a', '#8f6fd0'])
      const BELLY = '#ffd97a'
      g.add(part(GEO.dodeca, C, [0, 0, 0], [3.2, 2.6, 7]))
      g.add(part(GEO.box, BELLY, [0, -1.0, 0], [2.2, 0.6, 5.5]))
      const neck = new THREE.Group()
      neck.position.set(0, 0.4, -3.2)
      neck.add(part(GEO.box, C, [0, 0.6, -1.5], [1.2, 1.2, 3.6], [0.35, 0, 0]))
      const head = new THREE.Group()
      head.position.set(0, 1.5, -3.6)
      head.add(part(GEO.box, C, [0, 0, -0.6], [1.5, 1.2, 2.4]))
      head.add(part(GEO.box, C, [0, -0.3, -2.2], [1.1, 0.7, 1.4]))
      for (const s of [-1, 1]) {
        head.add(part(GEO.cone4, '#fdf4e6', [s * 0.5, 0.9, 0.3], [0.3, 1.3, 0.3], [-0.6, 0, s * 0.2]))
        head.add(part(GEO.box, '#ffd97a', [s * 0.76, 0.2, -0.9], [0.05, 0.25, 0.4], [0, 0, 0], '#ffb020'))
      }
      const fire = new THREE.Mesh(GEO.cone, glow('#ffb347', 0.85))
      fire.rotation.x = Math.PI / 2
      fire.position.set(0, -0.4, -7)
      const fireCore = new THREE.Mesh(GEO.cone, glow('#fff3a0', 0.9))
      fireCore.rotation.x = Math.PI / 2
      fireCore.position.set(0, -0.4, -5.6)
      head.add(fire, fireCore)
      neck.add(head)
      const tail = new THREE.Group()
      tail.position.set(0, 0, 3.2)
      tail.add(part(GEO.cone, C, [0, 0, 4], [1.8, 8.5, 1.8], [Math.PI / 2, 0, 0]))
      tail.add(part(GEO.cone4, BELLY, [0, 0, 8.4], [2.2, 1.6, 0.3], [Math.PI / 2, 0, 0]))
      for (let i = 0; i < 6; i++) g.add(part(GEO.cone4, BELLY, [0, 1.5, -2.2 + i * 0.9], [0.4, 0.9, 0.6]))
      const wings = [-1, 1].map((s) => {
        const wing = new THREE.Group()
        wing.position.set(s * 1.3, 0.8, -0.5)
        wing.add(part(GEO.box, C, [s * 4.5, 0, 0], [9, 0.25, 0.5]))
        wing.add(part(GEO.box, BELLY, [s * 4.2, -0.05, 2.2], [8, 0.08, 4.2], [0, s * 0.18, 0]))
        wing.add(part(GEO.box, BELLY, [s * 8, -0.05, 1.2], [3, 0.08, 2.6], [0, s * 0.5, 0]))
        g.add(wing)
        return wing
      })
      g.add(neck, tail)
      g.scale.setScalar(2)
      // Crosses the road ahead at an angle, low over the treetops.
      const dir = either()
      const heading = dir * rnd(0.9, 1.3)
      g.rotation.y = -(Math.PI - heading)
      g.position.set(-dir * 230, rnd(30, 40), -rnd(230, 280))
      const v = 30
      let roared = false
      return {
        kind: 'dragon',
        group: g,
        update: (dt, scroll) => {
          const t = performance.now() / 1000
          g.position.x += Math.sin(heading) * v * dt
          g.position.z += scroll * 0.5 + Math.cos(heading) * v * dt
          const flap = Math.sin(t * 3.2)
          wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * (flap * 0.55 - 0.1)))
          g.position.y += flap * 2.2 * dt
          tail.rotation.y = Math.sin(t * 1.6) * 0.3
          neck.rotation.y = Math.sin(t * 0.7) * 0.2
          // A burst of fire as it passes over the road.
          const breathing = Math.abs(g.position.x) < 70
          const len = breathing ? 9 + Math.sin(t * 30) * 1.5 : 0.001
          fire.visible = fireCore.visible = breathing
          fire.scale.set(2.6, len, 2.6)
          fireCore.scale.set(1.3, len * 0.7, 1.3)
          if (breathing && !roared) {
            roared = true
            ctx.sound('dragon', 0.8)
          }
          if (breathing) ctx.shake(0.25)
          return Math.abs(g.position.x) < 420
        },
      }
    },
  },
  {
    id: 'climbers',
    label: 'Climbers',
    biomes: ['ridge'],
    weight: 4,
    make: (ctx) => {
      const g = new THREE.Group()
      const side = either()
      // Their own peak, rising out of the valley beside the road, with a snowy summit to stand on.
      const TOP = 10
      const APEX = TOP - 0.2
      g.add(part(GEO.cone, '#b9b4d6', [0, APEX - 22, 0], [34, 44, 30], [0, 0.6, 0]))
      g.add(part(GEO.cone, '#a9a6cc', [5, APEX - 30, 6], [26, 40, 24], [0, 1.4, 0.06]))
      g.add(part(GEO.cone, '#f7f3fb', [0, APEX - 3, 0], [9.6, 6, 8.6], [0, 0.6, 0]))
      g.add(part(GEO.ico1, '#f7f3fb', [0, TOP - 0.75, 0], [2.7, 1.5, 2.6], [0, 0.4, 0]))
      // They made it: the flag is planted and everybody is cheering.
      const flag = flagpole(-side)
      flag.group.position.set(0, TOP, 0)
      g.add(flag.group)
      const team = [0, 1, 2].map((i) => {
        const p = person()
        const a = (i / 3) * Math.PI * 2 + 0.5
        p.group.position.set(Math.cos(a) * 0.85, TOP - 0.1, Math.sin(a) * 0.85)
        // Looking out over the valley, towards the road.
        p.group.rotation.y = side * (Math.PI / 2) + (i - 1) * 0.5
        p.group.scale.setScalar(1.25)
        g.add(p.group)
        return p
      })
      g.position.set(off(side, 30), 0, ctx.z)
      return scenery(
        'climbers',
        g,
        (dt, t) => {
          flag.animate(t, dt)
          team.forEach((c, i) => {
            // Both arms up, waving, with a little jump now and then.
            c.arms[0].rotation.z = 0.4 + Math.sin(t * 6 + i * 2) * 0.4
            c.arms[1].rotation.z = -0.4 - Math.sin(t * 6 + i * 2 + 1) * 0.4
            c.group.position.y = TOP - 0.1 + Math.max(0, Math.sin(t * 3 + i * 2.1)) * 0.25
          })
        },
        () => flag.group.traverse((o) => o.userData.own && (o as THREE.Mesh).geometry.dispose()),
      )
    },
  },
  {
    id: 'avalanche',
    label: 'Avalanche',
    biomes: ['ridge'],
    weight: 1.2,
    make: (ctx) => {
      const g = new THREE.Group()
      const side = either()
      const blobs = Array.from({ length: 26 }, (_, i) => {
        const m = puff(i % 3 ? '#fbfaff' : '#e6eaf8', 0, 0, 0, rnd(3, 8))
        g.add(m)
        return { m, lag: rnd(0, 1), z: rnd(-22, 22), spread: rnd(0.6, 1.4) }
      })
      g.position.set(0, 0, ctx.z + 60)
      let started = false
      let t0 = 0
      return scenery('avalanche', g, (dt, t) => {
        // Waits until it is in clear view, then lets go.
        if (!started && g.position.z < -150) return
        if (!started) {
          ctx.sound('avalanche', 0.6)
          t0 = t
        }
        started = true
        const run = Math.min(1, (t - t0) / 16)
        for (const b of blobs) {
          const f = Math.max(0, Math.min(1, run * 1.5 - b.lag * 0.5))
          // Down the far mountain wall, from the heights to the valley floor.
          const d = 100 - f * 58
          const y = -24 + Math.max(0, d - 40) * 1.3 + 3
          b.m.position.set(off(side, d), y + Math.sin(t * 5 + b.lag * 9) * 1.5, b.z * (0.4 + f * b.spread))
          b.m.scale.setScalar((2 + f * 9) * (0.6 + b.lag * 0.6))
          b.m.rotation.x += dt * 2
          b.m.visible = f > 0.01
        }
        if (run < 1) ctx.shake(0.3 * near(g, 600))
      })
    },
  },
  {
    id: 'tornado',
    label: 'Tornado',
    biomes: ['desert', 'wasteland'],
    weight: 1.5,
    make: (ctx) => {
      const g = new THREE.Group()
      const side = either()
      const rings = Array.from({ length: 16 }, (_, i) => {
        const m = new THREE.Mesh(GEO.cyl8, glow(i % 2 ? '#d9c39a' : '#c9ae82', 0.72))
        const w = 3 + i * i * 0.11 + i * 0.5
        m.scale.set(w, 4.2, w)
        g.add(m)
        return m
      })
      const debris = Array.from({ length: 14 }, () => {
        const m = part(pick([GEO.box, GEO.dodeca]), pick(['#8a5a4a', '#b9a078', '#6b6484']), [0, 0, 0], [rnd(0.4, 1.2), rnd(0.3, 0.8), rnd(0.4, 1.2)])
        g.add(m)
        return { m, a: rnd(0, 6), h: rnd(1, 40), r: rnd(0.8, 1.6), v: rnd(2, 4) }
      })
      const dust = new THREE.Mesh(GEO.ico1, glow('#e3caa6', 0.5))
      dust.scale.set(22, 6, 22)
      g.add(dust)
      const d0 = rnd(55, 90)
      g.position.set(off(side, d0), 0, ctx.z)
      ctx.sound('rumble', 0.5)
      return scenery('tornado', g, (dt, t) => {
        g.position.x = off(side, d0 + Math.sin(t * 0.25) * 18)
        g.position.z -= Math.sin(t * 0.17) * 3 * dt
        rings.forEach((m, i) => {
          const sway = Math.sin(t * 1.1 + i * 0.35) * (0.4 + i * 0.35)
          m.position.set(sway, 2 + i * 4, Math.cos(t * 0.9 + i * 0.3) * (0.3 + i * 0.3))
          m.rotation.y += dt * (5 - i * 0.2)
        })
        for (const b of debris) {
          b.a += dt * b.v
          b.h += dt * 3
          if (b.h > 55) b.h = 1
          const r = (2.5 + b.h * 0.42) * b.r
          b.m.position.set(Math.cos(b.a) * r, b.h, Math.sin(b.a) * r)
          b.m.rotation.x += dt * 4
        }
        dust.rotation.y += dt * 2
      })
    },
  },
  {
    id: 'techno',
    label: 'Forest techno party',
    biomes: ['forest'],
    weight: 1.5,
    make: (ctx) => {
      const g = new THREE.Group()
      const side = either()
      // Stage with the DJ, two speaker stacks, a canopy and lights.
      g.add(part(GEO.box, '#4a4468', [5, 0.4, 0], [3, 0.8, 5]))
      g.add(part(GEO.box, '#3b3560', [4.2, 1.3, 0], [0.9, 1, 2.4]))
      g.add(part(GEO.box, '#dcd9ee', [4.1, 1.83, 0], [0.8, 0.06, 2]))
      const dj = person()
      dj.group.position.set(5.2, 0.8, 0)
      dj.group.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2
      g.add(dj.group)
      const cones = [-1, 1].map((s) => {
        for (let k = 0; k < 3; k++) g.add(part(GEO.box, '#3b3560', [4.4, 0.75 + k * 1.5, s * 3.6], [1.4, 1.45, 1.6]))
        return [0, 1, 2].map((k) => {
          const c = part(GEO.cyl8, '#8f8aa8', [3.66, 0.75 + k * 1.5, s * 3.6], [1.0, 0.08, 1.0], [0, 0, Math.PI / 2])
          g.add(c)
          return c
        })
      })
      for (const s of [-1, 1]) g.add(part(GEO.box, '#6b6484', [5.4, 2.6, s * 2.3], [0.14, 5.2, 0.14]))
      g.add(part(GEO.box, '#f08aa0', [5.2, 5.2, 0], [3.2, 0.12, 5.4], [0, 0, 0.1]))
      const COLORS = ['#ff4fa3', '#4fd8ff', '#7dff6b', '#ffe14f', '#b46bff']
      const lasers = Array.from({ length: 6 }, (_, i) => {
        const pivot = new THREE.Group()
        pivot.position.set(5, 5, (i - 2.5) * 0.9)
        const m = new THREE.Mesh(GEO.box, glow(COLORS[i % COLORS.length], 0.6))
        m.scale.set(0.09, 0.09, 26)
        m.position.z = -13
        pivot.add(m)
        g.add(pivot)
        return pivot
      })
      const lamp = new THREE.PointLight('#ff4fa3', 0, 26, 1.6)
      lamp.position.set(2, 3.5, 0)
      g.add(lamp)
      const crowd = Array.from({ length: 9 }, () => {
        const p = person()
        p.group.position.set(rnd(-4.5, 2.2), 0, rnd(-4, 4))
        p.group.rotation.y = (side > 0 ? -Math.PI / 2 : Math.PI / 2) + rnd(-0.5, 0.5)
        g.add(p.group)
        return { ...p, phase: rnd(0, 0.4), jump: rnd(0.15, 0.4) }
      })
      // Mirror for the left side of the road: the stage always backs onto the woods.
      g.scale.x = side
      g.position.set(off(side, 8), 0, ctx.z)
      // The track runs at 124 BPM, and so do the lights and the dancers.
      const BEAT = 60 / 124
      return scenery('techno', g, (_dt, t) => {
        // Heard from far off through the trees, swelling as the bike rides by and fading away behind.
        const loud = near(g, 200)
        if (loud > 0) ctx.sound('techno', loud * loud * 0.9, panOf(g))
        const pulse = Math.max(0, 1 - ((t % BEAT) / BEAT) * 2.2)
        cones.flat().forEach((c) => c.scale.set(1 + pulse * 0.25, 0.08, 1 + pulse * 0.25))
        lasers.forEach((p, i) => p.rotation.set(-0.15 + Math.sin(t * 1.3 + i) * 0.35, Math.PI / 2 + Math.sin(t * 0.9 + i * 1.7) * 0.9, 0))
        lamp.color.set(COLORS[Math.floor(t / BEAT) % COLORS.length])
        lamp.intensity = 40 + pulse * 160
        dj.arms[0].rotation.z = 0.2 + pulse * 0.4
        dj.group.position.y = 0.8 + pulse * 0.08
        for (const c of crowd) {
          const hop = Math.max(0, Math.sin(((t + c.phase) / BEAT) * Math.PI))
          c.group.position.y = hop * c.jump
          c.arms[0].rotation.z = 0.25 + hop * 0.25
          c.arms[1].rotation.z = -0.25 - hop * 0.25
        }
      })
    },
  },
  {
    id: 'campfire',
    label: 'Forest campfire',
    biomes: ['forest', 'lake', 'snow'],
    weight: 3,
    make: (ctx) => {
      const g = new THREE.Group()
      const side = either()
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        g.add(part(GEO.dodeca, '#cbc5e8', [Math.cos(a) * 0.75, 0.1, Math.sin(a) * 0.75], [0.4, 0.3, 0.4], [a, a * 2, 0]))
      }
      for (let i = 0; i < 4; i++) g.add(part(GEO.cyl, '#8a5a4a', [0, 0.3, 0], [0.16, 1.2, 0.16], [0.9, (i * Math.PI) / 2, 0]))
      const flames = [0, 1, 2].map((i) => {
        const m = new THREE.Mesh(GEO.cone, new THREE.MeshBasicMaterial({ color: ['#ffb347', '#ff7a3c', '#fff3a0'][i] }))
        m.position.set((i - 1) * 0.16, 0.6, (i % 2) * 0.14)
        g.add(m)
        return m
      })
      const light = new THREE.PointLight('#ff9a4a', 60, 20, 1.7)
      light.position.set(0, 1.2, 0)
      g.add(light)
      const smoke = [0, 1, 2, 3].map((i) => {
        const m = new THREE.Mesh(GEO.ico1, glow('#e6e2f0', 0.4))
        g.add(m)
        return { m, h: i * 1.6 }
      })
      // Logs to sit on, with friends on them; one has a guitar.
      const friends = [0, 1, 2, 3].map((i) => {
        const a = -0.9 + i * 0.75 + (side > 0 ? 0 : Math.PI)
        const x = Math.cos(a) * 2.6
        const z = Math.sin(a) * 2.6
        g.add(part(GEO.cyl, '#b98a7a', [x, 0.22, z], [0.45, 1.6, 0.45], [Math.PI / 2, 0, a]))
        const p = person()
        p.group.position.set(x, -0.38, z)
        p.group.rotation.y = Math.atan2(x, z)
        p.arms[0].rotation.z = 2.5
        p.arms[1].rotation.z = -2.5
        g.add(p.group)
        return p
      })
      friends[1].group.add(part(GEO.box, '#e0a060', [0, 1.05, -0.24], [0.5, 0.36, 0.12], [0, 0, 0.5]))
      friends[1].group.add(part(GEO.box, '#8a5a4a', [0.4, 1.3, -0.24], [0.6, 0.07, 0.06], [0, 0, 0.5]))
      const tent = part(GEO.prism, pick(['#f0627e', '#7fd6c2', '#ffd97a']), [side * 4.2, 0.45, 2.5], [2, 2.6, 1.8], [-Math.PI / 2, 0.5, 0])
      g.add(tent)
      g.position.set(off(side, rnd(5, 8)), 0, ctx.z)
      return scenery('campfire', g, (dt, t) => {
        flames.forEach((m, i) => m.scale.set(0.45 - i * 0.08, 0.9 + Math.sin(t * (11 + i * 5) + i) * 0.3, 0.45 - i * 0.08))
        light.intensity = 50 + Math.sin(t * 13) * 12 + Math.sin(t * 7.3) * 8
        for (const s of smoke) {
          s.h = (s.h + dt * 1.2) % 6.5
          s.m.position.set(Math.sin(s.h * 0.8) * 0.5, 1.2 + s.h, s.h * 0.25)
          s.m.scale.setScalar(0.4 + s.h * 0.28)
          ;(s.m.material as THREE.MeshBasicMaterial).opacity = 0.4 * (1 - s.h / 6.5)
        }
        friends[1].arms[0].rotation.set(0.9, 0, 2.2 + Math.sin(t * 9) * 0.15)
        if (near(g, 26) > 0 && Math.floor(t * 2) !== Math.floor((t - dt) * 2)) ctx.sound('strum', near(g, 26))
      })
    },
  },
  {
    id: 'treehouse',
    label: 'Treehouse',
    biomes: ['forest'],
    weight: 3,
    make: (ctx) => {
      const g = new THREE.Group()
      const side = either()
      g.add(part(GEO.taper, '#b98a7a', [0, 5, 0], [1.9, 10.4, 1.9]))
      for (let i = 0; i < 6; i++) g.add(part(GEO.ico, pick(['#d6e58c', '#c8dd80', '#bcd884']), [rnd(-3, 3), 10.5 + rnd(0, 3), rnd(-3, 3)], [rnd(4.5, 7), rnd(3.5, 5), rnd(4.5, 7)], [0, rnd(0, 3), 0]))
      // Platform, cabin, railing, ladder and a rope swing.
      g.add(part(GEO.box, '#dd967f', [0, 5.2, 0], [5, 0.2, 4.6]))
      for (const [x, z] of [[-2.2, -2], [2.2, -2], [-2.2, 2], [2.2, 2]] as const) g.add(part(GEO.box, '#b98a7a', [x * 0.6, 3.6, z * 0.6], [0.16, 3.6, 0.16], [z * 0.14, 0, -x * 0.14]))
      g.add(part(GEO.box, '#f0b093', [0.5, 6.7, 0], [3.2, 2.8, 3.2]))
      g.add(part(GEO.prism, '#f0627e', [0.5, 8.75, 0], [4.4, 3.8, 1.8], [-Math.PI / 2, 0, Math.PI / 2]))
      const window = new THREE.Mesh(GEO.box, new THREE.MeshLambertMaterial({ color: '#fff3c4', emissive: '#ffd97a', emissiveIntensity: 0.4 }))
      window.position.set(-side * 1.12, 6.9, 0.6)
      window.scale.set(0.06, 0.9, 0.9)
      g.add(window)
      g.add(part(GEO.box, '#8a5a4a', [-side * 1.12, 6.4, -0.8], [0.06, 1.8, 0.8]))
      for (const z of [-2.2, 2.2]) g.add(part(GEO.box, '#dd967f', [0, 5.9, z], [5, 0.1, 0.1]))
      g.add(part(GEO.box, '#dd967f', [-side * 2.45, 5.9, 0], [0.1, 0.1, 4.6]))
      for (const z of [-0.3, 0.3]) g.add(part(GEO.box, '#b98a7a', [-side * 2.7, 2.6, 1.4 + z], [0.1, 5.4, 0.1], [0, 0, side * 0.1]))
      for (let y = 0.6; y < 5; y += 0.7) g.add(part(GEO.box, '#b98a7a', [-side * (2.96 - y * 0.1), y, 1.4], [0.08, 0.08, 0.7]))
      const swing = new THREE.Group()
      swing.position.set(side * 0.5, 5.1, -3.4)
      for (const x of [-0.35, 0.35]) swing.add(part(GEO.box, '#fdf4e6', [x, -1.9, 0], [0.04, 3.8, 0.04]))
      swing.add(part(GEO.box, '#dd967f', [0, -3.8, 0], [0.9, 0.08, 0.3]))
      g.add(part(GEO.box, '#b98a7a', [side * 0.5, 5.1, -2.8], [0.2, 0.2, 2.2]), swing)
      const kid = person()
      kid.group.scale.setScalar(0.7)
      kid.group.position.set(-side * 1.9, 5.3, -1.3)
      kid.group.rotation.y = side * (Math.PI / 2)
      g.add(kid.group)
      g.position.set(off(side, rnd(6, 8)), 0, ctx.z)
      return scenery('treehouse', g, (_dt, t) => {
        swing.rotation.x = Math.sin(t * 1.6) * 0.3
        const close = Math.abs(g.position.z) < 50
        kid.arms[0].rotation.z = close ? 0.5 + Math.sin(t * 9) * 0.5 : 2.9
        kid.arms[1].rotation.z = -2.9
        ;(window.material as THREE.MeshLambertMaterial).emissiveIntensity = 0.3 + ctx.night * 2.5
      })
    },
  },
  {
    id: 'harvester',
    label: 'Forest machine felling trees',
    biomes: ['forest', 'snow'],
    weight: 2.5,
    make: (ctx) => {
      const g = new THREE.Group()
      const side = either()
      const GREEN = '#5fae7a'
      // Six-wheeled harvester with a cab and a crane.
      g.add(part(GEO.box, GREEN, [0, 1.5, 1.5], [2.4, 1.2, 3.4]))
      g.add(part(GEO.box, GREEN, [0, 1.3, -1.8], [2.2, 0.9, 2.6]))
      g.add(part(GEO.box, '#dfe8ff', [0, 2.9, -1.6], [1.9, 1.6, 2]))
      g.add(part(GEO.box, '#3b3560', [0, 3.76, -1.6], [2.1, 0.14, 2.2]))
      for (const s of [-1, 1]) for (const z of [-2.2, 0.6, 2.4]) g.add(wheel(s * 1.3, 0.8, z, 1.6, 0.6))
      const crane = new THREE.Group()
      crane.position.set(0, 2.2, 1.6)
      crane.add(part(GEO.box, '#ffd97a', [0, 2.2, 0], [0.4, 4.6, 0.4], [0, 0, 0]))
      const arm = new THREE.Group()
      arm.position.set(0, 4.4, 0)
      arm.add(part(GEO.box, '#ffd97a', [3.2, 0, 0], [6.6, 0.34, 0.34]))
      const headUnit = new THREE.Group()
      headUnit.position.set(6.4, -0.3, 0)
      headUnit.add(part(GEO.box, '#3b3560', [0, -0.9, 0], [0.9, 1.7, 0.9]))
      headUnit.add(part(GEO.box, '#f0627e', [0, -1.5, 0.3], [1.1, 0.3, 0.5]))
      // The trunk it is holding, being fed through and cut to length.
      const trunk = part(GEO.cyl, '#b98a7a', [0, -1, 0], [0.5, 9, 0.5], [0, 0, Math.PI / 2])
      headUnit.add(trunk)
      arm.add(headUnit)
      crane.add(arm)
      g.add(crane)
      // Logs already cut, stumps, and one tree that comes down as the rider passes.
      for (let i = 0; i < 9; i++) g.add(part(GEO.cyl, i % 2 ? '#b98a7a' : '#c79a86', [-5 + (i % 3) * 0.6 - Math.floor(i / 6) * 0.3, 0.35 + Math.floor(i / 3) * 0.55, -4 + (i % 2) * 0.1], [0.55, 4.5, 0.55], [Math.PI / 2, 0, 0]))
      for (let i = 0; i < 4; i++) {
        const x = 5 + i * 2.2
        const z = -3 + (i % 2) * 5
        g.add(part(GEO.cyl, '#b98a7a', [x, 0.25, z], [0.6, 0.5, 0.6]), part(GEO.cyl, '#f0d8c0', [x, 0.51, z], [0.5, 0.02, 0.5]))
      }
      const falling = new THREE.Group()
      falling.position.set(8, 0.5, 5)
      falling.add(part(GEO.cyl, '#c2907f', [0, 3, 0], [0.4, 6, 0.4]))
      for (let i = 0; i < 3; i++) falling.add(part(GEO.cone, '#7fc4a3', [0, 5 + i * 2, 0], [4 - i * 0.9, 3.4, 4 - i * 0.9]))
      g.add(falling)
      g.scale.x = side
      g.position.set(off(side, rnd(7, 9)), 0, ctx.z)
      g.rotation.y = rnd(-0.3, 0.3)
      let fall = 0
      return scenery('harvester', g, (dt, t) => {
        crane.rotation.y = 0.3 + Math.sin(t * 0.5) * 0.35
        arm.rotation.z = -0.25 + Math.sin(t * 0.8) * 0.12
        trunk.position.x = ((t * 1.4) % 4) - 2
        // The saw runs all the time, louder the nearer the machine; it fades away once passed.
        const loud = near(g, 90)
        if (loud > 0) ctx.sound('chainsaw', loud * loud * 0.8, panOf(g))
        if (g.position.z > -45) {
          if (fall === 0) ctx.sound('crack', near(g, 90))
          fall = Math.min(1, fall + dt * 0.45)
          falling.rotation.z = -fall * fall * 1.5
          if (fall >= 1 && falling.userData.done !== true) {
            falling.userData.done = true
            ctx.sound('thud', near(g, 90))
          }
        }
      })
    },
  },
  {
    id: 'knights',
    label: 'Knights fighting',
    biomes: ['meadow', 'field', 'forest', 'ridge'],
    weight: 0.8,
    make: (ctx) => {
      const g = new THREE.Group()
      const side = either()
      const a = knight('#f0627e')
      const b = knight('#6f86e8')
      a.group.position.z = 1.15
      b.group.position.z = -1.15
      b.group.rotation.y = Math.PI
      g.add(a.group, b.group)
      // Their pavilion, banners and a horse waiting it out.
      for (const [x, color] of [[4.5, '#f0627e'], [-0.5, '#6f86e8']] as const) {
        g.add(part(GEO.box, '#dcd9ee', [x * 0.8 + 3, 2, x > 0 ? -5 : 5], [0.08, 4, 0.08]))
        g.add(part(GEO.box, color, [x * 0.8 + 3.45, 3.4, x > 0 ? -5 : 5], [0.9, 1.1, 0.04]))
      }
      g.add(part(GEO.cyl8, '#fdf4e6', [6, 1, 0], [3.4, 2, 3.4]))
      g.add(part(GEO.cone, '#f0627e', [6, 2.9, 0], [4, 1.9, 4]))
      g.add(part(GEO.box, '#3b3560', [4.32, 0.8, 0], [0.06, 1.5, 0.9]))
      g.position.set(off(side, rnd(4, 7)), 0, ctx.z)
      g.scale.x = side
      g.rotation.y = rnd(-0.4, 0.4)
      let last = 0
      return scenery('knights', g, (_dt, t) => {
        // Trading blows: each swings in turn while the other takes it on the shield.
        const beat = t * 2.4
        const swingA = Math.max(0, Math.sin(beat))
        const swingB = Math.max(0, Math.sin(beat + Math.PI))
        a.sword.rotation.x = 1.2 - swingA * 1.9
        b.sword.rotation.x = 1.2 - swingB * 1.9
        a.shield.rotation.x = swingB * 0.7
        b.shield.rotation.x = swingA * 0.7
        a.group.position.z = 1.15 - swingA * 0.25 + swingB * 0.12
        b.group.position.z = -1.15 + swingB * 0.25 - swingA * 0.12
        a.group.rotation.x = -swingA * 0.12
        b.group.rotation.x = -swingB * 0.12
        const hit = Math.floor(beat / Math.PI + 0.5)
        if (hit !== last) {
          last = hit
          const loud = near(g, 60)
          if (loud > 0) ctx.sound('sword', loud * 0.8, panOf(g))
        }
      })
    },
  },
  {
    id: 'ship',
    label: 'Big ship on the lake',
    biomes: ['lake', 'bridge'],
    weight: 2,
    make: (ctx) => {
      const g = new THREE.Group()
      const hull = pick(['#3b3560', '#d9455f', '#4a6fb0'])
      g.add(part(GEO.box, hull, [0, 2.2, 0], [11, 5, 58]))
      g.add(part(GEO.cone4, hull, [0, 2.2, -33.5], [7.8, 9, 5], [-Math.PI / 2, Math.PI / 4, 0]))
      g.add(part(GEO.box, '#f0627e', [0, 0.3, 0], [11.1, 1.2, 58.1]))
      g.add(part(GEO.box, '#f7f3fb', [0, 8.5, 21], [10, 8, 9]))
      g.add(part(GEO.box, '#9db6ee', [0, 10.5, 16.4], [9, 1.6, 0.2]))
      g.add(part(GEO.box, '#f7f3fb', [0, 13, 21], [12.5, 0.6, 5]))
      g.add(part(GEO.cyl8, '#f0627e', [0, 15.5, 24], [2.6, 5, 2.6]))
      g.add(part(GEO.cyl8, '#3b3560', [0, 17.6, 24], [2.7, 1, 2.7]))
      const COLORS = ['#f0627e', '#8f9fe0', '#ffd97a', '#7fd6c2', '#f5a487', '#6fb1f0']
      for (let row = 0; row < 7; row++) for (let x = -1; x <= 1; x++) {
        const high = 1 + Math.floor(Math.random() * 3)
        for (let k = 0; k < high; k++) g.add(part(GEO.box, pick(COLORS), [x * 3.2, 6 + k * 2.6, -26 + row * 6.2], [3, 2.5, 5.9]))
      }
      const smoke = [0, 1, 2, 3].map((i) => {
        const m = puff('#e6e2f0', 0, 0, 0, 3)
        g.add(m)
        return { m, h: i * 4 }
      })
      const wake = part(GEO.box, '#eaf3ff', [0, -0.25, 34], [9, 0.1, 22])
      g.add(wake)
      const onBridge = ctx.biome === 'bridge'
      const dir = either()
      g.rotation.y = dir > 0 ? 0 : Math.PI
      g.position.set(onBridge ? off(either(), 120) : off(ctx.side, rnd(58, 80)), onBridge ? -9.3 : -0.3, ctx.z - (dir > 0 ? -80 : 60))
      let horn = false
      return {
        kind: 'ship',
        group: g,
        update: (dt, scroll) => {
          g.position.z += scroll - dir * 4.5 * dt
          const t = performance.now() / 1000
          g.position.y = (onBridge ? -9.3 : -0.3) + Math.sin(t * 0.7) * 0.12
          g.rotation.z = Math.sin(t * 0.5) * 0.008
          for (const s of smoke) {
            s.h = (s.h + dt * 2.5) % 16
            s.m.position.set(Math.sin(s.h) * 0.8, 19 + s.h, 24 + s.h * 1.2)
            s.m.scale.setScalar(2 + s.h * 0.45)
          }
          if (!horn && Math.abs(g.position.z) < 90) {
            horn = true
            // A loud recording, and the ship is 60 m or more away: played well down.
            ctx.sound('foghorn', 0.35)
          }
          return g.position.z < 120 && g.position.z > -700
        },
      }
    },
  },
  {
    id: 'shark',
    label: 'Shark in the lake',
    biomes: ['lake'],
    weight: 1.2,
    make: (ctx) => {
      const g = new THREE.Group()
      const fin = new THREE.Group()
      fin.add(part(GEO.cone4, '#77809c', [0, 0.55, 0], [0.16, 1.5, 1.1], [-0.35, 0, 0]))
      fin.add(part(GEO.cone4, '#77809c', [0, 0.2, 2.6], [0.1, 0.7, 0.6], [-0.5, 0, 0]))
      fin.add(part(GEO.box, '#eaf3ff', [0, 0.01, 1.4], [0.9, 0.04, 4.2]))
      fin.add(part(GEO.box, '#5f6a88', [0, -0.2, 0.9], [0.9, 0.3, 4.4]))
      g.add(fin)
      g.position.set(off(ctx.side, 16), -0.32, ctx.z)
      return scenery('shark', g, (dt, t) => {
        // Cruises along the shore in lazy curves, keeping pace with the rider for a while.
        const sx = Math.sin(t * 0.6) * 5
        const dx = Math.cos(t * 0.6) * 5 * 0.6
        fin.position.set(sx * ctx.side, 0, 0)
        g.position.z -= Math.min(6, ctx.speed * 0.8) * dt
        fin.rotation.y = -Math.atan2(dx * ctx.side, 6)
        fin.position.y = Math.sin(t * 0.9) * 0.12
      })
    },
  },
  {
    id: 'swimmers',
    label: 'Swimmers in the lake',
    biomes: ['lake'],
    weight: 3.5,
    make: (ctx) => {
      const g = new THREE.Group()
      const people = Array.from({ length: 2 + Math.floor(Math.random() * 3) }, (_, i) => {
        const s = swimmer()
        s.group.position.set(ctx.side * rnd(0, 9), 0, i * 3.5 + rnd(-1, 1))
        s.group.rotation.y = rnd(0, 6)
        g.add(s.group)
        return { ...s, phase: rnd(0, 6), waves: i === 0 }
      })
      // A buoy, a towel and clothes left on the shore.
      const buoy = part(GEO.ico1, '#f0627e', [ctx.side * 12, 0.1, 5], [0.8, 0.8, 0.8])
      g.add(buoy, part(GEO.box, '#dcd9ee', [ctx.side * 12, 0.9, 5], [0.06, 1.2, 0.06]))
      g.add(part(GEO.box, pick(['#ffd97a', '#f08aa0', '#7fd6c2']), [-ctx.side * 4.5, 0.36, 2], [1, 0.04, 1.9], [0, 0.3, 0]))
      g.position.set(off(ctx.side, 12), -0.3, ctx.z)
      return scenery('swimmers', g, (dt, t) => {
        buoy.position.y = 0.1 + Math.sin(t * 1.4) * 0.08
        for (const p of people) {
          const stroke = t * 3 + p.phase
          p.group.position.y = Math.sin(t * 1.6 + p.phase) * 0.05
          if (p.waves && Math.abs(g.position.z) < 45) {
            // Treading water and waving both arms at the cyclist.
            p.arms.forEach((a, i) => {
              a.position.set((i ? 1 : -1) * 0.32, 0.5, 0)
              a.rotation.set(Math.PI / 2, 0, Math.sin(t * 8 + i) * 0.4)
            })
          } else {
            p.arms.forEach((a, i) => {
              a.position.set((i ? 1 : -1) * 0.3, 0.05 + Math.max(0, Math.sin(stroke + i * Math.PI)) * 0.3, -0.1 - Math.cos(stroke + i * Math.PI) * 0.3)
              a.rotation.set(0, 0, 0)
            })
            p.group.translateZ(-0.5 * dt)
            p.group.rotation.y += dt * 0.12
          }
        }
      })
    },
  },
  {
    id: 'whale',
    label: 'Whale jumping',
    biomes: ['lake', 'bridge'],
    weight: 0.8,
    make: (ctx) => {
      const g = new THREE.Group()
      const whale = new THREE.Group()
      const C = '#4f6f9c'
      whale.add(part(GEO.dodeca, C, [0, 0, 0], [5, 4.4, 13]))
      whale.add(part(GEO.dodeca, '#dfe8f5', [0, -0.9, -0.5], [4.2, 3, 10.5]))
      whale.add(part(GEO.cone, C, [0, 0.2, 8], [3.2, 7, 3.2], [Math.PI / 2, 0, 0]))
      whale.add(part(GEO.box, C, [0, 0.4, 11.6], [7, 0.4, 2.2]))
      for (const s of [-1, 1]) {
        whale.add(part(GEO.box, C, [s * 3.2, -1.2, -2], [3.6, 0.3, 1.6], [0, s * 0.4, s * 0.5]))
        whale.add(part(GEO.box, '#1c2540', [s * 2.0, 0.5, -4.6], [0.1, 0.35, 0.35]))
      }
      const splash = Array.from({ length: 14 }, () => {
        const m = puff('#f3f8ff', 0, 0, 0, 1)
        g.add(m)
        return { m, a: rnd(0, 6), r: rnd(2, 9), v: rnd(5, 12) }
      })
      g.add(whale)
      const onBridge = ctx.biome === 'bridge'
      const water = onBridge ? -9.3 : -0.3
      g.position.set(off(onBridge ? either() : ctx.side, onBridge ? rnd(45, 80) : rnd(40, 60)), water, ctx.z + 120)
      const facing = rnd(0, 6)
      whale.rotation.order = 'YXZ'
      let jump = -1
      let done = 0
      return scenery('whale', g, (dt) => {
        // Waits under the surface until it has an audience, then breaches twice.
        if (jump < 0 && g.position.z > -110 && done < 2) {
          jump = 0
          ctx.sound('splash', 0.7)
        }
        if (jump >= 0) {
          jump += dt / 3.2
          const up = Math.sin(Math.min(1, jump) * Math.PI)
          whale.visible = true
          whale.position.y = -5 + up * 13
          whale.rotation.set(-1.1 + jump * 2.2, facing, jump * 1.5)
          const burst = Math.max(0, jump < 0.3 ? jump / 0.3 : jump > 0.8 ? (1.25 - jump) / 0.45 : 0.3)
          for (const s of splash) {
            const k = jump < 0.5 ? jump : jump - 0.8
            s.m.visible = burst > 0.05
            s.m.position.set(Math.cos(s.a) * s.r * (0.5 + burst), Math.max(0, s.v * k * 2 - 14 * k * k * 2), Math.sin(s.a) * s.r * (0.5 + burst))
            s.m.scale.setScalar(0.6 + burst * 2.4)
          }
          if (jump > 0.82 && jump - dt / 3.2 <= 0.82) ctx.sound('splash', 1)
          if (jump >= 1.25) {
            jump = -1
            done++
          }
        } else {
          whale.visible = false
          for (const s of splash) s.m.visible = false
        }
      })
    },
  },
  {
    id: 'robot',
    label: 'Massive robot',
    biomes: ['industrial'],
    weight: 1.5,
    make: (ctx) => {
      const g = new THREE.Group()
      const side = either()
      const C = pick(['#f5a487', '#8f9fe0', '#ffd97a', '#7fd6c2'])
      const DARK = '#4a4468'
      const torso = new THREE.Group()
      torso.position.y = 20
      torso.add(part(GEO.box, C, [0, 5, 0], [12, 11, 7]))
      torso.add(part(GEO.box, DARK, [0, -1.5, 0], [8, 3, 5]))
      torso.add(part(GEO.box, '#fdf4e6', [0, 6.5, -3.55], [6, 3, 0.2]))
      torso.add(part(GEO.cyl8, '#ffd97a', [-3.5, 3, -3.6], [1.6, 0.3, 1.6], [Math.PI / 2, 0, 0]))
      for (let i = 0; i < 3; i++) torso.add(part(GEO.box, ['#f0627e', '#7fd6c2', '#ffd97a'][i], [1 + i * 1.3, 3, -3.6], [0.8, 0.8, 0.2], [0, 0, 0], ['#a02040', '#2f8f7a', '#b08a20'][i]))
      for (const s of [-1, 1]) torso.add(part(GEO.cyl8, DARK, [s * 4, 11.6, 1.5], [1.4, 5, 1.4]), part(GEO.ico1, '#e6e2f0', [s * 4 + 1, 16 + s, 2], [4, 3, 4]))
      const head = new THREE.Group()
      head.position.y = 13
      head.add(part(GEO.box, C, [0, 0, 0], [5.5, 4.5, 5]))
      head.add(part(GEO.box, DARK, [0, 0.3, -2.55], [4.6, 1.6, 0.2]))
      const eyes = [-1, 1].map((s) => {
        const m = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ color: '#7dfff0' }))
        m.position.set(s * 1.2, 0.3, -2.7)
        m.scale.set(1.2, 0.8, 0.15)
        head.add(m)
        return m
      })
      head.add(part(GEO.box, DARK, [0, 3.2, 0], [0.3, 2.4, 0.3]), part(GEO.ico, '#f0627e', [0, 4.6, 0], [0.9, 0.9, 0.9], [0, 0, 0], '#a02040'))
      torso.add(head)
      const limb = (x: number, y: number, len: number, w: number, hand: boolean) => {
        const pivot = new THREE.Group()
        pivot.position.set(x, y, 0)
        pivot.add(part(GEO.box, DARK, [0, -len * 0.25, 0], [w * 0.7, len * 0.5, w * 0.7]))
        pivot.add(part(GEO.box, C, [0, -len * 0.72, 0], [w, len * 0.5, w]))
        pivot.add(part(GEO.box, hand ? DARK : C, [0, -len - (hand ? 0.5 : 0.2), hand ? 0 : -1.2], hand ? [w * 1.3, 2.4, w * 1.3] : [w * 1.4, 1.6, w * 2.4]))
        return pivot
      }
      const arms = [-1, 1].map((s) => limb(s * 8, 9, 15, 3, true))
      torso.add(...arms)
      const legs = [-1, 1].map((s) => limb(s * 3.2, 20, 18.6, 3.6, false))
      g.add(torso, ...legs)
      // Steps out from between the factories and strides across the road, well ahead.
      g.position.set(ROAD_X - side * 85, 0, ctx.z + 60)
      g.rotation.y = (-side * Math.PI) / 2
      let stepped = 0
      return scenery('robot', g, (dt, t) => {
        // Strides along beside the road, turning its head to keep an eye on the cyclist.
        const stride = t * 1.1
        g.position.x += side * 5 * dt
        g.position.z -= ctx.speed * 0.85 * dt
        if (Math.abs(g.position.x - ROAD_X) > 110) return false
        legs.forEach((l, i) => (l.rotation.x = Math.sin(stride + i * Math.PI) * 0.35))
        arms.forEach((a, i) => (a.rotation.x = -Math.sin(stride + i * Math.PI) * 0.3))
        torso.position.y = 20 + Math.abs(Math.cos(stride)) * 0.9
        torso.rotation.y = Math.sin(stride) * 0.06
        head.rotation.y = -side * (0.9 + Math.sin(t * 0.6) * 0.3)
        eyes.forEach((e) => (e.material as THREE.MeshBasicMaterial).color.setHSL(0.48, 1, 0.6 + Math.sin(t * 5) * 0.15))
        const step = Math.floor(stride / Math.PI)
        if (step !== stepped) {
          stepped = step
          ctx.sound('bigstep', near(g, 320), panOf(g))
        }
        ctx.shake(Math.max(0, 1 - ((stride / Math.PI) % 1) * 4) * near(g, 260) * 0.7)
      })
    },
  },
  {
    id: 'kaiju',
    label: 'Giant monster',
    biomes: ['city'],
    weight: 1.2,
    make: (ctx) => {
      // An original beast: a towering six-eyed salamander with a striped tail and a crest of horns.
      const g = new THREE.Group()
      const side = either()
      const C = '#7a6fd0'
      const BELLY = '#f5c9a0'
      const STRIPE = '#f0627e'
      const body = new THREE.Group()
      body.position.y = 22
      body.add(part(GEO.dodeca, C, [0, 4, 0], [20, 30, 17]))
      body.add(part(GEO.dodeca, BELLY, [0, 2, -3.4], [15, 24, 12]))
      const head = new THREE.Group()
      head.position.set(0, 20, -3)
      head.add(part(GEO.dodeca, C, [0, 0, -2], [13, 9, 15]))
      head.add(part(GEO.box, BELLY, [0, -3, -5], [10, 2, 9]))
      const jaw = new THREE.Group()
      jaw.position.set(0, -3.4, -1)
      jaw.add(part(GEO.box, C, [0, -1, -4.5], [9.5, 2, 9]))
      for (let i = -3; i <= 3; i++) jaw.add(part(GEO.cone4, '#fdf4e6', [i * 1.3, 0.6, -8.3], [0.8, 1.6, 0.8]))
      head.add(jaw)
      for (let i = -2; i <= 2; i++) head.add(part(GEO.cone4, STRIPE, [i * 2.4, 5.5 - Math.abs(i) * 0.8, 1], [1.6, 5 - Math.abs(i), 1.6], [0.3, 0, -i * 0.12]))
      const eyes = [-1, 1].flatMap((s) => [0, 1, 2].map((k) => {
        const m = new THREE.Mesh(GEO.ico, new THREE.MeshBasicMaterial({ color: '#ffe14f' }))
        m.position.set(s * (3 + k * 1.3), 1.5 + k * 0.9, -8.6 + k * 1.8)
        m.scale.setScalar(1.2 - k * 0.2)
        head.add(m)
        return m
      }))
      body.add(head)
      const arms = [-1, 1].map((s) => {
        const a = new THREE.Group()
        a.position.set(s * 9.5, 10, -3)
        a.add(part(GEO.box, C, [0, -3, -2], [3.6, 9, 3.6], [0.6, 0, 0]))
        for (let k = -1; k <= 1; k++) a.add(part(GEO.cone4, '#fdf4e6', [k * 1.1, -7.6, -5], [0.8, 2.2, 0.8], [2.6, 0, 0]))
        body.add(a)
        return a
      })
      const tail = Array.from({ length: 7 }, (_, i) => {
        const seg = new THREE.Group()
        const w = 11 - i * 1.4
        seg.add(part(GEO.dodeca, i % 2 ? STRIPE : C, [0, 0, 3.5], [w, w, 8]))
        return seg
      })
      tail.forEach((seg, i) => {
        seg.position.set(0, i === 0 ? -9 : 0, i === 0 ? 5 : 6.6)
        ;(i === 0 ? body : tail[i - 1]).add(seg)
      })
      const legs = [-1, 1].map((s) => {
        const l = new THREE.Group()
        l.position.set(s * 6.5, 14, 0)
        l.add(part(GEO.box, C, [0, -6.5, 0], [6.5, 14, 7.5]))
        l.add(part(GEO.box, C, [0, -13, -2.5], [7.5, 2.4, 11]))
        g.add(l)
        return l
      })
      g.add(body)
      // Wades across the road between the tower blocks, well ahead.
      g.position.set(ROAD_X - side * 95, 0, ctx.z + 20)
      g.rotation.y = (-side * Math.PI) / 2
      g.scale.setScalar(1.25)
      let roared = 0
      let stepped = 0
      return scenery('kaiju', g, (dt, t) => {
        const stride = t * 0.9
        g.position.x += side * 4.2 * dt
        g.position.z -= ctx.speed * 0.85 * dt
        if (Math.abs(g.position.x - ROAD_X) > 125) return false
        legs.forEach((l, i) => (l.rotation.x = Math.sin(stride + i * Math.PI) * 0.3))
        body.position.y = 22 + Math.abs(Math.cos(stride)) * 1.2
        body.rotation.z = Math.sin(stride) * 0.05
        arms.forEach((a, i) => (a.rotation.x = Math.sin(t * 1.3 + i * 2) * 0.4))
        tail.forEach((seg, i) => (seg.rotation.y = Math.sin(t * 1.2 - i * 0.6) * 0.22))
        // Throws its head back and roars every so often.
        roared -= dt
        // The jaw stays open for as long as the roar lasts, about three and a half seconds.
        const roaring = roared > 7.5
        if (roared <= 0) {
          roared = 11
          ctx.sound('dragon', Math.max(0.3, near(g, 400)), panOf(g))
        }
        jaw.rotation.x = roaring ? 0.6 + Math.sin(t * 30) * 0.05 : 0.05
        head.rotation.x = roaring ? -0.45 : Math.sin(t * 0.7) * 0.1
        head.rotation.y = -side * (0.8 + Math.sin(t * 0.4) * 0.4)
        eyes.forEach((e) => (e.material as THREE.MeshBasicMaterial).color.setHSL(0.14, 1, roaring ? 0.85 : 0.62))
        if (roaring) ctx.shake(0.35 * near(g, 300))
        const step = Math.floor(stride / Math.PI)
        if (step !== stepped) {
          stepped = step
          ctx.sound('bigstep', near(g, 350), panOf(g))
        }
        ctx.shake(Math.max(0, 1 - ((stride / Math.PI) % 1) * 4) * near(g, 280) * 0.8)
      })
    },
  },
  {
    id: 'rats',
    label: 'Rats on the road',
    biomes: ['wasteland'],
    weight: 6,
    make: (ctx) => crossing('rats', Array.from({ length: 5 + Math.floor(Math.random() * 6) }, rat), 3.4, -Math.max(22, ctx.speed * 3.2), 0.03, 0.9),
  },
  {
    id: 'tank',
    label: 'Tank',
    biomes: ['wasteland'],
    weight: 1,
    make: (ctx) => {
      const g = new THREE.Group()
      const side = either()
      const C = pick(['#7f8f6a', '#9a8f6a', '#6f7f78'])
      g.add(part(GEO.box, C, [0, 1.25, 0], [3.2, 1.0, 6.4]))
      g.add(part(GEO.box, C, [0, 1.7, -3.2], [3, 0.5, 1.2], [0.5, 0, 0]))
      for (const s of [-1, 1]) {
        g.add(part(GEO.box, '#4a4050', [s * 1.75, 0.7, 0], [0.8, 1.4, 6.9]))
        for (let k = -2; k <= 2; k++) g.add(wheel(s * 2.17, 0.65, k * 1.45, 1.1, 0.06, '#6f6470'))
      }
      const turret = new THREE.Group()
      turret.position.set(0, 2.25, 0.3)
      turret.add(part(GEO.dodeca, C, [0, 0, 0], [2.8, 1.3, 3.2]))
      turret.add(part(GEO.cyl8, C, [0, 0.05, -3.4], [0.34, 5, 0.34], [Math.PI / 2, 0, 0]))
      turret.add(part(GEO.cyl8, '#4a4050', [0, 0.05, -5.9], [0.46, 0.5, 0.46], [Math.PI / 2, 0, 0]))
      turret.add(part(GEO.cyl8, C, [0.6, 0.75, 0.4], [0.9, 0.3, 0.9]))
      turret.add(part(GEO.box, '#4a4050', [-0.8, 1.2, 0.8], [0.05, 1.6, 0.05]))
      g.add(turret)
      g.position.set(off(side, rnd(5, 9)), 0, ctx.z)
      g.rotation.y = side * rnd(0.4, 1.2)
      return scenery('tank', g, (dt) => {
        // The gun follows the cyclist all the way past.
        const want = Math.atan2(g.position.x, g.position.z) - g.rotation.y
        let turn = want - turret.rotation.y
        turn = Math.atan2(Math.sin(turn), Math.cos(turn))
        turret.rotation.y += turn * Math.min(1, dt * 1.5)
      })
    },
  },
  {
    id: 'missile',
    label: 'Distant missile strike',
    biomes: ['wasteland'],
    weight: 0.8,
    make: (ctx) => {
      const g = new THREE.Group()
      const side = either()
      const missile = new THREE.Group()
      missile.add(part(GEO.cyl8, '#dcd9ee', [0, 0, 0], [2.4, 14, 2.4]))
      missile.add(part(GEO.cone, '#f0627e', [0, -9, 0], [2.4, 4, 2.4], [Math.PI, 0, 0]))
      const trail = new THREE.Mesh(GEO.cyl8, glow('#fff3e0', 0.7))
      trail.scale.set(1.8, 190, 1.8)
      trail.position.y = 102
      const flame = new THREE.Mesh(GEO.cone, glow('#ffb347', 0.95))
      flame.scale.set(3, 10, 3)
      flame.position.y = 12
      missile.add(trail, flame)
      missile.rotation.z = side * 0.5
      const flash = new THREE.Mesh(GEO.ico1, glow('#fff6d0', 0.95))
      const cloud = Array.from({ length: 12 }, (_, i) => {
        const m = puff(i < 7 ? '#8a7f8a' : '#e6a060', 0, 0, 0, 1)
        g.add(m)
        return { m, a: rnd(0, 6), r: rnd(0, 1), top: i >= 5 }
      })
      g.add(missile, flash)
      g.position.set(off(side, rnd(45, 90)), 0, ctx.z - 170)
      const FLIGHT = 3.2
      let boomed = false
      return scenery('missile', g, (_dt, t) => {
        const f = Math.min(1, t / FLIGHT)
        missile.visible = f < 1
        missile.position.set(-side * (1 - f) * 190 * Math.tan(0.5), 10 + (1 - f) * 190, 0)
        const after = t - FLIGHT
        flash.visible = after > 0 && after < 0.9
        flash.scale.setScalar(Math.max(0.01, after * 160))
        ;(flash.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.95 - after * 1.05)
        // A column of smoke climbs and spreads into a cap.
        const rise = Math.max(0, Math.min(1, after / 9))
        for (const c of cloud) {
          c.m.visible = after > 0.15
          const h = c.top ? 26 + rise * 70 : c.r * (20 + rise * 70)
          const spread = c.top ? 6 + rise * 34 * (0.4 + c.r) : 4 + rise * 6
          c.m.position.set(Math.cos(c.a) * spread, h, Math.sin(c.a) * spread)
          c.m.scale.setScalar((c.top ? 14 + rise * 30 : 12 + rise * 10) * (0.7 + c.r * 0.5))
          c.m.rotation.y += 0.002
        }
        if (after > 0 && !boomed) {
          boomed = true
          ctx.sound('explosion', 0.7)
        }
        if (after > 1.2 && after < 3.2) ctx.shake(0.6 * (1 - (after - 1.2) / 2))
      })
    },
  },
  {
    id: 'dogfight',
    label: 'Fighter jets dogfighting',
    biomes: ['forest', 'lake', 'field', 'meadow', 'desert', 'ridge', 'bridge', 'snow', 'swamp', 'wasteland', 'suburb', 'city', 'industrial'],
    weight: 0.6,
    make: (ctx) => {
      const g = new THREE.Group()
      const jet = (color: string) => {
        const j = new THREE.Group()
        j.add(part(GEO.cone, color, [0, 0, -1], [1.3, 9, 1.3], [-Math.PI / 2, 0, 0]))
        j.add(part(GEO.box, color, [0, 0, 3.6], [1.2, 1, 3]))
        j.add(part(GEO.ico1, '#9fd8ff', [0, 0.55, -1.2], [0.8, 0.7, 2.2]))
        for (const s of [-1, 1]) {
          j.add(part(GEO.box, color, [s * 2.6, 0, 2.4], [4.6, 0.14, 2.6], [0, s * 0.5, 0]))
          j.add(part(GEO.box, color, [s * 1.3, 0, 4.9], [1.8, 0.1, 1.1], [0, s * 0.4, 0]))
          j.add(part(GEO.box, color, [s * 0.6, 1, 4.5], [0.1, 1.8, 1.5], [-0.4, 0, s * 0.3]))
        }
        const burner = new THREE.Mesh(GEO.cone, glow('#ffb347', 0.9))
        burner.rotation.x = -Math.PI / 2
        burner.position.z = 6.6
        burner.scale.set(0.9, 3.5, 0.9)
        j.add(burner)
        j.scale.setScalar(3.4)
        j.rotation.order = 'YXZ'
        // Far off in the sky: the haze must not swallow them.
        j.traverse((o) => {
          const m = o as THREE.Mesh
          if (!m.isMesh) return
          const key = (m.material as THREE.Material).uuid
          if (!clear.has(key)) {
            const c = (m.material as THREE.MeshLambertMaterial).clone()
            c.fog = false
            clear.set(key, c)
          }
          m.material = clear.get(key)!
        })
        g.add(j)
        return j
      }
      const clear = new Map<string, THREE.Material>()
      const a = jet('#8f9aa8')
      const b = jet('#6f7f6a')
      const tracer = new THREE.MeshBasicMaterial({ color: '#fff3a0', fog: false })
      const tracers = Array.from({ length: 5 }, () => {
        const m = new THREE.Mesh(GEO.box, tracer)
        m.scale.set(0.5, 0.5, 9)
        m.visible = false
        g.add(m)
        return m
      })
      const side = either()
      // A long way off and high up: something to watch, not something that passes overhead.
      g.position.set(side * rnd(40, 110), rnd(46, 58), -rnd(340, 380))
      // Both fly the same twisting loop, one a little behind the other.
      const pos = (u: number, out: THREE.Vector3) => out.set(Math.sin(u) * 150, Math.sin(u * 2.1) * 18, Math.sin(u * 0.5 + 1) * 70 + Math.cos(u) * 50)
      const p = new THREE.Vector3()
      const q = new THREE.Vector3()
      const place = (j: THREE.Group, u: number) => {
        pos(u, p)
        pos(u + 0.02, q)
        j.position.copy(p)
        j.lookAt(g.localToWorld(q.clone()))
        j.rotateY(Math.PI)
        j.rotateZ(Math.cos(u) * 1.1)
      }
      let life = 0
      let shot = 0
      return {
        kind: 'dogfight',
        group: g,
        update: (dt) => {
          const t = performance.now() / 1000
          life += dt
          const u = t * 0.55
          place(a, u)
          place(b, u - 0.85 - Math.sin(t * 0.3) * 0.15)
          // The chaser fires in bursts.
          const firing = Math.sin(t * 0.9) > 0.55
          tracers.forEach((m, i) => {
            const f = (t * 3 + i / tracers.length) % 1
            m.visible = firing
            m.position.lerpVectors(b.position, a.position, f)
            m.quaternion.copy(b.quaternion)
          })
          shot -= dt
          if (firing && shot <= 0) {
            shot = 0.09
            ctx.sound('gun', 0.12)
          }
          return life < 50
        },
        dispose: () => {
          tracer.dispose()
          clear.forEach((m) => m.dispose())
        },
      }
    },
  },
  {
    id: 'rocket',
    label: 'Distant rocket launch',
    biomes: ['moon', 'industrial'],
    weight: 0.8,
    make: (ctx) => {
      const g = new THREE.Group()
      const side = either()
      // Launch pad with its gantry.
      g.add(part(GEO.box, '#8f8aa8', [0, 2, 0], [34, 4, 34]))
      g.add(part(GEO.box, '#6b6484', [-9, 34, 0], [5, 60, 5]))
      for (let y = 10; y < 60; y += 12) g.add(part(GEO.box, '#f0627e', [-5, y, 0], [5, 0.8, 1.2]))
      const rocket = new THREE.Group()
      rocket.add(part(GEO.cyl8, '#f7f3fb', [0, 30, 0], [7, 52, 7]))
      rocket.add(part(GEO.cone, '#f0627e', [0, 62, 0], [7, 12, 7]))
      rocket.add(part(GEO.cyl8, '#3b3560', [0, 40, 0], [7.1, 3, 7.1]))
      for (const s of [-1, 1]) {
        rocket.add(part(GEO.cyl8, '#dcd9ee', [s * 5.2, 20, 0], [3.4, 32, 3.4]))
        rocket.add(part(GEO.cone, '#f0627e', [s * 5.2, 39, 0], [3.4, 6, 3.4]))
      }
      const flame = new THREE.Mesh(GEO.cone, glow('#ffb347', 0.95))
      const core = new THREE.Mesh(GEO.cone, glow('#fff6d0', 0.95))
      rocket.add(flame, core)
      g.add(rocket)
      const smoke = Array.from({ length: 22 }, () => {
        const m = puff(ctx.biome === 'moon' ? '#cfcfd8' : '#f3eef5', 0, 0, 0, 1)
        m.visible = false
        g.add(m)
        return { m, a: rnd(0, 6), r: rnd(0.3, 1), y: 0, born: -1 }
      })
      g.position.set(off(side, rnd(60, 110)), ctx.biome === 'moon' ? 20 : 0, ctx.z - 240)
      const COUNTDOWN = 3
      let started = false
      let puffI = 0
      let next = 0
      return scenery('rocket', g, (dt, t) => {
        const f = Math.max(0, t - COUNTDOWN)
        const burning = t > COUNTDOWN - 1.2
        if (burning && !started) {
          started = true
          ctx.sound('launch')
        }
        // Slow off the pad, then faster and faster, leaning over as it climbs.
        const h = 4 + f * f * 2.6
        rocket.position.set(side * -Math.max(0, h - 150) * 0.25, h, 0)
        rocket.rotation.z = side * Math.min(0.5, Math.max(0, h - 150) * 0.0012)
        flame.visible = core.visible = burning
        const len = 26 + Math.sin(t * 40) * 4 + Math.min(40, f * 6)
        flame.scale.set(8, len, 8)
        flame.position.y = 4 - len / 2
        flame.rotation.x = Math.PI
        core.scale.set(4, len * 0.6, 4)
        core.position.y = 4 - len * 0.3
        core.rotation.x = Math.PI
        // Smoke billows over the pad, then trails up behind the rocket.
        next -= dt
        if (burning && next <= 0 && h < 900) {
          next = 0.14
          const s = smoke[puffI++ % smoke.length]
          s.born = t
          s.y = Math.max(3, h - 6)
          s.m.position.x = rocket.position.x
        }
        for (const s of smoke) {
          if (s.born < 0) continue
          const age = t - s.born
          const low = s.y < 12
          s.m.visible = true
          s.m.position.y = s.y + (low ? age * 1.5 : 0)
          if (low) s.m.position.set(Math.cos(s.a) * Math.min(70, age * 16) * s.r, 3 + age * 1.5, Math.sin(s.a) * Math.min(70, age * 16) * s.r)
          s.m.scale.setScalar(Math.min(40, (low ? 10 : 6) + age * (low ? 5 : 3)))
        }
        if (f > 0 && f < 9) ctx.shake(0.4 * (1 - f / 9))
        rocket.visible = h < 1300
      })
    },
  },
]

void fox
