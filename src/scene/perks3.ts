import * as THREE from 'three'
import { GEO, part } from './lowpoly'
import { crossing, drive, either, glow, near, off, PERKS, pick, puff, rnd, scenery, wheel, type Perk } from './perks'
import { armsDown, balloon, beast, COUNTRY, cyclist, dark, EARTH, lit, MORE_PERKS, mover, P, pulse, shine, sign, sky, TAU } from './perks2'
import { ROAD_HALF, ROAD_X } from './road'
import { bird, person, tourBike, trot, type Actor, type Legged } from './wildlife'

/** The fourth batch of rare sights. Same rules as perks.ts. */

type V3 = [number, number, number]
const HALF = Math.PI / 2
const FAR_LANE = ROAD_X - ROAD_HALF / 2
const day = (e: { night: number }) => e.night < 0.35
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
/** Turn for a person (built facing up the road) standing on `side` to face the road. */
const toRoad = (side: number) => side * HALF
/** The turn that makes something built facing up the road look at the rider. */
const yawToRider = (x: number, z: number) => Math.atan2(x, z)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

const TANDEM_WHEEL = new THREE.TorusGeometry(0.33, 0.025, 5, 16)
/** Thigh and shin length of a seated rider. */
const LEG = 0.43

/** An unlit mesh that the haze does not swallow, for things far off in the sky. */
function far(geo: THREE.BufferGeometry, color: string, pos: V3, scale: V3, rot: V3 = [0, 0, 0]): THREE.Mesh {
  const m = new THREE.Mesh(geo, shine(color))
  m.position.set(...pos)
  m.scale.set(...scale)
  m.rotation.set(...rot)
  return m
}

function tree(h: number, leaf = '#5fa37a'): { group: THREE.Group; crown: THREE.Group } {
  const group = new THREE.Group()
  const crown = new THREE.Group()
  group.add(part(GEO.cyl, '#8a5a4a', [0, h * 0.3, 0], [h * 0.07, h * 0.6, h * 0.07]))
  crown.add(part(GEO.cone, leaf, [0, h * 0.6, 0], [h * 0.42, h * 0.6, h * 0.42]), part(GEO.cone, leaf, [0, h * 0.85, 0], [h * 0.3, h * 0.42, h * 0.3]))
  group.add(crown)
  return { group, crown }
}

/** A small propeller plane, facing -z. */
function propPlane(color: string): { group: THREE.Group; prop: THREE.Mesh } {
  const group = new THREE.Group()
  group.add(part(GEO.box, color, [0, 0, 0], [0.9, 0.9, 5]), part(GEO.box, '#fdf4e6', [0, 0.1, -0.6], [7.5, 0.14, 1.3]))
  group.add(part(GEO.box, '#fdf4e6', [0, 0.1, 2.3], [2.6, 0.1, 0.8]), part(GEO.box, color, [0, 0.7, 2.3], [0.1, 1.2, 0.8]), part(GEO.box, '#dfe8ff', [0, 0.55, -0.7], [0.7, 0.4, 1.1]))
  const prop = part(GEO.box, '#3b3560', [0, 0, -2.6], [2, 0.14, 0.06])
  group.add(prop)
  return { group, prop }
}

/** Something that crosses the road from one side to the other, at a fixed spot along it. */
function across(kind: string, g: THREE.Group, dir: number, speed: number, z: number, span: number, tick?: (dt: number, t: number) => void): Actor {
  g.position.set(ROAD_X - dir * span, 0, z)
  return scenery(kind, g, (dt, t) => {
    g.position.x += dir * speed * dt
    tick?.(dt, t)
    return Math.abs(g.position.x - ROAD_X) < span + 4
  })
}

function table(w: number, color = '#b98a7a'): THREE.Group {
  const g = new THREE.Group()
  g.add(part(GEO.box, color, [0, 0.85, 0], [0.9, 0.07, w]))
  for (const z of [-1, 1]) for (const x of [-1, 1]) g.add(part(GEO.box, '#6b6484', [x * 0.38, 0.42, (z * w) / 2 - z * 0.1], [0.06, 0.84, 0.06]))
  return g
}

function vintageCar(color: string): { group: THREE.Group; arm: THREE.Group } {
  const g = new THREE.Group()
  g.add(part(GEO.box, color, [0, 0.72, 0.5], [1.6, 0.6, 2.6]), part(GEO.box, color, [0, 0.8, -1.5], [1.1, 0.5, 1.6]), part(GEO.box, '#3b3560', [0, 0.5, 0], [1.9, 0.12, 4.4]))
  g.add(part(GEO.box, '#dfe8ff', [0, 1.3, -0.6], [1.5, 0.6, 0.06], [0.25, 0, 0]), part(GEO.box, '#b98a7a', [0, 1.0, 0.7], [1.4, 0.3, 1.6]), part(GEO.cyl8, '#dcd9ee', [0, 0.8, -2.35], [0.7, 0.2, 0.7], [HALF, 0, 0]))
  for (const s of [-1, 1]) {
    for (const z of [-1.6, 1.5]) g.add(wheel(s * 0.95, 0.45, z, 0.9, 0.16), wheel(s * 1.0, 0.45, z, 0.5, 0.18, '#fdf4e6'))
    g.add(part(GEO.ico, '#fff6cf', [s * 0.75, 0.95, -2.2], [0.3, 0.3, 0.3], [0, 0, 0], '#fff0b0'))
  }
  // Driver and passenger sit up out of the open cockpit: jacket, scarf, head, leather cap and goggles.
  const arm = new THREE.Group()
  for (const x of [-0.4, 0.4]) {
    const skin = pick(['#ffd2b8', '#f2c0a0', '#c98a6a'])
    const jacket = x < 0 ? '#6b4a3a' : pick(['#4a4468', '#3f7a6a', '#b9715a'])
    g.add(
      part(GEO.box, jacket, [x, 1.38, 0.34], [0.46, 0.5, 0.28]),
      part(GEO.box, x < 0 ? '#f0627e' : '#fdf4e6', [x, 1.62, 0.33], [0.36, 0.08, 0.3]),
      part(GEO.ico1, skin, [x, 1.82, 0.3], [0.32, 0.34, 0.32]),
      part(GEO.ico1, '#8a5a4a', [x, 1.9, 0.34], [0.36, 0.24, 0.36]),
      part(GEO.box, '#2b2838', [x, 1.84, 0.15], [0.3, 0.08, 0.05]),
    )
    // Arms: the driver's inner hand on the wheel, the passenger's in their lap.
    const inner = x < 0 ? 1 : -1
    g.add(part(GEO.box, jacket, [x + inner * 0.27, 1.4, 0.12], [0.11, 0.11, 0.5], [x < 0 ? 0.25 : -0.5, 0, 0]))
    if (x > 0) g.add(part(GEO.box, jacket, [x + 0.27, 1.4, 0.12], [0.11, 0.11, 0.5], [-0.5, 0, 0]))
    else {
      // The driver's outer arm waves, hinged at the shoulder.
      arm.position.set(x - 0.27, 1.56, 0.3)
      arm.add(part(GEO.box, jacket, [0, 0.2, 0], [0.11, 0.4, 0.11]), part(GEO.box, skin, [0, 0.46, 0], [0.11, 0.14, 0.11]))
      g.add(arm)
    }
  }
  g.add(part(GEO.cyl8, '#3b3560', [-0.4, 1.38, -0.2], [0.42, 0.04, 0.42], [HALF - 0.4, 0, 0]))
  return { group: g, arm }
}

/** A dropped thing that lands on the road and stays there: hidden until `when` says so. */
function dropped(kind: string, g: THREE.Group, when: () => THREE.Vector3 | null, vx: number, onLand?: () => void): Actor {
  g.visible = false
  let vy = 0
  let v = vx
  let landed = false
  const spin = new THREE.Group()
  spin.add(...g.children)
  g.add(spin)
  return scenery(kind, g, (dt) => {
    if (!g.visible) {
      const at = when()
      g.position.z = -100
      if (!at) return
      g.position.copy(at)
      g.visible = true
    }
    vy -= 9.8 * dt
    g.position.y += vy * dt
    if (g.position.y < 0.3) {
      g.position.y = 0.3
      if (!landed) onLand?.()
      landed = true
      vy = Math.abs(vy) > 1.5 ? -vy * 0.35 : 0
      v *= Math.exp(-dt * 0.9)
    }
    g.position.x += v * dt
    spin.rotation.z -= v * dt * 2
  })
}

const rainbowBands = ['#ff6b6b', '#ffb347', '#ffe66b', '#7dff8a', '#6bb8ff', '#b78cff']

export const THIRD_PERKS: Perk[] = [
  // --- sky and weather ---
  P('cranes', 'Cranes flying in a V', ['field', 'meadow', 'lake', 'swamp', 'forest'], 3, (ctx) => {
    const g = new THREE.Group()
    const flock = Array.from({ length: 11 }, (_, i) => {
      const b = bird('#c9cde0')
      b.group.add(part(GEO.box, '#c9cde0', [0, 0, -0.6], [0.06, 0.06, 0.7]), part(GEO.box, '#4a4468', [0, -0.02, 0.65], [0.04, 0.04, 0.6]))
      const k = Math.ceil(i / 2)
      b.group.position.set((i % 2 ? 1 : -1) * k * 2.6, 0, k * 2.4)
      b.group.scale.setScalar(1.7)
      g.add(b.group)
      return { b, ph: i * 0.4 }
    })
    const dir = either()
    g.position.set(ROAD_X - dir * 105, rnd(20, 28), -120)
    g.rotation.y = -dir * 1.1
    const call = pulse(2.6)
    return mover('cranes', g, -ctx.speed * 0.7, (dt, t) => {
      g.position.x += dir * 11 * dt
      for (const o of flock) o.b.wings.forEach((w, k) => (w.rotation.z = (k ? 1 : -1) * Math.sin(t * 3.2 + o.ph) * 0.5))
      call(dt, () => ctx.sound('crane', 0.6))
      return Math.abs(g.position.x - ROAD_X) < 260
    })
  }),
  P('cupballoon', 'Balloon race with a flying coffee cup', ['field', 'meadow', 'lake', 'suburb'], 1.5, (ctx) => {
    const g = new THREE.Group()
    const cup = new THREE.Group()
    cup.add(part(GEO.cyl8, '#fdf4e6', [0, 9, 0], [10, 11, 10]), part(GEO.cyl8, '#6b3f2a', [0, 14.4, 0], [9, 0.4, 9]), part(GEO.cyl8, '#f0627e', [0, 9, 0], [10.2, 2, 10.2]))
    cup.add(part(GEO.box, '#fdf4e6', [7.4, 9, 0], [1.3, 6.4, 1.6]), part(GEO.box, '#fdf4e6', [6, 11.6, 0], [2.6, 1.3, 1.6]), part(GEO.box, '#fdf4e6', [6, 6.4, 0], [2.6, 1.3, 1.6]))
    cup.add(part(GEO.cone, '#fdf4e6', [0, 2.2, 0], [5, 3, 5], [Math.PI, 0, 0]), part(GEO.box, '#b98a7a', [0, -0.6, 0], [1.6, 1.3, 1.6]))
    const steam = Array.from({ length: 4 }, () => {
      const m = puff('#ffffff', 0, 0, 0, 2.4)
      cup.add(m)
      return m
    })
    const list = [cup, balloon(), balloon(), balloon()].map((b, i) => {
      b.position.set(rnd(-120, 120), rnd(26, 60), -i * 55 + rnd(-15, 15))
      b.scale.setScalar(i ? rnd(0.9, 1.3) : 1.3)
      g.add(b)
      return { b, y: b.position.y, ph: rnd(0, 6) }
    })
    g.position.set(ROAD_X, 0, ctx.z - 60)
    return mover('cupballoon', g, -ctx.speed * 0.6, (dt, t) => {
      for (const o of list) {
        o.b.position.y = o.y + Math.sin(t * 0.3 + o.ph) * 3
        o.b.position.x += dt * (1 + o.ph * 0.25)
      }
      steam.forEach((m, i) => {
        const f = (t * 0.3 + i / 4) % 1
        m.position.set(Math.sin(f * 6 + i) * 1.5, 15 + f * 9, 0)
        m.scale.setScalar(1.5 + f * 2.5)
      })
    })
  }),
  P('skywriter', 'Skywriter drawing a heart', EARTH, 1.2, () => {
    const g = new THREE.Group()
    const holder = new THREE.Group()
    const p = propPlane('#f0627e')
    p.group.rotation.y = Math.PI
    p.group.scale.setScalar(2.4)
    holder.add(p.group)
    g.add(holder)
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false, transparent: true, opacity: 0.9, depthWrite: false })
    const side = either()
    const at = (a: number) => new THREE.Vector3(side * 95 + 16 * Math.sin(a) ** 3 * 2.6, 84 + (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 2.6, -420)
    const N = 110
    const DRAW = 24
    let laid = 0
    return sky('skywriter', g, 75, (dt, t) => {
      const f = Math.min(1, t / DRAW)
      if (f < 1) {
        holder.position.copy(at(f * TAU))
        holder.lookAt(at(f * TAU + 0.05))
      } else {
        holder.position.x += side * 45 * dt
        holder.rotation.set(0, side * HALF, 0)
      }
      for (; laid < f * N; laid++) {
        const m = new THREE.Mesh(GEO.ico1, mat)
        m.position.copy(at((laid / N) * TAU))
        m.scale.setScalar(rnd(4, 6))
        g.add(m)
      }
      p.prop.rotation.z += dt * 30
      mat.opacity = 0.9 * clamp((75 - t) / 18)
    })
  }, { ok: (e) => day(e) && e.wet < 0.05 }),
  P('banner', 'Plane towing a banner', EARTH, 2, (ctx) => {
    const g = new THREE.Group()
    const p = propPlane(pick(['#ffd97a', '#7fd6c2', '#f0627e']))
    const s = sign(pick(['GO GO GO', 'HYVÄ!', 'ALLEZ ALLEZ', 'EAT MORE', 'ALMOST THERE (NOT REALLY)', 'KAMPIAPINA']), 0, 0.5, 15, 5)
    g.add(p.group, s.sprite, part(GEO.box, '#4a4468', [0, 0, 6], [0.05, 0.05, 8]))
    g.scale.setScalar(1.6)
    const dir = either()
    g.position.set(ROAD_X - dir * 105, rnd(20, 26), -110)
    g.rotation.y = -dir * HALF
    return {
      ...mover('banner', g, -ctx.speed * 0.85, (dt, t) => {
        g.position.x += dir * 13 * dt
        g.position.y += Math.sin(t * 0.7) * dt
        p.prop.rotation.z += dt * 30
        return Math.abs(g.position.x - ROAD_X) < 240
      }),
      dispose: s.dispose,
    }
  }, { ok: day }),
  P('comet', 'Comet', null, 1, () => {
    const g = new THREE.Group()
    const mats: THREE.MeshBasicMaterial[] = []
    const tail = new THREE.Group()
    for (let i = 0; i < 7; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: i < 2 ? '#ffffff' : '#bfe6ff', fog: false, transparent: true, depthWrite: false })
      mat.userData.o = 0.75 - i * 0.1
      mats.push(mat)
      const m = new THREE.Mesh(i ? GEO.box : GEO.ico1, mat)
      if (i) {
        m.position.set(i * 15 - 4, 0, 0)
        m.scale.set(17, 7 - i * 0.6, 1)
      } else m.scale.setScalar(9)
      tail.add(m)
    }
    const side = either()
    tail.rotation.z = side > 0 ? 0.5 : Math.PI - 0.5
    tail.position.set(side * 130, 112, -460)
    g.add(tail)
    return sky('comet', g, 150, (_dt, t) => {
      const fade = clamp(Math.min(t / 10, (150 - t) / 15))
      for (const m of mats) m.opacity = m.userData.o * fade * (0.9 + 0.1 * Math.sin(t * 3))
    })
  }, { ok: dark }),
  P('harvestmoon', 'Huge harvest moon', EARTH, 1.5, () => {
    const g = new THREE.Group()
    const moon = new THREE.Group()
    const disc = far(GEO.cyl8, '#ff9a5a', [0, 0, 0], [84, 1, 84], [HALF, 0, 0])
    moon.add(disc)
    for (const [x, y, s] of [[-18, 14, 18], [16, -6, 24], [-6, -24, 13], [24, 22, 10], [-29, -8, 8]]) moon.add(far(GEO.cyl8, '#ef7f48', [x, y, 1.5], [s, 1, s], [HALF, 0, 0]))
    moon.position.set(ROAD_X + either() * 55, 10, -430)
    g.add(moon)
    g.renderOrder = -6
    return sky('harvestmoon', g, 120, (_dt, t) => {
      moon.position.y = 46 + t * 0.2
      moon.scale.setScalar(clamp(t / 4) * (1 - 0.25 * clamp(t / 120)))
    })
  }, { ok: dark }),
  P('struck', 'Lightning strikes a tree', ['forest', 'meadow', 'field', 'swamp'], 5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const tr = tree(10)
    g.add(tr.group)
    const bolt = new THREE.Group()
    let x = 0
    for (let i = 0; i < 9; i++) {
      const nx = i === 8 ? x : x + rnd(-4, 4)
      const m = lit(GEO.box, '#fffbe0', (x + nx) / 2, 10 + i * 10 + 5, 0, [0.7, Math.hypot(10, nx - x), 0.7])
      m.rotation.z = -Math.atan2(nx - x, 10)
      bolt.add(m)
      x = nx
    }
    bolt.visible = false
    const flames = Array.from({ length: 6 }, (_, i) => {
      const m = lit(GEO.cone, i % 2 ? '#ffb347' : '#ff6b3a', rnd(-1.4, 1.4), rnd(5.5, 9), rnd(-1.4, 1.4), 1)
      m.visible = false
      g.add(m)
      return m
    })
    const smoke = Array.from({ length: 5 }, () => {
      const m = puff('#6b6484', 0, 0, 0, 1)
      m.visible = false
      g.add(m)
      return m
    })
    g.add(bolt)
    g.position.set(off(side, 7), 0, ctx.z)
    let hit = -1
    return scenery('struck', g, (dt, t) => {
      if (hit < 0 && g.position.z > -95) {
        hit = 0
        ctx.sound('crack')
        ctx.sound('boom', 0.7)
      }
      if (hit < 0) return
      hit += dt
      bolt.visible = hit < 0.35 && Math.sin(hit * 80) > -0.3
      if (hit < 0.5) ctx.shake(0.7 * (1 - hit * 2))
      if (hit > 0.3) {
        for (const c of tr.crown.children) (c as THREE.Mesh).material = flatDark
        flames.forEach((m, i) => {
          m.visible = true
          m.scale.set(1.3, 2 + Math.sin(t * 13 + i * 2) * 0.9, 1.3)
        })
        smoke.forEach((m, i) => {
          const f = (t * 0.25 + i / 5) % 1
          m.visible = true
          m.position.set(Math.sin(i * 3 + f * 3) * 1.5, 10 + f * 16, 0)
          m.scale.setScalar(1.5 + f * 4)
        })
      }
    })
  }, { ok: (e) => e.wet > 0.05 }),
  P('potofgold', 'Double rainbow with a pot of gold', COUNTRY, 2.5, (ctx) => {
    const arc = new THREE.Group()
    const side = either()
    const mats = [...rainbowBands, ...[...rainbowBands].reverse()].map((color, i) => {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, fog: false, depthWrite: false })
      mat.userData.o = i < 6 ? 0.45 : 0.2
      arc.add(new THREE.Mesh(new THREE.TorusGeometry(i < 6 ? 300 - i * 7 : 350 + (i - 6) * 7, 3.6, 4, 48, Math.PI), mat))
      return mat
    })
    arc.position.set(side * 120, -30, -470)
    arc.rotation.y = -side * 0.35
    arc.renderOrder = -5
    const g = new THREE.Group()
    g.add(part(GEO.ico1, '#2b2838', [0, 0.55, 0], [1.4, 1.1, 1.4]), part(GEO.cyl8, '#2b2838', [0, 1.05, 0], [1.3, 0.14, 1.3]))
    const coins = Array.from({ length: 9 }, (_, i) => {
      const m = lit(GEO.cyl8, '#ffd94a', Math.cos(i * 2.4) * 0.35, 1.15 + (i % 3) * 0.08, Math.sin(i * 2.4) * 0.35, [0.3, 0.06, 0.3])
      g.add(m)
      return m
    })
    const imp = person()
    imp.group.scale.setScalar(0.6)
    imp.group.add(part(GEO.cyl8, '#3f9a5a', [0, 1.98, 0], [0.3, 0.3, 0.3]), part(GEO.cyl8, '#3f9a5a', [0, 1.85, 0], [0.56, 0.05, 0.56]))
    imp.group.position.set(1.4, 0, 0)
    imp.group.rotation.y = toRoad(side)
    g.add(imp.group)
    g.position.set(off(side, 5), 0, ctx.z)
    return [
      { ...sky('potofgold', arc, 75, (_dt, t) => mats.forEach((m) => (m.opacity = m.userData.o * clamp(Math.min(t / 8, (75 - t) / 10))))), dispose: () => arc.children.forEach((c) => (c as THREE.Mesh).geometry.dispose()) },
      scenery('potofgold', g, (_dt, t) => {
        imp.group.position.y = Math.abs(Math.sin(t * 5)) * 0.4
        imp.arms[0].rotation.z = 0.5 + Math.sin(t * 10) * 0.4
        imp.arms[1].rotation.z = -0.5 - Math.sin(t * 10) * 0.4
        coins.forEach((m, i) => (m.position.y = 1.15 + (i % 3) * 0.08 + Math.max(0, Math.sin(t * 3 + i)) * 0.25))
      }),
    ]
  }, { ok: (e) => e.sinceRain < 150 && e.wet < 0.05 && e.night < 0.3 }),
  P('waterspout', 'Waterspout', ['lake', 'bridge'], 1.5, (ctx) => {
    const g = new THREE.Group()
    const side = ctx.biome === 'lake' ? ctx.side : either()
    const mat = glow('#e6f3ff', 0.6)
    const rings = Array.from({ length: 12 }, (_, i) => {
      const m = new THREE.Mesh(GEO.cyl, mat)
      g.add(m)
      return m
    })
    const spray = Array.from({ length: 7 }, () => {
      const m = puff('#ffffff', 0, 0, 0, 5)
      g.add(m)
      return m
    })
    for (let i = 0; i < 6; i++) g.add(puff('#6b6484', rnd(-30, 30), rnd(96, 108), rnd(-20, 20), rnd(30, 46)))
    g.position.set(off(side, 120), ctx.biome === 'bridge' ? -9 : 0, ctx.z - 40)
    const roar = pulse(1.5)
    return scenery('waterspout', g, (dt, t) => {
      rings.forEach((m, i) => {
        const u = i / 11
        m.position.set(Math.sin(t * 0.9 + u * 5) * (3 + u * 5), 4 + u * 92, Math.cos(t * 0.7 + u * 4) * 3)
        m.scale.set(7 + u * u * 30, 9.5, 7 + u * u * 30)
        m.rotation.y = t * 3 + i
      })
      spray.forEach((m, i) => {
        const a = t * 2.4 + (i * TAU) / 7
        m.position.set(Math.cos(a) * 7, 1.5 + Math.sin(t * 3 + i) * 1.2, Math.sin(a) * 7)
      })
      g.position.x -= side * dt * 1.5
      roar(dt, () => ctx.sound('whoosh', near(g, 260) * 0.6))
    })
  }),
  P('sandstorm', 'Sandstorm rolling in', ['desert'], 1.5, (ctx) => {
    const g = new THREE.Group()
    const mat = glow('#d9b27a', 0.32)
    const puffs = Array.from({ length: 46 }, () => {
      const m = new THREE.Mesh(GEO.ico1, mat)
      m.position.set(rnd(-130, 130), rnd(0, 50), rnd(-30, 30))
      m.scale.setScalar(rnd(30, 55))
      g.add(m)
      return m
    })
    g.position.set(0, 0, -430)
    ctx.sound('rumble')
    const howl = pulse(1.6)
    return mover('sandstorm', g, 9, (dt) => {
      for (const m of puffs) m.rotation.y += dt * 0.4
      const inside = clamp(1 - Math.abs(g.position.z + 20) / 80)
      ctx.darken(inside * 0.5)
      if (inside > 0.2) howl(dt, () => ctx.sound('whoosh', inside))
    })
  }),

  // --- on the road ---
  P('vintage', 'Vintage car rally', ['forest', 'lake', 'field', 'meadow', 'suburb', 'desert', 'ridge'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const cars = Array.from({ length: 4 }, (_, i) => {
      const c = vintageCar(pick(['#d9455f', '#3f7a6a', '#ffd97a', '#8f9fe0', '#fdf4e6', '#6b3f2a']))
      c.group.position.z = i * 13
      g.add(c.group)
      return c
    })
    let honked = false
    return drive('vintage', g, 42, true, (_dt, t) => {
      cars.forEach((c, i) => {
        c.arm.rotation.z = 0.5 + Math.sin(t * 8 + i) * 0.5
        c.group.position.y = Math.abs(Math.sin(t * 9 + i)) * 0.03
      })
      if (!honked && g.position.z > -70) {
        honked = true
        ctx.sound('ahooga')
      }
    })
  }),
  P('tandem', 'Arguing tandem riders', ['forest', 'lake', 'field', 'meadow', 'suburb', 'desert', 'snow'], 2.5, () => {
    const g = new THREE.Group()
    const FRAME = '#f0627e'
    // A proper tandem: one long frame, two saddles, two sets of bars and cranks. Front is -z.
    const SEATS = [-0.3, 0.72]
    for (const z of [-1.12, 1.3]) {
      const w = new THREE.Mesh(TANDEM_WHEEL, part(GEO.box, '#4a4468', [0, 0, 0], [1, 1, 1]).material)
      w.position.set(0, 0.35, z)
      w.rotation.y = HALF
      g.add(w)
    }
    g.add(
      part(GEO.box, FRAME, [0, 0.34, 0.2], [0.05, 0.05, 2.2]),
      part(GEO.box, FRAME, [0, 0.74, 0.02], [0.05, 0.05, 1.75]),
      part(GEO.box, FRAME, [0, 0.62, -0.98], [0.05, 0.62, 0.05], [0.28, 0, 0]),
      part(GEO.box, FRAME, [0, 0.55, 1.02], [0.04, 0.04, 0.72], [0.62, 0, 0]),
    )
    const legs: { thigh: THREE.Group; shin: THREE.Group; hip: [number, number]; bb: [number, number]; phase: number }[] = []
    const heads: THREE.Group[] = []
    const freeArm: THREE.Group[] = []
    SEATS.forEach((zs, i) => {
      const jersey = i ? '#7fd6c2' : '#ffd97a'
      const skin = pick(['#ffd2b8', '#f2c0a0', '#c98a6a', '#8a5a4a'])
      const bbZ = zs - 0.22
      // Seat tube, saddle, stem and handlebar for this rider.
      g.add(
        part(GEO.box, FRAME, [0, 0.6, zs - 0.1], [0.05, 0.62, 0.05], [-0.34, 0, 0]),
        part(GEO.box, '#3b3560', [0, 0.93, zs + 0.02], [0.14, 0.05, 0.3]),
        part(GEO.box, '#4a4468', [0, 0.88, zs - 0.72], [0.04, 0.3, 0.04]),
        part(GEO.box, '#4a4468', [0, 1.02, zs - 0.74], [0.46, 0.04, 0.04]),
        part(GEO.cyl8, '#cfc9dc', [0, 0.34, bbZ], [0.2, 0.03, 0.2], [0, 0, HALF]),
      )
      // Body: shorts, a jersey leaning to the bars, neck, head with a face and a helmet.
      g.add(
        part(GEO.box, '#3b3560', [0, 1.0, zs], [0.32, 0.2, 0.3]),
        part(GEO.box, jersey, [0, 1.25, zs - 0.17], [0.4, 0.6, 0.24], [-0.6, 0, 0]),
        part(GEO.box, skin, [0, 1.52, zs - 0.38], [0.11, 0.12, 0.11]),
      )
      const head = new THREE.Group()
      head.position.set(0, 1.68, zs - 0.42)
      head.add(
        part(GEO.ico1, skin, [0, 0, 0], [0.27, 0.3, 0.28]),
        part(GEO.ico1, i ? '#f0627e' : '#fdf4e6', [0, 0.09, 0.03], [0.32, 0.2, 0.36]),
        part(GEO.box, '#2b2838', [0, 0.01, -0.125], [0.24, 0.06, 0.04]),
        part(GEO.box, '#8a4a4a', [0, -0.085, -0.115], [0.09, 0.025, 0.03]),
      )
      g.add(head)
      heads.push(head)
      for (const s of [-1, 1]) {
        // Arms: a jersey sleeve, bare forearm and a glove on the bar. Each hangs from the shoulder.
        const arm = new THREE.Group()
        arm.position.set(s * 0.22, 1.43, zs - 0.33)
        arm.rotation.x = 0.74
        arm.add(part(GEO.box, jersey, [0, -0.11, 0], [0.11, 0.22, 0.11]), part(GEO.box, skin, [0, -0.38, 0], [0.085, 0.34, 0.085]), part(GEO.box, '#3b3560', [0, -0.58, 0], [0.1, 0.1, 0.1]))
        g.add(arm)
        if (s > 0) freeArm.push(arm)
        // Legs: thigh and shin hinged at hip and knee, the shoe on the pedal.
        const thigh = new THREE.Group()
        thigh.position.set(s * 0.12, 0.98, zs - 0.04)
        thigh.add(part(GEO.box, '#3b3560', [0, -0.1, 0], [0.14, 0.2, 0.15]), part(GEO.box, skin, [0, -0.31, 0], [0.11, 0.24, 0.12]))
        const shin = new THREE.Group()
        shin.position.y = -LEG
        shin.add(part(GEO.box, skin, [0, -0.2, 0], [0.09, 0.4, 0.1]), part(GEO.box, '#fdf4e6', [0, -0.42, -0.05], [0.1, 0.07, 0.24]))
        thigh.add(shin)
        g.add(thigh)
        legs.push({ thigh, shin, hip: [0.98, zs - 0.04], bb: [0.34, bbZ], phase: s > 0 ? 0 : Math.PI })
      }
    })
    const pedal = (t: number) => {
      for (const l of legs) {
        const a = t * 5 + l.phase
        const dy = l.bb[0] + Math.sin(a) * 0.16 + 0.05 - l.hip[0]
        const dz = l.bb[1] + Math.cos(a) * 0.16 - l.hip[1]
        const d = Math.min(LEG * 2 - 0.01, Math.hypot(dy, dz))
        const to = Math.atan2(-dz, -dy)
        const bend = Math.acos(d / (LEG * 2))
        l.thigh.rotation.x = to + bend
        l.shin.rotation.x = -2 * bend
      }
    }
    pedal(0)
    const [q, a] = pick([['PEDAL!', 'I AM PEDALLING!'], ['LEFT!', 'YOUR OTHER LEFT!'], ['ARE YOU BRAKING?', 'NO. MAYBE.'], ['WHOSE IDEA WAS THIS?', 'YOURS!']])
    const s1 = sign(q, 0, 2.7, SEATS[0] - 0.3, 0.55)
    const s2 = sign(a, 0, 2.7, SEATS[1] - 0.3, 0.55)
    g.add(s1.sprite, s2.sprite)
    g.position.set(FAR_LANE, 0, -300)
    g.rotation.y = Math.PI
    return {
      ...mover('tandem', g, 5, (_dt, t) => {
        const front = t % 4 < 2
        s1.sprite.visible = front
        s2.sprite.visible = !front
        g.rotation.z = Math.sin(t * 2.2) * 0.04
        pedal(t)
        // Whoever is talking makes a point of it: the captain looks back, the stoker throws up a hand.
        heads[0].rotation.y += ((front ? 1.1 : 0) - heads[0].rotation.y) * 0.15
        const up = front ? 0.74 : 2.4 + Math.sin(t * 9) * 0.3
        freeArm[1].rotation.x += (up - freeArm[1].rotation.x) * 0.2
      }),
      dispose: () => {
        s1.dispose()
        s2.dispose()
      },
    }
  }),
  P('unicyclist', 'Juggling unicyclist', ['suburb', 'city', 'meadow', 'field', 'lake'], 2, () => {
    const g = new THREE.Group()
    const p = person()
    p.group.position.y = 0.85
    p.arms[0].rotation.z = 1.9
    p.arms[1].rotation.z = -1.9
    g.add(wheel(0, 0.42, 0, 0.84, 0.07), part(GEO.box, '#f0627e', [0, 0.9, 0], [0.06, 0.9, 0.06]), part(GEO.box, '#3b3560', [0, 1.36, 0], [0.3, 0.08, 0.3]), p.group)
    const balls = ['#f0627e', '#ffd97a', '#7fd6c2'].map((c) => {
      const m = lit(GEO.ico1, c, 0, 0, 0, 0.16)
      g.add(m)
      return m
    })
    g.position.set(off(1, 1.3), 0, -140)
    return mover('unicyclist', g, -2.4, (_dt, t) => {
      g.rotation.z = Math.sin(t * 2.6) * 0.07
      g.position.x = off(1, 1.3) + Math.sin(t * 1.3) * 0.25
      balls.forEach((m, i) => {
        const f = (t * 1.1 + i / 3) % 1
        m.position.set(-0.55 + f * 1.1, 2.35 + Math.sin(f * Math.PI) * 1.3, -0.2)
      })
    })
  }),
  P('recumbent', 'Smug recumbent rider', ['forest', 'lake', 'field', 'meadow', 'suburb', 'desert', 'city'], 2.5, () => {
    const g = new THREE.Group()
    g.add(wheel(0, 0.33, 0.9, 0.66, 0.06), wheel(0, 0.22, -1.0, 0.44, 0.06), part(GEO.box, '#ffd97a', [0, 0.38, 0], [0.06, 0.06, 2]), part(GEO.box, '#3b3560', [0, 0.62, 0.55], [0.4, 0.08, 0.8], [-0.6, 0, 0]))
    g.add(part(GEO.box, '#7fd6c2', [0, 0.72, 0.4], [0.4, 0.26, 0.7], [-0.55, 0, 0]), part(GEO.ico1, '#ffd2b8', [0, 1.05, 0.72], [0.28, 0.3, 0.28]), part(GEO.box, '#2b2838', [0, 1.06, 0.58], [0.3, 0.08, 0.06]))
    const feet = [-1, 1].map((s) => {
      const m = part(GEO.box, '#3b3560', [s * 0.12, 0.6, -0.7], [0.1, 0.1, 0.8])
      g.add(m)
      return m
    })
    g.add(part(GEO.box, '#dcd9ee', [0, 1.4, 1.1], [0.02, 1.9, 0.02]))
    const flag = part(GEO.prism, '#ff8a3a', [0, 2.2, 1.3], [0.3, 0.02, 0.4], [0, 0, HALF])
    g.add(flag)
    const s = sign(pick(['ON YOUR LEFT!', 'SO COMFY', 'AERO IS EVERYTHING']), 0, 2.9, 0.4, 0.5)
    g.add(s.sprite)
    return {
      ...drive('recumbent', g, 22, false, (_dt, t) => {
        feet.forEach((m, i) => m.position.set((i ? 1 : -1) * 0.12, 0.6 + Math.sin(t * 9 + i * Math.PI) * 0.12, -0.7 + Math.cos(t * 9 + i * Math.PI) * 0.12))
        flag.rotation.y = Math.sin(t * 12) * 0.4
      }),
      loud: false,
      dispose: s.dispose,
    }
  }),
  P('schoolbus', 'School bus full of waving kids', ['forest', 'field', 'meadow', 'suburb', 'city', 'lake'], 2.5, (ctx) => {
    const g = new THREE.Group()
    g.add(part(GEO.box, '#ffc94a', [0, 1.75, 0], [2.4, 2.5, 9]), part(GEO.box, '#2b2838', [0, 1.2, 0], [2.44, 0.14, 9.02]), part(GEO.box, '#ffc94a', [0, 1.2, -5], [2.2, 1.3, 1.2]))
    g.add(part(GEO.box, '#dfe8ff', [0, 2.3, -4.52], [2.1, 0.9, 0.06]), part(GEO.box, '#bfd0f0', [0, 2.2, 4.52], [1.9, 1, 0.06]))
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) g.add(part(GEO.box, '#dfe8ff', [s * 1.21, 2.3, -3.2 + i * 1.6], [0.04, 0.8, 1.2]))
      for (const z of [-3.6, 3]) g.add(wheel(s * 1.1, 0.5, z, 1, 0.34))
      g.add(part(GEO.box, '#f0627e', [s * 0.9, 1, 4.52], [0.3, 0.2, 0.06], [0, 0, 0], '#a02040'))
    }
    const kids = Array.from({ length: 5 }, (_, i) => {
      const head = part(GEO.ico1, pick(['#ffd2b8', '#f2c0a0', '#c98a6a', '#8a5a4a']), [-0.8 + i * 0.4, 2.1, 4.58], [0.3, 0.32, 0.2])
      const hand = part(GEO.box, '#ffd2b8', [-0.65 + i * 0.4, 2.45, 4.6], [0.09, 0.3, 0.06])
      g.add(head, hand)
      return { head, hand, ph: rnd(0, 6) }
    })
    let cheered = false
    return drive('schoolbus', g, 48, false, (_dt, t) => {
      for (const k of kids) {
        k.hand.rotation.z = Math.sin(t * 9 + k.ph) * 0.6
        k.head.position.y = 2.1 + Math.abs(Math.sin(t * 4 + k.ph)) * 0.1
      }
      if (!cheered && g.position.z < -8) {
        cheered = true
        ctx.sound('cheers', 0.6)
      }
    })
  }),
  P('roadpainter', 'Road painter with a wobbly line', ['forest', 'field', 'meadow', 'suburb', 'desert', 'industrial'], 2, (ctx) => {
    const g = new THREE.Group()
    const machine = new THREE.Group()
    machine.add(part(GEO.box, '#ffb347', [0, 0.9, 0], [1.3, 1, 2.6]), part(GEO.box, '#fdf4e6', [0, 1.7, 0.5], [1.2, 0.7, 1.2]), part(GEO.cyl8, '#ffe14f', [0, 1.6, -0.7], [0.8, 0.9, 0.8]))
    for (const s of [-1, 1]) for (const z of [-0.8, 0.8]) machine.add(wheel(s * 0.66, 0.35, z, 0.7, 0.2))
    const beacon = lit(GEO.cyl8, '#ff8a3a', 0, 2.15, 0.5, [0.24, 0.2, 0.24])
    machine.add(beacon)
    const worker = person()
    worker.group.add(part(GEO.box, '#ff8a3a', [0, 1.16, 0], [0.5, 0.5, 0.3]))
    worker.group.position.set(1.3, 0, 2.5)
    armsDown(worker)
    g.add(machine, worker.group)
    const wobble = (z: number) => ROAD_X + Math.sin(z * 0.33) * 0.55 + Math.sin(z * 0.9) * 0.18
    const segs = Array.from({ length: 110 }, () => {
      const m = lit(GEO.box, '#ffe14f', 0, 0.07, 0, [0.24, 0.03, 1.2])
      m.visible = false
      g.add(m)
      return m
    })
    let n = 0
    const lay = (z: number) => {
      const m = segs[n++ % segs.length]
      m.visible = true
      m.position.set(wobble(z), 0.07, z)
      m.rotation.y = Math.atan2(wobble(z - 0.5) - wobble(z + 0.5), -1) + Math.PI
    }
    for (let z = 70; z > 0; z -= 1.1) lay(z)
    let mz = 0
    let next = 0
    g.position.set(0, 0, ctx.z)
    return scenery('roadpainter', g, (dt, t) => {
      mz -= dt * 1.4
      machine.position.set(wobble(mz), 0, mz - 1.4)
      machine.rotation.y = (wobble(mz - 1) - wobble(mz + 1)) * 0.5
      worker.group.position.z = mz + 3.5
      while (next > mz) {
        lay(next)
        next -= 1.1
      }
      beacon.visible = Math.sin(t * 9) > 0
    })
  }),
  P('snowplough', 'Snowplough throwing snow', ['snow'], 3.5, (ctx) => {
    const g = new THREE.Group()
    g.add(part(GEO.box, '#ff8a3a', [0, 1.7, -1.6], [2.4, 2, 2.2]), part(GEO.box, '#6b6484', [0, 1.5, 1.2], [2.4, 1.6, 4]), part(GEO.box, '#dfe8ff', [0, 2.1, -2.72], [2.1, 0.9, 0.06]))
    g.add(part(GEO.box, '#ffd97a', [0, 0.8, -3.5], [3.6, 1.5, 0.3], [0.2, 0.35, 0]))
    for (const s of [-1, 1]) for (const z of [-1.8, 0.6, 2.2]) g.add(wheel(s * 1.1, 0.55, z, 1.1, 0.36))
    const beacon = lit(GEO.cyl8, '#ff8a3a', 0, 2.85, -1.6, [0.3, 0.24, 0.3])
    g.add(beacon)
    const spray = Array.from({ length: 12 }, () => {
      const m = puff('#ffffff', 0, 0, 0, 1)
      g.add(m)
      return m
    })
    const rush = pulse(1.2)
    return drive('snowplough', g, 40, true, (dt, t) => {
      spray.forEach((m, i) => {
        const f = (t * 1.3 + i / 12) % 1
        m.position.set(1.6 + f * 6, 0.6 + Math.sin(f * Math.PI) * 3, -3.4 + f * 3)
        m.scale.setScalar(0.8 + f * 1.8)
      })
      beacon.visible = Math.sin(t * 9) > 0
      rush(dt, () => ctx.sound('whoosh', near(g, 60) * 0.5))
    })
  }),
  P('timber', 'Timber lorry losing a log', ['forest', 'snow', 'field', 'industrial'], 2.5, (ctx) => {
    const g = new THREE.Group()
    g.add(part(GEO.box, '#3f7a6a', [0, 1.7, -4.2], [2.4, 2.2, 2.2]), part(GEO.box, '#dfe8ff', [0, 2.2, -5.32], [2.1, 0.9, 0.06]), part(GEO.box, '#3b3560', [0, 0.9, 0.6], [2.3, 0.3, 8]))
    for (const s of [-1, 1]) {
      for (const z of [-4.3, -0.5, 2.6, 3.8]) g.add(wheel(s * 1.1, 0.5, z, 1, 0.34))
      for (const z of [-2.4, 0.6, 3.8]) g.add(part(GEO.box, '#6b6484', [s * 1.15, 2, z], [0.1, 2, 0.1]))
      g.add(part(GEO.box, '#f0627e', [s * 0.9, 1, 4.62], [0.3, 0.2, 0.06], [0, 0, 0], '#a02040'))
    }
    for (let i = 0; i < 9; i++) g.add(part(GEO.cyl8, i % 2 ? '#b9715a' : '#a8634d', [-0.75 + (i % 3) * 0.75, 1.4 + Math.floor(i / 3) * 0.68, 0.7], [0.68, 7.4, 0.68], [HALF, 0, 0]))
    const log = new THREE.Group()
    log.add(part(GEO.cyl8, '#b9715a', [0, 0, 0], [0.68, 5, 0.68], [HALF, 0, 0]), part(GEO.cyl8, '#e8c9a0', [0, 0, 2.51], [0.6, 0.02, 0.6], [HALF, 0, 0]))
    return [
      drive('timber', g, 58, false),
      dropped('timber', log, () => (g.position.z < -26 ? new THREE.Vector3(g.position.x + 0.4, 3.4, g.position.z + 2) : null), 3.6, () => {
        ctx.sound('thud')
        ctx.shake(0.4)
      }),
    ]
  }),
  P('tourbus', 'Tour bus of photographing tourists', ['lake', 'ridge', 'city', 'desert', 'forest', 'bridge'], 2.5, (ctx) => {
    const g = new THREE.Group()
    g.add(part(GEO.box, '#fdf4e6', [0, 2, 0], [2.5, 3, 11]), part(GEO.box, '#7fd6c2', [0, 1, 0], [2.54, 0.7, 11.02]), part(GEO.box, '#dfe8ff', [0, 2.5, -5.52], [2.3, 1.5, 0.06]))
    for (const s of [-1, 1]) {
      g.add(part(GEO.box, '#3b3560', [s * 1.26, 2.6, 0.3], [0.04, 1, 9.6]))
      for (const z of [-3.8, 3.4]) g.add(wheel(s * 1.15, 0.52, z, 1.04, 0.34))
    }
    const flashes = Array.from({ length: 7 }, (_, i) => {
      const m = lit(GEO.ico1, '#ffffff', -1.34, 2.6, -4 + i * 1.35, 0.5)
      m.visible = false
      g.add(m)
      return m
    })
    const click = pulse(0.14)
    return drive('tourbus', g, 46, true, (dt) => {
      for (const m of flashes) m.visible = false
      const n = near(g, 75)
      if (n > 0)
        click(dt, () => {
          if (Math.random() < 0.6) {
            pick(flashes).visible = true
            ctx.sound('snap', n * 0.6)
          }
        })
    })
  }),
  P('runaway', 'Tumbleweeds, or a runaway shopping trolley', ['desert', 'wasteland', 'city', 'suburb', 'industrial'], 3, (ctx) => {
    const g = new THREE.Group()
    const dir = either()
    const z = -Math.max(30, ctx.speed * 5)
    if (ctx.biome === 'desert' || ctx.biome === 'wasteland') {
      const weeds = Array.from({ length: 3 + Math.floor(Math.random() * 3) }, (_, i) => {
        const w = new THREE.Group()
        const s = rnd(0.7, 1.3)
        w.add(part(GEO.ico, '#b9976a', [0, 0, 0], [s, s, s]), part(GEO.dodeca, '#a8845a', [0, 0, 0], [s * 0.95, s * 0.95, s * 0.95], [1, 1, 0]))
        w.position.set(-dir * i * rnd(3, 6), 0, rnd(-6, 6))
        g.add(w)
        return { w, s, ph: rnd(0, 6) }
      })
      return across('runaway', g, dir, 5.5, z, 30, (dt, t) => {
        for (const o of weeds) {
          o.w.position.y = o.s / 2 + Math.abs(Math.sin(t * 3 + o.ph)) * 0.9
          o.w.rotation.z -= dir * dt * 6
        }
      })
    }
    g.add(part(GEO.box, '#c9cde0', [0, 0.75, 0], [0.6, 0.5, 0.95]), part(GEO.box, '#f0627e', [0, 1.05, 0.52], [0.66, 0.05, 0.05]), part(GEO.box, '#6b6484', [0, 0.35, 0], [0.5, 0.05, 0.9]))
    g.add(part(GEO.box, '#ffd97a', [0.05, 0.85, -0.1], [0.3, 0.36, 0.3]), part(GEO.ico1, '#7fd6c2', [-0.1, 0.9, 0.25], [0.26, 0.26, 0.26]))
    for (const s of [-1, 1]) for (const k of [-0.4, 0.4]) g.add(wheel(s * 0.26, 0.08, k, 0.16, 0.05))
    g.rotation.y = -dir * HALF
    const rattle = pulse(0.25)
    return across('runaway', g, dir, 3.6, z, 16, (dt, t) => {
      g.rotation.y = -dir * HALF + Math.sin(t * 4) * 0.25
      rattle(dt, () => ctx.sound('clack', near(g, 30) * 0.4))
    })
  }),

  // --- people by the road ---
  P('control', 'Brevet control with soup', ['forest', 'lake', 'field', 'meadow', 'suburb', 'snow'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(table(2.6), part(GEO.cyl8, '#6b6484', [0, 1.1, -0.5], [0.6, 0.45, 0.6]), part(GEO.box, '#fdf4e6', [0, 0.9, 0.6], [0.5, 0.03, 0.7]))
    for (let i = 0; i < 4; i++) g.add(part(GEO.cyl8, '#fdf4e6', [-0.25, 0.94, 0.1 + i * 0.22], [0.12, 0.14, 0.12]))
    const steam = Array.from({ length: 3 }, () => {
      const m = puff('#ffffff', 0, 0, 0, 0.3)
      g.add(m)
      return m
    })
    const crew = [-0.7, 0.7].map((z) => {
      const p = person()
      p.group.position.set(side * 0.9, 0, z)
      p.group.rotation.y = toRoad(side)
      g.add(p.group)
      return p
    })
    armsDown(crew[0])
    const bike = tourBike('#8f9fe0')
    bike.position.set(side * 1.8, 0, 2.2)
    g.add(bike)
    const s2 = sign(pick(['SOUP?', 'STAMP!', '600 KM TO GO']), side * 0.9, 2.9, 0.7, 0.5)
    g.add(s2.sprite)
    g.position.set(off(side, 2.6), 0, ctx.z)
    return scenery('control', g, (_dt, t) => {
      crew[1].arms[0].rotation.z = 0.5 + Math.sin(t * 7) * 0.5
      crew[1].arms[1].rotation.z = -2.9
      crew[0].arms[1].rotation.x = -1.2 + Math.max(0, Math.sin(t * 5)) * 0.8
      steam.forEach((m, i) => {
        const f = (t * 0.5 + i / 3) % 1
        m.position.set(Math.sin(f * 5 + i) * 0.1, 1.4 + f * 1.1, -0.5)
        m.scale.setScalar(0.2 + f * 0.4)
      })
    }, () => {
      s2.dispose()
    })
  }),
  P('photographer', 'Photographer in the ditch', ['forest', 'lake', 'field', 'meadow', 'ridge', 'desert', 'snow', 'bridge'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const p = person()
    p.group.scale.y *= 0.72
    p.arms[0].rotation.set(-1.5, 0, 2.6)
    p.arms[1].rotation.set(-1.5, 0, -2.6)
    g.add(p.group, part(GEO.box, '#2b2838', [0, 1.2, -0.42], [0.34, 0.24, 0.2]), part(GEO.cyl8, '#2b2838', [0, 1.2, -0.85], [0.22, 0.7, 0.22], [HALF, 0, 0]), part(GEO.cyl8, '#dfe8ff', [0, 1.2, -1.21], [0.2, 0.02, 0.2], [HALF, 0, 0]))
    const flash = lit(GEO.ico1, '#ffffff', 0.1, 1.5, -0.5, 1)
    flash.visible = false
    const s = sign(pick(['NICE ONE!', 'CHEESE!', 'LOOK FAST!']), 0, 2.5, 0, 0.5)
    s.sprite.visible = false
    g.add(flash, s.sprite, part(GEO.box, '#6b6484', [0.5, 0.2, 0.3], [0.4, 0.4, 0.5]))
    g.position.set(off(1, 1.5), -0.1, ctx.z)
    g.rotation.y = Math.PI - 0.25
    let shot = -1
    return scenery('photographer', g, (dt) => {
      if (shot < 0 && g.position.z > -24) {
        shot = 0
        ctx.sound('snap')
        ctx.sound('snap', 0.8)
      }
      if (shot < 0) return
      shot += dt
      const f = shot < 0.14 ? shot / 0.14 : shot > 0.3 && shot < 0.44 ? (shot - 0.3) / 0.14 : -1
      flash.visible = f >= 0
      flash.scale.setScalar(0.5 + f * 4)
      s.sprite.visible = shot > 0.5
    }, s.dispose)
  }),
  P('mushrooms', 'Mushroom pickers', ['forest', 'swamp'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const shroom = (x: number, z: number, s: number) => {
      g.add(part(GEO.cyl, '#fdf4e6', [x, 0.2 * s, z], [0.16 * s, 0.4 * s, 0.16 * s]), part(GEO.cone, pick(['#d9455f', '#b9715a', '#ffb347']), [x, 0.48 * s, z], [0.6 * s, 0.28 * s, 0.6 * s]))
    }
    for (let i = 0; i < 12; i++) shroom(rnd(-4, 4), rnd(-5, 5), rnd(0.5, 1.4))
    const pickers = Array.from({ length: 2 }, (_, i) => {
      const p = person()
      p.group.position.set(rnd(-2, 2), 0, -3 + i * 4)
      p.group.rotation.set(0.75, rnd(0, TAU), 0, 'YXZ')
      p.arms[0].rotation.set(-1.2, 0, 2.9)
      p.arms[1].rotation.set(-1.2, 0, -2.9)
      g.add(p.group, part(GEO.cyl8, '#b98a7a', [p.group.position.x + 0.7, 0.2, p.group.position.z], [0.5, 0.36, 0.5]))
      return p
    })
    const lucky = person()
    lucky.group.position.set(-side * 2.5, 0, 0.5)
    lucky.group.rotation.y = toRoad(side)
    const prize = new THREE.Group()
    prize.add(part(GEO.cyl, '#fdf4e6', [0, 0.35, 0], [0.3, 0.7, 0.3]), part(GEO.cone, '#b9715a', [0, 0.85, 0], [1.1, 0.5, 1.1]))
    prize.position.set(0, 2.05, 0)
    lucky.group.add(prize)
    const s = sign(pick(['TATTI!', 'KANTARELLI!', 'DO NOT TELL ANYONE']), -side * 2.5, 3.6, 0.5, 0.55)
    g.add(lucky.group, s.sprite)
    g.position.set(off(side, 6), 0, ctx.z)
    return scenery('mushrooms', g, (_dt, t) => {
      pickers.forEach((p, i) => (p.arms[0].rotation.x = -1.2 + Math.sin(t * 3 + i * 2) * 0.4))
      lucky.group.position.y = Math.abs(Math.sin(t * 4)) * 0.2
    }, s.dispose)
  }),
  P('berries', 'Berry seller', ['forest', 'lake', 'field', 'meadow', 'suburb'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(table(2.2), part(GEO.box, '#6b6484', [0.6 * side, 1.5, 0], [0.06, 3, 0.06]), part(GEO.cone, '#f0627e', [0.6 * side, 3, 0], [3.4, 0.7, 3.4]))
    const berry = pick([['MUSTIKKA 5 €', '#5a6fd0'], ['MANSIKKA 6 €', '#e0405a'], ['LAKKA 12 €', '#ffb347']])
    for (let i = 0; i < 5; i++) g.add(part(GEO.cyl8, '#fdf4e6', [rnd(-0.2, 0.2), 1, -0.85 + i * 0.42], [0.3, 0.26, 0.3]), part(GEO.cyl8, berry[1], [0, 1.14, -0.85 + i * 0.42], [0.26, 0.04, 0.26]))
    const p = person()
    p.group.position.set(side * 0.95, 0, 0)
    p.group.rotation.y = toRoad(side)
    const s = sign(berry[0], 0, 4.1, 0, 0.8)
    g.add(p.group, s.sprite)
    g.position.set(off(side, 3), 0, ctx.z)
    return scenery('berries', g, (_dt, t) => {
      p.arms[0].rotation.z = 0.5 + Math.sin(t * 6) * 0.5
      p.arms[1].rotation.z = -2.9
    }, s.dispose)
  }),
  P('juhannus', 'Midsummer bonfire', ['lake'], 4, (ctx) => {
    const g = new THREE.Group()
    const side = ctx.side
    for (let i = 0; i < 7; i++) g.add(part(GEO.box, '#6b3f2a', [Math.cos(i * 0.9) * 1.1, 2, Math.sin(i * 0.9) * 1.1], [0.3, 4.6, 0.3], [Math.sin(i * 0.9) * 0.45, 0, -Math.cos(i * 0.9) * 0.45]))
    const flames = Array.from({ length: 8 }, (_, i) => {
      const m = lit(GEO.cone, ['#ffb347', '#ff6b3a', '#ffe66b'][i % 3], rnd(-1, 1), 0, rnd(-1, 1), 1)
      g.add(m)
      return m
    })
    const sparks = Array.from({ length: 10 }, () => {
      const m = lit(GEO.box, '#ffe66b', 0, 0, 0, 0.12)
      g.add(m)
      return { m, ph: rnd(0, 1), a: rnd(0, TAU) }
    })
    const halo = new THREE.Mesh(GEO.cyl8, glow('#ff9a4a', 0.22))
    halo.position.y = 0.06
    halo.scale.set(16, 0.02, 16)
    g.add(halo)
    const dancers = Array.from({ length: 7 }, () => {
      const p = person()
      g.add(p.group)
      return p
    })
    g.position.set(off(side, 11), 0, ctx.z)
    const tune = pulse(1.7)
    return scenery('juhannus', g, (dt, t) => {
      flames.forEach((m, i) => {
        const h = 3.5 + Math.sin(t * 11 + i * 1.7) * 1.4
        m.scale.set(1.6, h, 1.6)
        m.position.y = 1 + h / 2
      })
      for (const s of sparks) {
        const f = (t * 0.35 + s.ph) % 1
        s.m.position.set(Math.cos(s.a + f * 3) * (0.5 + f * 2), 4 + f * 10, Math.sin(s.a + f * 3) * (0.5 + f * 2))
      }
      halo.scale.x = halo.scale.z = 16 + Math.sin(t * 9) * 1.2
      dancers.forEach((p, i) => {
        const a = t * 0.5 + (i * TAU) / dancers.length
        p.group.position.set(Math.cos(a) * 5, Math.abs(Math.sin(t * 4 + i)) * 0.15, Math.sin(a) * 5)
        p.group.rotation.y = -a
        p.arms[0].rotation.z = 1.3
        p.arms[1].rotation.z = -1.3
      })
      tune(dt, () => ctx.sound('accordion', near(g, 60)))
    })
  }, { ok: dark }),
  P('maypole', 'Maypole dance', ['meadow', 'field'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.cyl, '#fdf4e6', [0, 4.5, 0], [0.22, 9, 0.22]), part(GEO.box, '#5fa37a', [0, 7.4, 0], [4.2, 0.24, 0.24]), part(GEO.cone, '#5fa37a', [0, 9.2, 0], [0.7, 1, 0.7]))
    for (const s of [-1, 1]) g.add(part(GEO.cyl8, '#5fa37a', [s * 1.8, 6.6, 0], [1.2, 0.16, 1.2], [HALF, 0, 0]), part(GEO.cyl8, '#ffe14f', [s * 1.8, 6.6, 0], [0.5, 0.2, 0.5], [HALF, 0, 0]))
    const ribbons = Array.from({ length: 6 }, (_, i) => {
      const m = part(GEO.box, ['#f0627e', '#ffd97a', '#8f9fe0'][i % 3], [0, 0, 0], [0.1, 5, 0.02])
      const h = new THREE.Group()
      h.position.set(0, 8.6, 0)
      m.position.y = -2.5
      h.add(m)
      g.add(h)
      return h
    })
    const dancers = Array.from({ length: 8 }, () => {
      const p = person()
      p.group.add(part(GEO.cyl8, '#ffe14f', [0, 1.92, 0], [0.4, 0.08, 0.4]))
      g.add(p.group)
      return p
    })
    g.position.set(off(side, 12), 0, ctx.z)
    const tune = pulse(1.7)
    return scenery('maypole', g, (dt, t) => {
      dancers.forEach((p, i) => {
        const a = (i % 2 ? 1 : -1) * t * 0.6 + (i * TAU) / dancers.length
        const r = i % 2 ? 4 : 5.5
        p.group.position.set(Math.cos(a) * r, Math.abs(Math.sin(t * 5 + i)) * 0.2, Math.sin(a) * r)
        p.group.rotation.y = -a
        p.arms[0].rotation.z = 0.7
        p.arms[1].rotation.z = -0.7
      })
      ribbons.forEach((h, i) => h.rotation.set(Math.sin(t * 1.3 + i) * 0.25 + 0.35, (i * TAU) / 6 + t * 0.3, 0, 'YXZ'))
      tune(dt, () => ctx.sound('accordion', near(g, 60)))
    })
  }, { ok: day }),
  P('painter', 'Landscape painter', ['lake', 'meadow', 'field', 'ridge', 'forest', 'bridge'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const side = ctx.biome === 'bridge' ? 1 : either()
    for (const [x, z] of [[-0.45, 0.1], [0.45, 0.1], [0, -0.5]]) g.add(part(GEO.box, '#b98a7a', [x, 0.8, z], [0.05, 1.7, 0.05], [z < 0 ? -0.3 : 0.1, 0, x * 0.3]))
    // The painting, facing the rider: sky, hills, a road, and one small cyclist.
    g.add(lit(GEO.box, '#fdf4e6', 0, 1.35, 0.14, [1.2, 0.9, 0.04]), lit(GEO.box, '#f3b8d0', 0, 1.56, 0.17, [1.08, 0.36, 0.02]), lit(GEO.box, '#7fbf8a', 0, 1.16, 0.17, [1.08, 0.44, 0.02]))
    g.add(lit(GEO.cone4, '#8f84c0', 0, 1.2, 0.185, [0.5, 0.5, 0.01]), lit(GEO.box, '#f0627e', 0.12, 1.12, 0.2, [0.07, 0.12, 0.01]), lit(GEO.ico, '#ffe66b', 0.36, 1.62, 0.19, [0.14, 0.14, 0.01]))
    const p = person()
    p.group.add(part(GEO.cyl8, '#2b2838', [0.06, 1.9, 0], [0.42, 0.1, 0.42]))
    p.group.position.set(0.95, 0, 0.35)
    p.group.rotation.y = HALF + 0.5
    p.arms[1].rotation.z = -2.9
    g.add(p.group)
    g.position.set(off(side, side > 0 ? 1.6 : 2.6), 0, ctx.z)
    g.rotation.y = -side * 0.5
    return scenery('painter', g, (_dt, t) => {
      p.arms[0].rotation.set(-1.3 + Math.sin(t * 3) * 0.25, 0, 2.5 + Math.sin(t * 5) * 0.2)
    })
  }, { ok: day }),
  P('hammock', 'Sleeper in a hammock', ['forest', 'lake', 'meadow', 'swamp'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    for (const z of [-2.6, 2.6]) {
      const tr = tree(7)
      tr.group.position.z = z
      g.add(tr.group)
    }
    const swing = new THREE.Group()
    swing.position.y = 2
    swing.add(part(GEO.box, '#f08aa0', [0, -0.75, 0], [0.9, 0.1, 2.6]), part(GEO.box, '#f08aa0', [0, -0.45, -1.8], [0.5, 0.08, 1.3], [0.5, 0, 0]), part(GEO.box, '#f08aa0', [0, -0.45, 1.8], [0.5, 0.08, 1.3], [-0.5, 0, 0]))
    const belly = part(GEO.ico1, '#8f9fe0', [0, -0.5, 0.1], [0.6, 0.5, 1.5])
    swing.add(belly, part(GEO.ico1, '#ffd2b8', [0, -0.45, -1], [0.34, 0.34, 0.34]), part(GEO.cyl8, '#ffd97a', [0, -0.3, -1], [0.5, 0.06, 0.5], [0.4, 0, 0]))
    const s = sign('Zzz', 0.3, 3.2, -1, 0.5)
    g.add(swing, s.sprite)
    g.position.set(off(side, 5), 0, ctx.z)
    const snore = pulse(3.2)
    return scenery('hammock', g, (dt, t) => {
      swing.rotation.z = Math.sin(t * 1.4) * 0.22
      belly.scale.y = 0.5 + Math.sin(t * 1.96) * 0.07
      s.sprite.position.y = 3.2 + ((t * 0.3) % 1) * 0.8
      snore(dt, () => ctx.sound('snore', near(g, 35)))
    }, s.dispose)
  }),
  P('lumberjacks', 'Lumberjacks racing a saw', ['forest', 'snow'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.cyl8, '#b9715a', [0, 1, 0], [0.8, 4.4, 0.8], [HALF, 0, 0]))
    for (const z of [-1.4, 1.4]) for (const s of [-1, 1]) g.add(part(GEO.box, '#8a5a4a', [s * 0.35, 0.45, z], [0.12, 1.1, 0.12], [0, 0, s * 0.5]))
    const saw = part(GEO.box, '#dcd9ee', [0, 1.5, 0.4], [2.6, 0.3, 0.03])
    const crew = [-1, 1].map((s) => {
      const p = person()
      p.group.position.set(s * 1.5, 0, 0.4)
      p.group.rotation.y = s * HALF
      p.group.add(part(GEO.box, '#d9455f', [0, 1.16, 0], [0.5, 0.68, 0.3]))
      g.add(p.group)
      return p
    })
    const dust = Array.from({ length: 6 }, () => {
      const m = part(GEO.box, '#e8c9a0', [0, 0, 0], [0.06, 0.06, 0.06])
      g.add(m)
      return m
    })
    const ref = person()
    ref.group.position.set(0, 0, 2.6)
    ref.group.rotation.y = toRoad(side)
    const s = sign(pick(['FASTER!', '12.4 s!', 'HEAVE!']), 0, 2.9, 2.6, 0.5)
    g.add(saw, ref.group, s.sprite)
    g.position.set(off(side, 4.5), 0, ctx.z)
    g.rotation.y = side * 0.4
    const rasp = pulse(1.3)
    return scenery('lumberjacks', g, (dt, t) => {
      const k = Math.sin(t * 7)
      saw.position.x = k * 0.5
      crew.forEach((p, i) => {
        p.arms[0].rotation.set(-1.4 + (i ? k : -k) * 0.4, 0, 2.7)
        p.arms[1].rotation.set(-1.4 + (i ? k : -k) * 0.4, 0, -2.7)
      })
      dust.forEach((m, i) => {
        const f = (t * 1.5 + i / 6) % 1
        m.position.set(Math.sin(i * 4) * 0.3, 0.9 - f * 0.9, 0.4 + f * 0.6)
      })
      ref.arms[0].rotation.z = 0.3 + Math.sin(t * 9) * 0.3
      rasp(dt, () => ctx.sound('saw', near(g, 45) * 0.7))
    }, s.dispose)
  }),
  P('biketree', 'Tree hung with old bikes', COUNTRY, 1.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.cyl, '#8a5a4a', [0, 5, 0], [0.9, 10, 0.9]), part(GEO.ico1, '#5fa37a', [0, 11.5, 0], [9, 6, 9]))
    for (let i = 0; i < 5; i++) g.add(part(GEO.cyl, '#8a5a4a', [Math.cos(i * 1.3) * 2, 5 + i * 1.1, Math.sin(i * 1.3) * 2], [0.25, 4.4, 0.25], [Math.sin(i * 1.3) * 1.1, 0, -Math.cos(i * 1.3) * 1.1]))
    const bikes = Array.from({ length: 11 }, (_, i) => {
      const b = tourBike(pick(['#f0627e', '#ffd97a', '#7fd6c2', '#8f9fe0', '#fdf4e6', '#b9715a']))
      const a = i * 2.4
      const r = 1 + (i % 3) * 1.3
      b.position.set(Math.cos(a) * r, 2.6 + i * 0.75, Math.sin(a) * r)
      b.rotation.set(rnd(-0.6, 0.6), rnd(0, TAU), rnd(-1.4, 1.4))
      g.add(b)
      return { b, z: b.rotation.z, ph: rnd(0, 6) }
    })
    g.position.set(off(side, 6), 0, ctx.z)
    return scenery('biketree', g, (_dt, t) => {
      for (const o of bikes) o.b.rotation.z = o.z + Math.sin(t * 0.8 + o.ph) * 0.08
    })
  }),

  // --- animals ---
  P('hedgehogs', 'Hedgehog family crossing', ['forest', 'suburb', 'meadow', 'field'], 3.5, (ctx) => {
    const hog = (s: number): Legged => {
      const h = beast('#8a6a5a', 0.3, 0.2, 0.42, 0.08, { head: [0.16, 0.14, 0.22], headC: '#d9b89a', legW: 0.06 })
      h.group.add(part(GEO.ico, '#5a4638', [0, 0.3, 0.04], [0.46, 0.4, 0.54]), part(GEO.ico1, '#4a3a30', [0, 0.32, 0.06], [0.4, 0.44, 0.48], [0.6, 0.4, 0]))
      h.group.scale.setScalar(s)
      return h
    }
    return crossing('hedgehogs', [hog(1.5), ...Array.from({ length: 3 + Math.floor(Math.random() * 3) }, () => hog(0.85))], 1.5, -Math.max(42, ctx.speed * 9), 0, 0.75)
  }, { ok: (e) => e.night > 0.25 || e.wet > 0 }),
  P('owl', 'Owl gliding through the beam', ['forest', 'snow', 'swamp', 'field', 'meadow'], 4, (ctx) => {
    const b = bird('#e8e2d4')
    const g = b.group
    g.add(part(GEO.ico1, '#e8e2d4', [0, 0.06, -0.3], [0.36, 0.34, 0.3]), part(GEO.cone4, '#ffb347', [0, 0, -0.47], [0.06, 0.1, 0.05], [-HALF, 0, 0]))
    for (const s of [-1, 1]) g.add(lit(GEO.ico, '#ffe14f', s * 0.09, 0.1, -0.44, 0.1), part(GEO.ico, '#16122a', [s * 0.09, 0.1, -0.48], [0.05, 0.05, 0.05]))
    g.scale.setScalar(2.6)
    const dir = either()
    g.position.set(ROAD_X - dir * 55, 9, -Math.max(22, ctx.speed * 3.5))
    g.rotation.y = -dir * HALF
    ctx.sound('hoot')
    return mover('owl', g, 0, (dt, t) => {
      g.position.x += dir * 11 * dt
      const u = (g.position.x - ROAD_X) / 55
      g.position.y = 2.6 + u * u * 7
      g.rotation.z = -dir * 0.15
      b.wings.forEach((w, k) => (w.rotation.z = (k ? 1 : -1) * (0.15 + Math.sin(t * 2.2) * 0.25)))
      return Math.abs(g.position.x - ROAD_X) < 75
    })
  }, { ok: dark }),
  P('bats', 'Bats around the bike light', EARTH, 4, (ctx) => {
    const g = new THREE.Group()
    const list = Array.from({ length: 12 }, () => {
      const b = bird('#2b2838')
      b.group.scale.setScalar(rnd(0.3, 0.42))
      g.add(b.group)
      return { b, a: rnd(0.8, 1.9), c: rnd(0.9, 2.2), d: rnd(1.3, 2.6), ph: rnd(0, 6) }
    })
    const chirp = pulse(0.5)
    return sky('bats', g, 24, (dt, t) => {
      const come = clamp(Math.min(t / 3, (24 - t) / 3))
      for (const o of list) {
        const x = Math.sin(t * o.a + o.ph) * 3 + Math.sin(t * o.d * 2) * 0.5
        const z = -6 + Math.cos(t * o.c + o.ph) * 3.5
        o.b.group.position.set(x, 2 + Math.sin(t * o.d + o.ph) * 1 + (1 - come) * 12, z - (1 - come) * 30)
        o.b.group.rotation.y = Math.atan2(-Math.cos(t * o.a + o.ph), Math.sin(t * o.c + o.ph))
        o.b.wings.forEach((w, k) => (w.rotation.z = (k ? 1 : -1) * Math.sin(t * 22 + o.ph) * 0.8))
      }
      chirp(dt, () => ctx.sound('squeak', come * rnd(0.2, 0.6)))
    })
  }, { ok: dark }),
  P('beaver', 'Beaver felling a tree', ['lake', 'swamp'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const side = ctx.biome === 'lake' ? ctx.side : either()
    const tr = tree(9)
    const stump = part(GEO.cyl, '#8a5a4a', [0, 0.3, 0], [0.66, 0.6, 0.66])
    const falling = new THREE.Group()
    falling.position.y = 0.6
    tr.group.position.y = -0.6
    falling.add(tr.group)
    const bv = beast('#8a5a4a', 0.42, 0.36, 0.8, 0.12, { head: [0.3, 0.26, 0.3], legW: 0.1 })
    const tail = part(GEO.box, '#4a3a30', [0, 0.14, 0.62], [0.34, 0.06, 0.5])
    bv.group.add(tail, part(GEO.box, '#fdf4e6', [0, 0.36, -0.72], [0.1, 0.1, 0.04]))
    bv.group.position.set(-side * 0.9, 0, 0)
    bv.group.rotation.y = -side * HALF
    g.add(stump, falling, bv.group)
    g.position.set(off(side, 6), 0, ctx.z)
    let fall = -1
    let splashed = false
    return scenery('beaver', g, (dt, t) => {
      if (fall < 0) bv.head.rotation.x = Math.sin(t * 16) * 0.2
      if (fall < 0 && g.position.z > -55) {
        fall = 0
        ctx.sound('crack', near(g, 70))
      }
      if (fall < 0) return
      fall += dt
      const f = clamp(fall / 2.2)
      falling.rotation.z = -side * f * f * 1.5
      if (f >= 1 && !splashed) {
        splashed = true
        ctx.sound('splash', near(g, 70))
      }
      // A satisfied slap of the tail.
      tail.rotation.x = f >= 1 ? Math.max(0, Math.sin(t * 7)) * 0.7 : 0
    })
  }),
  P('swans', 'Swans, one of them hissing', ['lake'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = ctx.side
    const swan = (c: string, s: number) => {
      const w = new THREE.Group()
      w.add(part(GEO.ico1, c, [0, 0.3, 0], [0.6, 0.5, 1.1]), part(GEO.cone, c, [0, 0.45, 0.6], [0.3, 0.5, 0.3], [HALF + 0.5, 0, 0]))
      const neck = new THREE.Group()
      neck.position.set(0, 0.4, -0.4)
      neck.add(part(GEO.box, c, [0, 0.4, 0], [0.12, 0.8, 0.12]), part(GEO.box, c, [0, 0.8, -0.12], [0.14, 0.14, 0.3]), part(GEO.cone4, '#ff8a3a', [0, 0.78, -0.36], [0.1, 0.22, 0.08], [-HALF, 0, 0]))
      w.add(neck)
      w.scale.setScalar(s)
      return { w, neck }
    }
    const family = [swan('#ffffff', 1.3), swan('#ffffff', 1.2), ...Array.from({ length: 4 }, () => swan('#b9b4c8', 0.5))].map((o, i) => {
      o.w.position.set(side * (ROAD_HALF + 17 + (i % 2) * 1.5), -0.1, i * 1.6)
      g.add(o.w)
      return o
    })
    const angry = swan('#ffffff', 1.3)
    const wings = [-1, 1].map((s) => {
      const m = part(GEO.box, '#ffffff', [s * 0.5, 0.6, 0.1], [0.8, 0.06, 0.7], [0, 0, s * 0.6])
      angry.w.add(m)
      return m
    })
    angry.w.add(part(GEO.box, '#3b3560', [-0.1, 0, 0], [0.06, 0.5, 0.06]), part(GEO.box, '#3b3560', [0.1, 0, 0], [0.06, 0.5, 0.06]))
    angry.w.position.set(side * (ROAD_HALF + 1.3), 0.3, -3)
    angry.w.rotation.y = toRoad(side)
    g.add(angry.w)
    g.position.set(ROAD_X, 0, ctx.z)
    let hissed = false
    return scenery('swans', g, (dt, t) => {
      family.forEach((o, i) => {
        o.w.position.z -= dt * 0.6
        o.w.position.y = -0.1 + Math.sin(t * 1.5 + i) * 0.03
      })
      const n = clamp(1 - Math.abs(g.position.z - 3) / 22)
      angry.neck.rotation.x = -n * 1.1 + Math.sin(t * 14) * 0.08 * n
      wings.forEach((m, k) => (m.rotation.z = (k ? 1 : -1) * (0.6 + n * 0.5 + Math.sin(t * 9) * 0.2 * n)))
      if (!hissed && n > 0.4) {
        hissed = true
        ctx.sound('hiss')
      }
    })
  }),
  P('lynx', 'Lynx watching from a rock', ['forest', 'snow', 'ridge'], 1, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const C = '#d9a878'
    g.add(part(GEO.dodeca, '#8f8aa8', [0, 0.8, 0], [3.2, 1.8, 2.8]), part(GEO.box, C, [0, 2.15, 0.1], [0.5, 0.9, 0.6], [-0.25, 0, 0]), part(GEO.box, C, [0, 1.85, 0.4], [0.56, 0.4, 0.5]))
    for (const s of [-1, 1]) g.add(part(GEO.box, C, [s * 0.16, 1.95, -0.22], [0.14, 0.6, 0.14]))
    const head = new THREE.Group()
    head.position.set(0, 2.75, -0.1)
    head.add(part(GEO.box, C, [0, 0, 0], [0.46, 0.4, 0.4]), part(GEO.box, '#fdf4e6', [0, -0.1, -0.2], [0.3, 0.2, 0.1]), part(GEO.box, '#fdf4e6', [0, -0.22, 0], [0.56, 0.14, 0.3]))
    for (const s of [-1, 1]) head.add(part(GEO.cone4, C, [s * 0.16, 0.3, 0], [0.14, 0.26, 0.1]), part(GEO.box, '#2b2838', [s * 0.16, 0.47, 0], [0.03, 0.14, 0.03]), lit(GEO.ico, '#d8ff7a', s * 0.11, 0.05, -0.21, 0.07))
    const tail = part(GEO.box, '#2b2838', [0, 1.8, 0.7], [0.12, 0.12, 0.2])
    g.add(head, tail)
    g.position.set(off(side, 5), 0, ctx.z)
    return scenery('lynx', g, (_dt, t) => {
      head.rotation.y = yawToRider(g.position.x, g.position.z)
      tail.rotation.y = Math.sin(t * 5) * 0.5
    })
  }),
  P('cows', 'Cows that all turn to look', ['field', 'meadow'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    for (let z = -14; z <= 14; z += 4) g.add(part(GEO.box, '#b98a7a', [0, 0.6, z], [0.14, 1.2, 0.14]))
    for (const y of [0.5, 1]) g.add(part(GEO.box, '#b98a7a', [0, y, 0], [0.06, 0.1, 28]))
    const yaw = toRoad(side) * -1 + Math.PI
    const herd = Array.from({ length: 7 }, (_, i) => {
      const c = beast('#fdf4e6', 0.7, 0.75, 1.7, 0.7, { head: [0.4, 0.42, 0.62], legW: 0.16 })
      c.group.add(part(GEO.box, '#2b2838', [0.2, 1.2, 0.3], [0.5, 0.5, 0.7]), part(GEO.box, '#2b2838', [-0.25, 1.15, -0.5], [0.3, 0.4, 0.4]), part(GEO.box, '#f08aa0', [0, 0.62, 0.3], [0.3, 0.16, 0.3]))
      c.head.add(part(GEO.box, '#f08aa0', [0, -0.08, -0.62], [0.36, 0.22, 0.1]))
      const local = new THREE.Vector3(side * rnd(1.6, 6), 0, -12 + i * 4 + rnd(-1, 1))
      c.group.position.copy(local)
      const own = yaw + rnd(-0.5, 0.5)
      c.group.rotation.y = own
      g.add(c.group)
      return { ...c, yaw: own }
    })
    g.position.set(off(side, 2.5), 0, ctx.z)
    let mooed = false
    return scenery('cows', g, (_dt, t) => {
      herd.forEach((c, i) => {
        const want = clamp(wrap(yawToRider(g.position.x + c.group.position.x, g.position.z + c.group.position.z) - c.yaw), -1.5, 1.5)
        c.head.rotation.y = want
        c.head.rotation.x = Math.sin(t * 6 + i) * 0.04
      })
      if (!mooed && g.position.z > -45) {
        mooed = true
        ctx.sound('moo')
      }
    })
  }),
  P('stork', 'Stork nest on a pole', ['field', 'meadow', 'suburb', 'swamp'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.cyl, '#8a5a4a', [0, 4, 0], [0.3, 8, 0.3]), part(GEO.cyl8, '#b98a7a', [0, 8.1, 0], [2.4, 0.5, 2.4]), part(GEO.cyl8, '#8a6a5a', [0, 8.3, 0], [2, 0.4, 2]))
    const st = new THREE.Group()
    st.position.set(0.3, 8.5, 0)
    st.add(part(GEO.ico1, '#ffffff', [0, 1.3, 0], [0.6, 0.6, 1.1]), part(GEO.box, '#2b2838', [0, 1.3, 0.45], [0.62, 0.4, 0.5]))
    for (const s of [-1, 1]) st.add(part(GEO.box, '#e0405a', [s * 0.12, 0.5, 0], [0.05, 1, 0.05]))
    const neck = new THREE.Group()
    neck.position.set(0, 1.5, -0.4)
    neck.add(part(GEO.box, '#ffffff', [0, 0.4, 0], [0.14, 0.8, 0.14]), part(GEO.ico, '#ffffff', [0, 0.85, -0.05], [0.26, 0.24, 0.3]))
    const beak = part(GEO.cone4, '#e0405a', [0, 0.82, -0.5], [0.08, 0.7, 0.08], [-HALF, 0, 0])
    neck.add(beak)
    st.add(neck)
    st.rotation.y = toRoad(side)
    const chicks = Array.from({ length: 3 }, (_, i) => {
      const m = part(GEO.ico1, '#dcd9ee', [-0.5 + i * 0.3, 8.6, -0.4 + (i % 2) * 0.5], [0.3, 0.3, 0.3])
      g.add(m)
      return m
    })
    g.add(st)
    g.position.set(off(side, 5), 0, ctx.z)
    const clap = pulse(0.22)
    return scenery('stork', g, (dt, t) => {
      const clapping = t % 6 < 2
      neck.rotation.x = clapping ? 0.9 : Math.sin(t * 0.8) * 0.15
      beak.rotation.x = -HALF + (clapping ? Math.sin(t * 28) * 0.12 : 0)
      chicks.forEach((m, i) => (m.position.y = 8.6 + Math.max(0, Math.sin(t * 5 + i * 2)) * 0.25))
      if (clapping) clap(dt, () => ctx.sound('clack', near(g, 50) * 0.5))
    })
  }),
  P('elkswim', 'Elk swimming across the lake', ['lake'], 2, (ctx) => {
    const g = new THREE.Group()
    const side = ctx.side
    const C = '#6b4a3a'
    g.add(part(GEO.box, C, [0, 0.3, -0.5], [0.4, 0.5, 1]), part(GEO.box, C, [0, 0.15, -1.1], [0.34, 0.34, 0.5]), part(GEO.ico1, C, [0, 0.05, 0.8], [0.9, 0.5, 1.6]))
    for (const s of [-1, 1]) {
      g.add(part(GEO.box, '#d9c2a0', [s * 0.6, 0.85, -0.4], [0.8, 0.08, 0.5], [0, 0, s * 0.4]), part(GEO.box, C, [s * 0.26, 0.55, -0.25], [0.1, 0.24, 0.06]))
      for (let i = 0; i < 3; i++) g.add(part(GEO.box, '#d9c2a0', [s * (0.5 + i * 0.25), 1.05 + i * 0.1, -0.4 + (i - 1) * 0.2], [0.07, 0.3, 0.07]))
      const wake = new THREE.Mesh(GEO.box, glow('#ffffff', 0.5))
      wake.position.set(s * 2, -0.02, 3.4)
      wake.scale.set(0.2, 0.02, 8)
      wake.rotation.y = s * 0.45
      g.add(wake)
    }
    g.scale.setScalar(1.6)
    g.position.set(off(side, 19), -0.15, ctx.z)
    g.rotation.y = side * 0.5
    return mover('elkswim', g, -1.6, (dt, t) => {
      g.position.x += side * dt * 0.9
      g.position.y = -0.15 + Math.sin(t * 2.4) * 0.06
    })
  }),
  P('butterflies', 'Butterflies around the handlebars', COUNTRY, 3, () => {
    const g = new THREE.Group()
    const list = Array.from({ length: 9 }, () => {
      const b = new THREE.Group()
      const c = pick(['#ffb347', '#ffe66b', '#8fc8ff', '#ffffff', '#f08aa0'])
      const wings = [-1, 1].map((s) => {
        const h = new THREE.Group()
        h.add(lit(GEO.box, c, s * 0.05, 0, 0, [0.1, 0.004, 0.11]))
        b.add(h)
        return h
      })
      g.add(b)
      return { b, wings, a: rnd(0.7, 1.6), c: rnd(0.6, 1.5), ph: rnd(0, 6), r: rnd(0.3, 0.9) }
    })
    return sky('butterflies', g, 30, (_dt, t) => {
      const come = clamp(Math.min(t / 4, (30 - t) / 4))
      for (const o of list) {
        o.b.position.set(Math.sin(t * o.a + o.ph) * o.r * 1.4, 1.05 + Math.sin(t * o.c * 2 + o.ph) * 0.3 + (1 - come) * 3, -2.2 + Math.cos(t * o.c + o.ph) * o.r - (1 - come) * 18)
        o.b.rotation.y = t * o.a + o.ph
        o.wings.forEach((w, k) => (w.rotation.z = (k ? 1 : -1) * (0.3 + Math.sin(t * 20 + o.ph) * 0.9)))
      }
    })
  }, { ok: (e) => day(e) && e.wet < 0.05 }),

  // --- one environment each ---
  P('cleaners', 'Window cleaners on a gondola', ['city'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const pod = new THREE.Group()
    pod.add(part(GEO.box, '#ffd97a', [0, 0.1, 0], [1, 0.14, 3.4]), part(GEO.box, '#ffd97a', [-0.5, 0.65, 0], [0.06, 0.06, 3.4]), part(GEO.box, '#ffd97a', [0.5, 0.65, 0], [0.06, 0.06, 3.4]))
    for (const z of [-1.65, 1.65]) pod.add(part(GEO.box, '#3b3560', [0, 15, z], [0.04, 30, 0.04]), part(GEO.box, '#ffd97a', [0, 0.4, z], [1, 0.6, 0.06]))
    const crew = [-0.8, 0.8].map((z, i) => {
      const p = person()
      p.group.position.set(0, 0.17, z)
      p.group.rotation.y = i ? toRoad(side) : -toRoad(side)
      pod.add(p.group)
      return p
    })
    g.add(pod)
    // Hung just clear of the house fronts, which start at the back of the pavement.
    g.position.set(off(side, 4.2), 0, ctx.z)
    return scenery('cleaners', g, (_dt, t) => {
      pod.position.y = 5.5 + Math.sin(t * 0.3) * 2.6
      pod.rotation.x = Math.sin(t * 1.1) * 0.02
      crew[1].arms[0].rotation.z = 0.5 + Math.sin(t * 7) * 0.5
      crew[1].arms[1].rotation.z = -2.9
      crew[0].arms[0].rotation.set(-1.5, 0, 0.6 + Math.sin(t * 5) * 0.5)
      crew[0].arms[1].rotation.z = -2.9
    })
  }),
  P('flashmob', 'Flash mob', ['city', 'suburb'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const crowd = Array.from({ length: 12 }, (_, i) => {
      const p = person()
      p.group.position.set(side * (1 + Math.floor(i / 4) * 1.5), 0, ((i % 4) - 1.5) * 1.5)
      g.add(p.group)
      return p
    })
    g.add(part(GEO.box, '#3b3560', [0, 0.4, 4.4], [1.1, 0.8, 0.5]), part(GEO.cyl8, '#dcd9ee', [-0.3, 0.4, 4.14], [0.4, 0.04, 0.4], [HALF, 0, 0]), part(GEO.cyl8, '#dcd9ee', [0.3, 0.4, 4.14], [0.4, 0.04, 0.4], [HALF, 0, 0]))
    g.position.set(off(side, 1.6), 0, ctx.z)
    const beat = pulse(0.48)
    let n = 0
    return scenery('flashmob', g, (dt, t) => {
      const b = t / 0.48
      const move = Math.floor(b / 8) % 3
      crowd.forEach((p, i) => {
        const k = Math.sin(b * Math.PI)
        p.group.position.y = Math.abs(k) * (move === 1 ? 0.35 : 0.12)
        p.group.rotation.y = toRoad(side) + (move === 2 ? b * 0.8 : Math.sin(b * Math.PI * 0.5) * 0.4)
        p.arms[0].rotation.z = move === 0 ? (k > 0 ? 0.2 : 2.2) : 0.6 + k * 0.5
        p.arms[1].rotation.z = move === 0 ? (k > 0 ? -2.2 : -0.2) : -0.6 + k * 0.5
        p.group.position.x = side * (1 + Math.floor(i / 4) * 1.5) + Math.sin(b * Math.PI * 0.25) * 0.4
      })
      beat(dt, () => {
        const v = near(g, 55)
        ctx.sound('kick', v)
        if (n++ % 4 === 0) ctx.sound('synth', v)
        else ctx.sound('hat', v)
      })
    })
  }),
  P('duck', 'Giant inflatable duck', ['city'], 0.7, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const d = new THREE.Group()
    d.add(part(GEO.ico1, '#ffe14f', [0, 0.7, 0.1], [1.9, 1.4, 2.3]), part(GEO.ico1, '#ffe14f', [0, 1.7, -0.75], [1.2, 1.15, 1.2]), part(GEO.cone, '#ffe14f', [0, 1.1, 1.2], [0.8, 0.9, 0.8], [HALF + 0.9, 0, 0]))
    d.add(part(GEO.box, '#ff8a3a', [0, 1.55, -1.4], [0.6, 0.18, 0.5]), part(GEO.box, '#ff8a3a', [0, 1.45, -1.36], [0.5, 0.1, 0.4]))
    for (const s of [-1, 1]) d.add(part(GEO.ico, '#16122a', [s * 0.36, 1.9, -1.2], [0.16, 0.2, 0.1]), part(GEO.ico1, '#ffd62a', [s * 0.9, 0.75, 0.2], [0.4, 0.8, 1.3]))
    d.rotation.y = toRoad(side) + 0.35
    g.add(d)
    // Wedged between the house fronts, high enough to ride under.
    g.position.set(ROAD_X, 8, ctx.z)
    let squeaked = false
    return scenery('duck', g, (_dt, t) => {
      d.position.y = Math.sin(t * 1.3) * 0.4
      d.rotation.z = Math.sin(t * 0.9) * 0.05
      d.scale.set(8, 8 + Math.sin(t * 2.6) * 0.2, 8)
      if (!squeaked && g.position.z > -50) {
        squeaked = true
        ctx.sound('squeak', 1)
        ctx.sound('squeak', 0.7)
      }
    })
  }),
  P('kidrace', 'Kid on a tiny bike racing you', ['suburb'], 3.5, (ctx) => {
    const g = new THREE.Group()
    const kid = cyclist(pick(['#f0627e', '#ffd97a', '#7fd6c2']))
    kid.scale.setScalar(0.6)
    const s = sign(pick(['RACE YOU!', 'I AM FASTER!', 'VROOM!']), 0, 1.9, 0, 0.45)
    const streamers = [-1, 1].map((k) => {
      const m = part(GEO.box, '#f08aa0', [k * 0.13, 0.52, -0.2], [0.02, 0.02, 0.3])
      g.add(m)
      return m
    })
    g.add(kid, s.sprite)
    g.position.set(off(1, 1.5), 0, -38)
    return {
      ...mover('kidrace', g, -Math.max(0.5, ctx.speed - 1.5), (_dt, t) => {
        g.rotation.z = Math.sin(t * 9) * 0.07
        g.position.x = off(1, 1.5) + Math.sin(t * 2.2) * 0.2
        streamers.forEach((m, k) => (m.rotation.y = Math.sin(t * 14 + k) * 0.5))
      }),
      dispose: s.dispose,
    }
  }, { ok: day }),
  P('mower', 'Escaped robot lawnmower', ['suburb'], 3, (ctx) => {
    const g = new THREE.Group()
    const dir = either()
    const bot = new THREE.Group()
    bot.add(part(GEO.box, '#3f9a5a', [0, 0.2, 0], [0.55, 0.22, 0.75]), part(GEO.box, '#2b2838', [0, 0.32, -0.1], [0.4, 0.08, 0.4]), lit(GEO.ico, '#7dff8a', 0, 0.4, -0.2, 0.08))
    for (const s of [-1, 1]) bot.add(wheel(s * 0.3, 0.12, 0.2, 0.24, 0.06))
    const owner = person()
    owner.group.position.z = 3.6
    owner.group.add(part(GEO.box, '#fdf4e6', [0, 0.95, -0.15], [0.5, 0.7, 0.04]))
    const s = sign(pick(['COME BACK!', 'NOT THE ROAD!', 'SIT! STAY!']), 0, 2.9, 3.6, 0.5)
    const clippings = Array.from({ length: 5 }, () => {
      const m = part(GEO.box, '#7fbf5a', [0, 0, 0], [0.05, 0.05, 0.05])
      g.add(m)
      return m
    })
    g.add(bot, owner.group, s.sprite)
    g.rotation.y = -dir * HALF
    return across('mower', g, dir, 2.3, -Math.max(34, ctx.speed * 6), 14, (_dt, t) => {
      bot.rotation.y = Math.sin(t * 5) * 0.3
      owner.group.position.y = Math.abs(Math.sin(t * 9)) * 0.14
      owner.arms[0].rotation.z = 0.4 + Math.sin(t * 9) * 0.4
      owner.arms[1].rotation.z = -0.4 + Math.sin(t * 9) * 0.4
      clippings.forEach((m, i) => {
        const f = (t * 2 + i / 5) % 1
        m.position.set(Math.sin(i * 5) * 0.3, 0.2 + Math.sin(f * Math.PI) * 0.5, 0.4 + f * 0.9)
      })
    })
  }),
  P('chimney', 'Chimney demolition', ['industrial'], 1.2, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const stack = new THREE.Group()
    for (let i = 0; i < 9; i++) stack.add(part(GEO.cyl8, i % 2 ? '#fdf4e6' : '#d9455f', [0, 4 + i * 8, 0], [9 - i * 0.45, 8, 9 - i * 0.45]))
    const dust = Array.from({ length: 14 }, () => {
      const m = puff('#b9b4c8', 0, 0, 0, 1)
      m.visible = false
      g.add(m)
      return { m, a: rnd(0, TAU), r: rnd(0.3, 1) }
    })
    g.add(stack)
    g.position.set(off(side, 85), 0, ctx.z - 30)
    let fall = -1
    let down = false
    return scenery('chimney', g, (dt) => {
      if (fall < 0 && g.position.z > -230) {
        fall = 0
        ctx.sound('boom')
      }
      if (fall < 0) return
      fall += dt
      // The charge goes off, a long second of nothing, and then it leans.
      const f = clamp((fall - 1.6) / 4.6)
      stack.rotation.z = -side * f * f * f * 1.5
      if (f >= 1 && !down) {
        down = true
        ctx.sound('thud')
        ctx.sound('rumble', 0.6)
      }
      if (down && fall < 7.4) ctx.shake(0.7 * (1 - (fall - 6.2) / 1.2))
      for (const d of dust) {
        const k = down ? clamp((fall - 6.2) / 6) : clamp(fall / 3) * 0.25
        d.m.visible = true
        d.m.position.set(Math.cos(d.a) * d.r * (10 + k * 40) + (down ? side * d.r * 60 : 0), 2 + k * 14 * d.r, Math.sin(d.a) * d.r * (10 + k * 30))
        d.m.scale.setScalar(6 + k * 26)
      }
    })
  }),
  P('housecrane', 'Crane lifting a house over the road', ['industrial', 'suburb', 'city'], 1.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.box, '#ffc94a', [0, 21, 0], [1.6, 42, 1.6]), part(GEO.box, '#ffc94a', [-side * 14, 42, 0], [44, 1.3, 1.3]), part(GEO.box, '#6b6484', [side * 9, 41, 0], [4, 3, 3]), part(GEO.box, '#dfe8ff', [-side * 1.6, 39.5, 0], [1.6, 2, 2]))
    for (let y = 2; y < 42; y += 4) g.add(part(GEO.box, '#e0a83a', [0, y, 0], [1.7, 0.16, 1.7], [0, 0, 0.5]))
    const hang = new THREE.Group()
    hang.position.set(-side * 22, 41.4, 0)
    hang.add(part(GEO.box, '#3b3560', [0, -12, 0], [0.08, 24, 0.08]))
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) hang.add(part(GEO.box, '#3b3560', [x * 1.6, -25.3, z * 1.6], [0.05, 3.4, 0.05], [z * 0.75, 0, -x * 0.75]))
    hang.add(part(GEO.box, pick(['#f5a487', '#fdf4e6', '#7fd6c2']), [0, -29.3, 0], [6.4, 4.6, 6.4]), part(GEO.cone4, '#b9715a', [0, -25.6, 0], [10, 3, 10], [0, Math.PI / 4, 0]), part(GEO.box, '#8a5a4a', [0, -30.4, -3.22], [1, 2.2, 0.06]))
    for (const x of [-1.8, 1.8]) hang.add(part(GEO.box, '#dfe8ff', [x, -28.6, -3.22], [1.1, 1.1, 0.06]))
    const man = person()
    man.group.position.set(-side * 9, 0, 2)
    man.group.rotation.y = toRoad(side)
    man.group.add(part(GEO.cyl8, '#ffc94a', [0, 1.9, 0], [0.4, 0.16, 0.4]))
    g.add(hang, man.group)
    g.position.set(off(side, 14), 0, ctx.z)
    return scenery('housecrane', g, (_dt, t) => {
      hang.rotation.z = Math.sin(t * 0.7) * 0.05
      hang.rotation.x = Math.sin(t * 0.5) * 0.035
      hang.rotation.y = Math.sin(t * 0.23) * 0.4
      man.arms[0].rotation.z = 0.6 + Math.sin(t * 4) * 0.5
      man.arms[1].rotation.z = -0.6 - Math.sin(t * 4) * 0.5
    })
  }),
  P('drawbridge', 'Drawbridge opening for a boat', ['bridge'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const leaves = [-1, 1].map((s) => {
      const leaf = new THREE.Group()
      leaf.position.set(0, 0, s * 24)
      leaf.add(part(GEO.box, '#8f8aa8', [0, 0, -s * 12], [7, 0.8, 24]), part(GEO.box, '#f0627e', [3.3, 0.9, -s * 12], [0.14, 1, 24]), part(GEO.box, '#f0627e', [-3.3, 0.9, -s * 12], [0.14, 1, 24]))
      g.add(leaf, part(GEO.box, '#b9b4c8', [0, -5.5, s * 27], [10, 11, 7]), part(GEO.box, '#fdf4e6', [4.5, 5, s * 27], [4, 9, 4]), part(GEO.cone4, '#d9455f', [4.5, 11, s * 27], [6.4, 3, 6.4], [0, Math.PI / 4, 0]))
      for (const k of [1, 2, 3]) g.add(part(GEO.box, '#8f8aa8', [0, 0, s * (27 + k * 22)], [7, 0.8, 22]), part(GEO.box, '#b9b4c8', [0, -5.5, s * (27 + k * 22 + 10)], [3, 11, 3]))
      return leaf
    })
    const boat = new THREE.Group()
    boat.add(part(GEO.box, '#fdf4e6', [0, 0.8, 0], [3, 1.6, 9]), part(GEO.cone4, '#fdf4e6', [0, 0.8, -5.6], [2.1, 2.6, 1.6], [-HALF, Math.PI / 4, 0]), part(GEO.box, '#7fd6c2', [0, 2.2, 1], [2.2, 1.4, 3.4]), part(GEO.box, '#3b3560', [0, 7, -0.5], [0.14, 11, 0.14]))
    boat.add(part(GEO.prism, '#fdf4e6', [0, 7.2, 1.6], [3.8, 0.06, 9], [0, 0, HALF]), part(GEO.prism, '#f0627e', [0, 6, -2.6], [3, 0.06, 7], [0, Math.PI, HALF]))
    boat.rotation.y = side * HALF
    boat.position.set(side * 45, -9, 0)
    g.add(boat)
    g.position.set(off(side, 50), 0, ctx.z - 20)
    let open = -1
    return scenery('drawbridge', g, (dt, t) => {
      if (open < 0 && g.position.z > -290) {
        open = 0
        ctx.sound('bells', near(g, 400) * 0.6)
      }
      if (open < 0) return
      open += dt
      const f = clamp(open / 7)
      const a = f * f * (3 - 2 * f) * 1.15
      leaves.forEach((l, i) => (l.rotation.x = (i ? -1 : 1) * a))
      boat.position.x = side * 45 - side * Math.max(0, open - 5) * 4.5
      boat.position.y = -9 + Math.sin(t * 1.2) * 0.12
      boat.rotation.z = Math.sin(t * 0.9) * 0.03
    })
  }),
  P('wingsuit', 'Wingsuit flyer', ['bridge', 'ridge'], 2, (ctx) => {
    const g = new THREE.Group()
    const dir = either()
    const f = new THREE.Group()
    const C = pick(['#f0627e', '#ffd97a', '#7fd6c2'])
    f.add(part(GEO.box, C, [0, 0, 0], [0.44, 0.24, 1.5]), part(GEO.ico1, '#fdf4e6', [0, 0.04, -0.95], [0.32, 0.3, 0.34]), part(GEO.prism, '#3b3560', [0, 0, 0.15], [2.6, 0.05, 1.5], [0, Math.PI, 0]), part(GEO.box, '#3b3560', [0, 0, 1.1], [0.8, 0.05, 0.9]))
    f.scale.setScalar(1.5)
    const trail = Array.from({ length: 16 }, () => {
      const m = new THREE.Mesh(GEO.ico1, glow('#ff8ad0', 0.6))
      m.visible = false
      g.add(m)
      return { m, born: -9 }
    })
    g.add(f)
    g.position.set(ROAD_X, 0, -Math.max(55, ctx.speed * 6))
    f.rotation.set(0.25, -dir * HALF, 0, 'YXZ')
    let x = -dir * 120
    let n = 0
    let heard = false
    const smoke = pulse(0.12)
    return scenery('wingsuit', g, (dt, t) => {
      x += dir * 34 * dt
      const u = x / 120
      f.position.set(x, 9 + 16 * u * u + (u < 0 ? 22 * -u : 0), 0)
      f.rotation.z = Math.sin(t * 3) * 0.2
      smoke(dt, () => {
        const p = trail[n++ % trail.length]
        p.born = t
        p.m.position.copy(f.position)
      })
      for (const p of trail) {
        const a = t - p.born
        p.m.visible = a < 1.9
        p.m.scale.setScalar(0.5 + a * 1.4)
        ;(p.m.material as THREE.MeshBasicMaterial).opacity = 0.6 * clamp(1 - a / 1.9)
      }
      if (!heard && Math.abs(x) < 25) {
        heard = true
        ctx.sound('whoosh', near(g, 140))
      }
      return Math.abs(x) < 170
    })
  }, { ok: day }),
  P('ghostrider', 'Ghost on a penny-farthing', ['swamp', 'forest'], 0.8, (ctx) => {
    const g = new THREE.Group()
    const mat = new THREE.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: 0.5, depthWrite: false })
    const add = (geo: THREE.BufferGeometry, pos: V3, scale: V3, rot: V3 = [0, 0, 0]) => {
      const m = new THREE.Mesh(geo, mat)
      m.position.set(...pos)
      m.scale.set(...scale)
      m.rotation.set(...rot)
      g.add(m)
      return m
    }
    const big = add(GEO.cyl8, [0, 0.8, -0.2], [1.6, 0.04, 1.6], [0, 0, HALF])
    add(GEO.cyl8, [0, 0.25, 0.9], [0.5, 0.04, 0.5], [0, 0, HALF])
    add(GEO.box, [0, 1.3, 0.4], [0.05, 0.05, 1.5], [-0.8, 0, 0])
    add(GEO.box, [0, 1.75, -0.2], [0.5, 0.04, 0.04])
    add(GEO.box, [0, 2.2, 0.05], [0.4, 0.7, 0.26], [-0.2, 0, 0])
    add(GEO.ico1, [0, 2.75, -0.05], [0.3, 0.32, 0.3])
    add(GEO.cyl8, [0, 3.05, -0.05], [0.26, 0.36, 0.26])
    add(GEO.cyl8, [0, 2.9, -0.05], [0.44, 0.04, 0.44])
    add(GEO.box, [0, 1.9, 0.5], [0.5, 0.03, 0.9], [0.5, 0, 0])
    g.position.set(FAR_LANE, 0, -260)
    g.rotation.y = Math.PI
    let heard = false
    return mover('ghostrider', g, 3, (dt, t) => {
      big.rotation.x += dt * 4
      g.position.y = 0.1 + Math.sin(t * 1.3) * 0.08
      mat.opacity = 0.55 * clamp((-g.position.z - 10) / 45) * clamp(t / 3) * (0.85 + Math.sin(t * 7) * 0.15)
      if (!heard && g.position.z > -110) {
        heard = true
        ctx.sound('eerie')
      }
      return g.position.z < -9
    })
  }, { ok: dark }),
  P('prospector', 'Old prospector with a donkey', ['desert'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const dk = beast('#9a8a7a', 0.4, 0.5, 1.2, 0.6, { head: [0.26, 0.3, 0.5], neck: 0.3, legW: 0.11 })
    for (const s of [-1, 1]) dk.head.add(part(GEO.box, '#9a8a7a', [s * 0.1, 0.34, -0.05], [0.08, 0.4, 0.06])), dk.group.add(part(GEO.box, '#b98a7a', [s * 0.32, 1, 0.1], [0.3, 0.44, 0.6]))
    dk.group.add(part(GEO.cyl8, '#6b6484', [0, 1.45, 0.3], [0.5, 0.08, 0.5], [0.4, 0, 0]), part(GEO.box, '#f0627e', [0, 1.3, 0], [0.5, 0.14, 0.9]))
    dk.group.position.z = 1.9
    const p = person()
    p.group.add(part(GEO.cyl8, '#b98a7a', [0, 1.9, 0], [0.8, 0.05, 0.8]), part(GEO.box, '#fdf4e6', [0, 1.5, -0.16], [0.26, 0.3, 0.1]), part(GEO.box, '#8a5a4a', [0.3, 1.7, 0.2], [0.05, 0.05, 1.3], [0.4, 0, 0]), part(GEO.box, '#6b6484', [0.3, 2, 0.75], [0.5, 0.06, 0.06]))
    armsDown(p)
    g.add(p.group, dk.group, part(GEO.box, '#4a4468', [0.05, 1.05, 1], [0.02, 0.02, 1.5], [-0.15, 0, 0]))
    g.position.set(off(1, 2), 0, -170)
    ctx.sound('clang', 0.2)
    return mover('prospector', g, -1.2, (_dt, t) => {
      trot(dk, t * 5, 0.4)
      p.group.position.y = Math.abs(Math.sin(t * 5)) * 0.05
      dk.head.rotation.x = Math.sin(t * 2.5) * 0.1
    })
  }),
  P('landyacht', 'Land yacht on the flats', ['desert'], 2, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.box, '#fdf4e6', [0, 0.5, 0], [0.7, 0.4, 3.6]), part(GEO.box, '#3b3560', [0, 0.45, 1.2], [3.4, 0.1, 0.14]), part(GEO.box, '#3b3560', [0, 4, -0.4], [0.1, 7, 0.1]), part(GEO.ico1, '#f0627e', [0, 0.95, 0.7], [0.3, 0.3, 0.3]))
    g.add(wheel(0, 0.3, -1.7, 0.6, 0.12), wheel(-1.7, 0.3, 1.2, 0.6, 0.12), wheel(1.7, 0.3, 1.2, 0.6, 0.12))
    const sail = new THREE.Group()
    sail.position.set(0, 0.9, -0.4)
    sail.add(part(GEO.prism, '#fdf4e6', [0, 3.2, 1.3], [3, 0.05, 6.4], [0, Math.PI, HALF]), part(GEO.box, '#f0627e', [0, 2.4, 1.2], [0.07, 0.8, 2]))
    g.add(sail)
    const dust = Array.from({ length: 6 }, () => {
      const m = puff('#e2c9a0', 0, 0, 0, 1)
      g.add(m)
      return m
    })
    g.scale.setScalar(1.3)
    g.position.set(off(side, 24), 0, 50)
    return mover('landyacht', g, -(ctx.speed + 8), (_dt, t) => {
      g.rotation.z = side * (0.12 + Math.sin(t * 1.1) * 0.05)
      sail.rotation.y = side * 0.5 + Math.sin(t * 2) * 0.05
      dust.forEach((m, i) => {
        const f = (t * 1.2 + i / 6) % 1
        m.position.set(Math.sin(i * 3) * 1.5, 0.3 + f * 1.2, 2 + f * 9)
        m.scale.setScalar(0.6 + f * 2.4)
      })
    })
  }, { ok: day }),
  P('alphorn', 'Alphorn player on a ledge', ['ridge'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.dodeca, '#8f8aa8', [0, 1.6, 0], [5, 3.6, 4.6]), part(GEO.dodeca, '#a8a3c0', [side * 1.5, 0.8, 2], [3, 2, 3]))
    const p = person()
    p.group.position.set(0, 3.3, 0)
    p.group.rotation.y = toRoad(side)
    p.group.add(part(GEO.cone, '#3f7a6a', [0, 2.02, 0], [0.4, 0.3, 0.4]))
    p.arms[0].rotation.set(-1.3, 0, 2.6)
    p.arms[1].rotation.set(-1.3, 0, -2.6)
    const horn = new THREE.Group()
    horn.position.set(0, 1.55, -0.2)
    horn.add(part(GEO.taper, '#d9a878', [0, -0.75, -1.85], [0.2, 4, 0.2], [1.2, 0, 0]), part(GEO.taper, '#d9a878', [0, -1.42, -3.75], [0.6, 0.7, 0.6], [1.9, 0, 0]))
    p.group.add(horn)
    g.add(p.group)
    g.position.set(off(side, 7), 0, ctx.z)
    const blow = pulse(5.5)
    return scenery('alphorn', g, (dt, t) => {
      horn.rotation.x = Math.sin(t * 0.8) * 0.03
      blow(dt, () => ctx.sound('alphorn', near(g, 140)))
    })
  }),
  P('stbernard', 'St Bernard trotting alongside', ['ridge', 'snow'], 2.5, (ctx) => {
    const d = beast('#fdf4e6', 0.5, 0.5, 1.1, 0.45, { head: [0.4, 0.38, 0.44], legW: 0.14, headC: '#b9715a' })
    d.group.add(part(GEO.box, '#b9715a', [0, 0.82, 0.15], [0.52, 0.34, 0.7]), part(GEO.cyl8, '#8a5a4a', [0, 0.52, -0.62], [0.2, 0.26, 0.2], [0, 0, HALF]), part(GEO.box, '#d9455f', [0, 0.72, -0.56], [0.36, 0.06, 0.14]))
    d.head.add(part(GEO.box, '#fdf4e6', [0, -0.08, -0.46], [0.26, 0.2, 0.14]), part(GEO.box, '#f08aa0', [0, -0.22, -0.44], [0.1, 0.16, 0.03]))
    for (const s of [-1, 1]) d.head.add(part(GEO.box, '#8a5a4a', [s * 0.22, -0.02, -0.16], [0.06, 0.26, 0.18]))
    const tail = part(GEO.box, '#fdf4e6', [0, 0.95, 0.65], [0.1, 0.1, 0.5], [0.7, 0, 0])
    d.group.add(tail)
    const g = d.group
    g.scale.setScalar(1.25)
    g.position.set(off(1, 1.4), 0, 14)
    ctx.sound('woof')
    let t = 0
    let barked = false
    return {
      kind: 'stbernard',
      group: g,
      update: (dt, _scroll, rider) => {
        t += dt
        // Catches up from behind, keeps pace for a while, then runs out of puff.
        const want = t < 28 ? -5.5 + Math.sin(t * 0.5) * 1.2 : 14 + (t - 28) * 6
        g.position.z += (want - g.position.z) * Math.min(1, dt * (t < 28 ? 0.9 : 0.25))
        trot(d, t * Math.max(6, rider * 1.6), 0.6)
        g.position.y = Math.abs(Math.sin(t * Math.max(6, rider * 1.6))) * 0.05
        tail.rotation.y = Math.sin(t * 11) * 0.6
        d.head.rotation.y = -0.5 + Math.sin(t * 0.7) * 0.2
        if (!barked && t > 9) {
          barked = true
          ctx.sound('woof')
        }
        return t < 40 && g.position.z < 40
      },
    }
  }),
  P('skijump', 'Ski jumper over the road', ['snow'], 2, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.box, '#dff0ff', [side * 26, 14, 0], [30, 0.8, 3.4], [0, 0, side * 0.52]), part(GEO.box, '#dff0ff', [side * 10, 6.4, 0], [6, 0.8, 3.4], [0, 0, -side * 0.12]))
    for (const [x, h] of [[38, 21], [28, 15], [18, 9.5], [9, 6]]) g.add(part(GEO.box, '#6b6484', [side * x, h / 2, 0], [0.6, h, 0.6]))
    g.add(part(GEO.box, '#d9455f', [side * 40, 24, 0], [5, 4, 4]), part(GEO.cone4, '#3b3560', [side * 40, 27, 0], [8, 2, 6.6], [0, Math.PI / 4, 0]))
    const j = new THREE.Group()
    const body = person()
    armsDown(body)
    body.group.rotation.x = 0.9
    j.add(body.group)
    for (const s of [-1, 1]) j.add(part(GEO.box, '#ffd97a', [s * 0.2, 0.02, -0.7], [0.12, 0.03, 2.6], [0, s * 0.22, 0]))
    j.rotation.y = side * HALF
    g.add(j)
    const fans = Array.from({ length: 4 }, (_, i) => {
      const p = person()
      p.group.position.set(-side * (20 + i * 1.2), 0, 4 + (i % 2))
      p.group.rotation.y = -toRoad(side)
      g.add(p.group)
      return p
    })
    g.position.set(ROAD_X, 0, -Math.max(60, ctx.speed * 9))
    let go = -1
    let landed = false
    return scenery('skijump', g, (dt, t) => {
      if (go < 0 && g.position.z > -70) {
        go = 0
        ctx.sound('whoosh', 0.8)
      }
      if (go >= 0) go += dt
      const k = Math.max(0, go)
      if (k < 1.2) {
        const u = k / 1.2
        j.position.set(side * (38 - u * 30), 22 - u * 15.4, 0)
        j.rotation.z = side * 0.5 * (1 - u)
      } else {
        const u = clamp((k - 1.2) / 3.2)
        j.position.set(side * (8 - u * 36), 6.6 + Math.sin(u * Math.PI * 0.5) * 3 - u * u * 9.6 + (u >= 1 ? 0 : 0), 0)
        j.rotation.z = 0
        body.group.rotation.x = u >= 1 ? 0 : 0.9
        if (u >= 1) {
          body.arms[0].rotation.z = 0.3
          body.arms[1].rotation.z = -0.3
          if (!landed) ctx.sound('cheers', near(g, 80))
          landed = true
        }
      }
      fans.forEach((p, i) => {
        p.arms[0].rotation.z = landed ? 0.3 + Math.sin(t * 10 + i) * 0.3 : 2.9
        p.arms[1].rotation.z = landed ? -0.3 - Math.sin(t * 10 + i) * 0.3 : -2.9
        p.group.position.y = landed ? Math.abs(Math.sin(t * 7 + i)) * 0.25 : 0
      })
    })
  }),
  P('snowcastle', 'Snow castle with lanterns', ['snow'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const ICE = '#dff0ff'
    for (const [x, z, w, d] of [[0, -6, 12, 1.2], [0, 6, 12, 1.2], [6, 0, 1.2, 12]] as const) g.add(part(GEO.box, ICE, [x, 2, z], [w, 4, d]))
    for (const z of [-4, 4]) g.add(part(GEO.box, ICE, [-6, 2, z], [1.2, 4, 4]))
    g.add(part(GEO.box, ICE, [-6, 3.5, 0], [1.2, 1, 4]), part(GEO.box, '#c9e2ff', [3, 3, 0], [4.4, 6, 4.4]), part(GEO.cone4, '#ffffff', [3, 7.6, 0], [6.4, 3.2, 6.4], [0, Math.PI / 4, 0]))
    for (const x of [-6, 6]) for (const z of [-6, 6]) {
      g.add(part(GEO.cyl8, '#c9e2ff', [x, 3, z], [2.6, 6, 2.6]), part(GEO.cone, '#ffffff', [x, 7.2, z], [3.4, 2.6, 3.4]))
      for (let i = 0; i < 5; i++) g.add(part(GEO.box, ICE, [x + Math.cos(i * 1.26) * 1.2, 6.2, z + Math.sin(i * 1.26) * 1.2], [0.5, 0.5, 0.5]))
    }
    const lamps = Array.from({ length: 8 }, (_, i) => {
      const m = lit(GEO.box, '#ffd97a', -6.8 - (i > 3 ? 2.5 : 0), 0.5 + (i % 4 > 1 ? 2.4 : 0), (i % 2 ? 1 : -1) * (i % 4 > 1 ? 2.3 : 2.6), 0.4)
      g.add(m)
      return m
    })
    const flag = part(GEO.box, '#f0627e', [3.6, 10.2, 0], [1.2, 0.7, 0.04])
    g.add(part(GEO.box, '#6b6484', [3, 9.8, 0], [0.08, 2, 0.08]), flag)
    g.scale.x = -side
    g.position.set(off(side, 16), 0, ctx.z)
    return scenery('snowcastle', g, (_dt, t) => {
      lamps.forEach((m, i) => m.scale.setScalar(0.4 + Math.sin(t * 6 + i * 2) * 0.05))
      flag.rotation.y = Math.sin(t * 5) * 0.4
    })
  }),
  P('vending', 'Vending machine that still works', ['wasteland'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.box, '#d9455f', [0, 1.05, 0], [1.2, 2.1, 0.9]), part(GEO.box, '#2b2838', [-side * 0.61, 0.4, 0], [0.04, 0.3, 0.6]))
    const panel = lit(GEO.box, '#bff6ff', -side * 0.61, 1.35, 0, [0.04, 1.2, 0.74])
    g.add(panel)
    for (let i = 0; i < 9; i++) g.add(lit(GEO.cyl8, ['#ff6b6b', '#7dff8a', '#ffe66b'][i % 3], -side * 0.64, 0.95 + Math.floor(i / 3) * 0.38, -0.24 + (i % 3) * 0.24, [0.12, 0.26, 0.12]))
    for (let i = 0; i < 7; i++) g.add(part(GEO.dodeca, '#6b6484', [rnd(-3, 3), 0.3, rnd(-3, 3)], [rnd(0.6, 1.6), rnd(0.4, 1), rnd(0.6, 1.6)], [rnd(0, 3), rnd(0, 3), 0]))
    const can = lit(GEO.cyl8, '#7dff8a', -side * 0.7, 0.36, 0, [0.14, 0.3, 0.14])
    can.rotation.x = HALF
    can.visible = false
    g.add(can)
    g.position.set(off(side, 2.4), 0, ctx.z)
    let drop = -1
    const buzz = pulse(4)
    return scenery('vending', g, (dt, t) => {
      panel.visible = Math.sin(t * 31) > -0.85 || Math.sin(t * 2.3) > 0
      buzz(dt, () => ctx.sound('hum', near(g, 30) * 0.3))
      if (drop < 0 && g.position.z > -20) {
        drop = 0
        ctx.sound('clang', 0.8)
      }
      if (drop < 0) return
      drop += dt
      can.visible = true
      can.position.set(-side * (0.7 + Math.min(1.6, drop * 1.6)), Math.max(0.08, 0.36 - drop), 0)
      can.rotation.z += dt * 6 * (drop < 1 ? 1 : 0)
    })
  }),
  P('sunflower', 'Giant sunflower that follows you', ['wasteland'], 1.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const flowers = [[0, 0, 1], [3.5, 3, 0.5], [-2.5, -4, 0.4]].map(([x, z, s]) => {
      const f = new THREE.Group()
      f.add(part(GEO.cyl, '#5fa84a', [0, 5, 0], [0.5, 10, 0.5]), part(GEO.box, '#6fbf5a', [1.2, 4, 0], [2.4, 0.1, 1.2], [0, 0, 0.4]), part(GEO.box, '#6fbf5a', [-1.2, 6, 0], [2.4, 0.1, 1.2], [0, 0, -0.4]))
      const head = new THREE.Group()
      head.position.y = 10
      head.add(part(GEO.cyl8, '#5a3a2a', [0, 0, 0.3], [3, 0.5, 3], [HALF, 0, 0]), lit(GEO.cyl8, '#8a5a2a', 0, 0, 0.56, [2.2, 2.2, 0.02]))
      for (let i = 0; i < 14; i++) head.add(part(GEO.cone4, '#ffd62a', [Math.cos((i * TAU) / 14) * 2, Math.sin((i * TAU) / 14) * 2, 0.3], [0.8, 1.7, 0.2], [0, 0, (i * TAU) / 14 - HALF]))
      for (const k of [-1, 1]) head.add(lit(GEO.ico, '#16122a', k * 0.5, 0.3, 0.6, 0.26))
      f.add(head)
      f.position.set(x, 0, z)
      f.scale.setScalar(s)
      g.add(f)
      return head
    })
    g.position.set(off(side, 7), 0, ctx.z)
    const target = new THREE.Vector3()
    return scenery('sunflower', g, (_dt, t) => {
      flowers.forEach((h, i) => {
        h.lookAt(target.set(0, 1.4, 0))
        h.rotateZ(Math.sin(t * 0.8 + i) * 0.08)
      })
    })
  }),
  P('golf', 'Astronaut playing golf', ['moon'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.box, '#fdf4e6', [0, 1.05, 0], [0.6, 0.8, 0.44]), part(GEO.ico1, '#fdf4e6', [0, 1.75, 0], [0.56, 0.56, 0.56]), lit(GEO.box, '#ffc94a', 0, 1.76, -0.22, [0.36, 0.26, 0.14]), part(GEO.box, '#dcd9ee', [0, 1.15, 0.32], [0.5, 0.7, 0.24]))
    for (const s of [-1, 1]) g.add(part(GEO.box, '#fdf4e6', [s * 0.16, 0.34, 0], [0.22, 0.68, 0.24]))
    const club = new THREE.Group()
    club.position.set(0, 1.35, -0.2)
    club.add(part(GEO.box, '#fdf4e6', [0, -0.3, -0.1], [0.16, 0.6, 0.16]), part(GEO.box, '#dcd9ee', [0, -0.95, -0.1], [0.04, 1.1, 0.04]), part(GEO.box, '#6b6484', [0.1, -1.48, -0.1], [0.24, 0.08, 0.1]))
    const ball = lit(GEO.ico1, '#ffffff', 0.25, 0.08, -0.3, 0.14)
    g.add(club, ball, part(GEO.box, '#dcd9ee', [9, 1.2, -2], [0.05, 2.4, 0.05]), part(GEO.box, '#f0627e', [9.3, 2.2, -2], [0.6, 0.4, 0.03]))
    g.scale.x = -side
    g.rotation.y = side * 0.3
    g.position.set(off(side, 3), 0, ctx.z)
    let hit = -1
    return scenery('golf', g, (dt, t) => {
      if (hit < 0) club.rotation.z = Math.sin(t * 1.5) * 0.12
      if (hit < 0 && g.position.z > -45) hit = 0
      if (hit < 0) return
      hit += dt
      // A long backswing, the swing, and then the ball just keeps going.
      club.rotation.z = hit < 0.9 ? -hit * 1.8 : Math.min(2.4, -1.6 + (hit - 0.9) * 14)
      if (hit > 1.02) ball.position.set(0.25 + (hit - 1.02) * 16, 0.08 + (hit - 1.02) * 9, -0.3 - (hit - 1.02) * 5)
    })
  }),
  P('baggage', 'Baggage carts losing suitcases', ['airport'], 3, (ctx) => {
    const g = new THREE.Group()
    g.add(part(GEO.box, '#ffc94a', [0, 0.8, 0], [1.5, 0.9, 2.4]), part(GEO.box, '#3b3560', [0, 1.5, 0.5], [1.4, 0.5, 1]), part(GEO.ico1, '#ffd2b8', [0, 1.95, 0.4], [0.3, 0.32, 0.3]))
    for (const s of [-1, 1]) for (const z of [-0.8, 0.8]) g.add(wheel(s * 0.75, 0.3, z, 0.6, 0.2))
    const colours = ['#f0627e', '#7fd6c2', '#8f9fe0', '#ffd97a', '#b98a7a', '#3b3560']
    for (let c = 0; c < 4; c++) {
      const z = 3.4 + c * 3.2
      g.add(part(GEO.box, '#6b6484', [0, 0.5, z], [1.6, 0.14, 2.7]), part(GEO.box, '#6b6484', [0, 0.5, z - 1.5], [0.08, 0.08, 0.5]))
      for (const s of [-1, 1]) for (const k of [-0.9, 0.9]) g.add(wheel(s * 0.8, 0.22, z + k, 0.44, 0.14))
      for (let i = 0; i < 6; i++) g.add(part(GEO.box, pick(colours), [-0.4 + (i % 2) * 0.8, 0.85 + Math.floor(i / 2) * 0.5, z - 0.7 + (i % 3) * 0.7], [0.7, 0.46, 0.6], [0, rnd(-0.2, 0.2), 0]))
    }
    const cases = Array.from({ length: 5 }, (_, i) => {
      const c = new THREE.Group()
      c.add(part(GEO.box, pick(colours), [0, 0, 0], [0.75, 0.5, 0.55]), part(GEO.box, '#2b2838', [0, 0.3, 0], [0.3, 0.08, 0.06]))
      return dropped('baggage', c, () => (g.position.z > -150 + i * 26 ? new THREE.Vector3(g.position.x - 0.9, 2, g.position.z + 6 + (i % 4) * 3.2) : null), -(1.2 + i * 0.3), () => ctx.sound('thud', near(c, 60) * 0.5))
    })
    return [drive('baggage', g, 24, true), ...cases]
  }),
  P('shuttle', 'Space shuttle piggybacking on a jumbo', ['airport'], 0.5, (ctx) => {
    const g = new THREE.Group()
    const W = '#fdf4e6'
    g.add(part(GEO.cyl8, W, [0, 0, 0], [6.4, 60, 6.4], [HALF, 0, 0]), part(GEO.ico1, W, [0, 0, -30], [6.4, 6.4, 12]), part(GEO.cone, W, [0, 0.6, 33], [6, 9, 6], [HALF, 0, 0]), part(GEO.ico1, W, [0, 2.2, -22], [5.6, 4, 18]))
    g.add(part(GEO.box, '#8f9fe0', [0, -0.2, 0], [6.5, 0.6, 58]), part(GEO.box, W, [0, 5, 31], [0.6, 11, 8], [-0.5, 0, 0]), part(GEO.box, W, [0, 1, 32], [22, 0.5, 5]))
    for (const s of [-1, 1]) {
      g.add(part(GEO.box, W, [s * 17, -1.4, 3], [30, 0.7, 9], [0, -s * 0.45, s * 0.06]), part(GEO.box, W, [s * 11, 4.6, 32], [0.5, 6, 5]))
      for (const k of [10, 21]) g.add(part(GEO.cyl8, '#6b6484', [s * k, -3.4, -1 + k * 0.45], [2.6, 5, 2.6], [HALF, 0, 0]))
    }
    const sh = new THREE.Group()
    sh.add(part(GEO.cyl8, W, [0, 0, 0], [5, 26, 5], [HALF, 0, 0]), part(GEO.ico1, '#2b2838', [0, -0.2, -13], [5, 4.6, 8]), part(GEO.box, '#2b2838', [0, -2.2, 0], [4.8, 0.6, 26]), part(GEO.box, W, [0, 5, 11], [0.6, 8, 6], [-0.5, 0, 0]))
    sh.add(part(GEO.prism, W, [0, -1.6, 5], [20, 0.6, 20], [0, Math.PI, 0]), part(GEO.cone, '#6b6484', [0, 0.6, 14], [3, 3, 3], [-HALF, 0, 0]))
    sh.position.set(0, 7.4, -3)
    g.add(sh)
    for (const z of [-14, 8]) g.add(part(GEO.box, '#6b6484', [0, 4, z - 3], [0.5, 2.4, 0.5]))
    g.position.set(ctx.side * 40, 5, 45)
    ctx.sound('jetpass')
    let v = 30
    return mover('shuttle', g, -ctx.speed, (dt, t) => {
      v += dt * 9
      g.position.z -= v * dt
      const up = Math.max(0, t - 5)
      g.position.y = 5 + up * up * 1.1
      g.rotation.x = Math.min(0.2, up * 0.05)
      ctx.shake(near(g, 120) * 0.8)
    }, true)
  }),
]

/** Charred foliage, for a tree that has just been struck. */
const flatDark = part(GEO.box, '#2b2838', [0, 0, 0], [1, 1, 1]).material

export const ALL_PERKS: Perk[] = [...PERKS, ...MORE_PERKS, ...THIRD_PERKS]
