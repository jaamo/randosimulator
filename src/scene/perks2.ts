import * as THREE from 'three'
import { GEO, part } from './lowpoly'
import { crossing, drive, either, glow, near, off, panOf, pick, puff, rnd, scenery, wheel, type Perk, type PerkContext } from './perks'
import { ROAD_HALF, ROAD_X, type Biome } from './road'
import { bird, leg, PASS_X, person, speechBubble, tourBike, trot, tube, type Actor, type Legged } from './wildlife'

/** The second and third batches of rare sights. Same rules as perks.ts. */

export const COUNTRY: Biome[] = ['forest', 'lake', 'field', 'meadow']
export const EARTH: Biome[] = ['forest', 'lake', 'field', 'meadow', 'desert', 'suburb', 'city', 'ridge', 'bridge', 'snow', 'industrial', 'airport', 'swamp', 'wasteland']
export const ROADS: Biome[] = ['forest', 'lake', 'field', 'meadow', 'desert', 'suburb', 'city', 'snow', 'industrial', 'swamp']
export const TAU = Math.PI * 2

/** Something in the sky that stays put while the road moves, for `life` seconds. */
export function sky(kind: string, g: THREE.Group, life: number, tick: (dt: number, t: number) => void): Actor {
  let t = 0
  return {
    kind,
    group: g,
    update: (dt) => {
      t += dt
      tick(dt, t)
      return t < life
    },
  }
}

/** Something that travels along the road or beside it under its own power. `v` > 0 is towards the rider. */
export function mover(kind: string, g: THREE.Group, v: number, tick?: (dt: number, t: number) => void | boolean, loud = false): Actor {
  let t = 0
  return {
    kind,
    group: g,
    loud,
    update: (dt, scroll) => {
      t += dt
      g.position.z += scroll + v * dt
      if (tick?.(dt, t) === false) return false
      return g.position.z < 60 && g.position.z > -520 && t < 300
    },
  }
}

export const shine = (color: string) => new THREE.MeshBasicMaterial({ color, fog: false })
export const lit = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, s: number | [number, number, number]) => {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }))
  m.position.set(x, y, z)
  if (typeof s === 'number') m.scale.setScalar(s)
  else m.scale.set(...s)
  return m
}

export function armsDown(p: { arms: THREE.Group[] }) {
  p.arms[0].rotation.z = 2.9
  p.arms[1].rotation.z = -2.9
}

/** A simple four-legged animal, facing -z. */
export function beast(c: string, w: number, h: number, l: number, legH: number, o: { head?: [number, number, number]; neck?: number; legW?: number; headC?: string } = {}): Legged {
  const group = new THREE.Group()
  group.add(part(GEO.box, c, [0, legH + h / 2, 0], [w, h, l]))
  const nk = o.neck ?? 0
  if (nk) group.add(part(GEO.box, c, [0, legH + h * 0.7 + nk / 2, -l / 2 + 0.02], [w * 0.5, nk + h * 0.5, w * 0.55], [0.3, 0, 0]))
  const head = new THREE.Group()
  head.position.set(0, legH + h * 0.8 + nk, -l / 2 - nk * 0.3)
  const [hw, hh, hl] = o.head ?? [w * 0.7, h * 0.7, l * 0.35]
  head.add(part(GEO.box, o.headC ?? c, [0, 0, -hl / 2], [hw, hh, hl]))
  const lw = o.legW ?? w * 0.25
  const legs = [-1, 1].flatMap((s) => [leg(c, s * (w / 2 - lw / 2), legH, -l / 2 + lw, lw, legH), leg(c, s * (w / 2 - lw / 2), legH, l / 2 - lw, lw, legH)])
  group.add(head, ...legs)
  return { group, legs, head }
}

export function sign(text: string, x: number, y: number, z: number, scale = 1) {
  const b = speechBubble(text)
  b.sprite.position.set(x, y, z)
  b.sprite.scale.multiplyScalar(scale)
  return b
}

/** Thigh and shin length of a rider's leg, metres. */
const LEG = 0.43

/** A rider on a bike, facing -z. Call `pedal(t)` on it every frame to turn the cranks; the hands stay on the bar. */
export function cyclist(color: string): THREE.Group & { pedal: (t: number) => void } {
  const g = new THREE.Group() as THREE.Group & { pedal: (t: number) => void }
  const bike = tourBike(pick(['#f0627e', '#3b3560', '#fdf4e6', '#7fd6c2']), false)
  bike.rotation.z = 0
  bike.getObjectByName('kickstand')!.visible = false
  g.add(bike)
  const skin = pick(['#ffd2b8', '#f2c0a0', '#c98a6a', '#8a5a4a'])
  const SHORTS = '#3b3560'
  // Where the body meets the bike, matching tourBike: saddle, bottom bracket, bar.
  const HIP: [number, number, number] = [0, 0.97, 0.2]
  const SHOULDER: [number, number, number] = [0, 1.33, -0.22]
  const BB = [0.3, 0.06]
  // The back: shoulder-wide, but flat from chest to spine.
  const torso = tube(color, HIP, SHOULDER, 0.36)
  torso.scale.y = 0.22
  g.add(
    torso,
    part(GEO.box, SHORTS, [0, 0.98, 0.18], [0.3, 0.16, 0.26]),
    part(GEO.box, skin, [0, 1.44, -0.32], [0.1, 0.12, 0.1]),
    part(GEO.ico1, skin, [0, 1.54, -0.42], [0.26, 0.28, 0.28]),
    part(GEO.ico1, pick(['#fdf4e6', '#ffd97a', '#f0627e', '#8f9fe0']), [0, 1.62, -0.4], [0.3, 0.2, 0.34]),
  )
  for (const s of [-1, 1]) {
    // Arms straight from the shoulder to the bar, gloves on the grips.
    g.add(tube(color, [s * 0.17, 1.33, -0.22], [s * 0.19, 1.1, -0.36], 0.1), tube(skin, [s * 0.19, 1.1, -0.36], [s * 0.2, 0.88, -0.47], 0.08))
    g.add(part(GEO.box, SHORTS, [s * 0.2, 0.87, -0.47], [0.08, 0.08, 0.08]))
  }
  // Legs: thigh and shin hinged at hip and knee, each foot on a pedal going round.
  const legs = [-1, 1].map((s) => {
    const thigh = new THREE.Group()
    thigh.position.set(s * 0.1, HIP[1], HIP[2])
    thigh.add(part(GEO.box, SHORTS, [0, -0.12, 0], [0.13, 0.24, 0.14]), part(GEO.box, skin, [0, -0.33, 0], [0.11, 0.2, 0.12]))
    const shin = new THREE.Group()
    shin.position.y = -LEG
    shin.add(part(GEO.box, skin, [0, -0.2, 0], [0.09, 0.4, 0.1]), part(GEO.box, '#fdf4e6', [0, -0.42, -0.05], [0.1, 0.07, 0.22]))
    thigh.add(shin)
    g.add(thigh)
    return { thigh, shin, phase: s > 0 ? 0 : Math.PI }
  })
  g.pedal = (t: number) => {
    for (const l of legs) {
      const a = t + l.phase
      const dy = BB[0] + Math.sin(a) * 0.16 + 0.05 - HIP[1]
      const dz = BB[1] + Math.cos(a) * 0.16 - HIP[2]
      const d = Math.min(LEG * 2 - 0.01, Math.hypot(dy, dz))
      const bend = Math.acos(d / (LEG * 2))
      l.thigh.rotation.x = Math.atan2(-dz, -dy) + bend
      l.shin.rotation.x = -2 * bend
    }
  }
  g.pedal(Math.random() * 6)
  return g
}

export function boxCar(color: string, len = 4.2): THREE.Group {
  const g = new THREE.Group()
  g.add(part(GEO.box, color, [0, 0.62, 0], [1.8, 0.62, len]))
  g.add(part(GEO.box, '#dfe8ff', [0, 1.18, 0.15], [1.6, 0.52, len * 0.5]))
  g.add(part(GEO.box, color, [0, 1.46, 0.15], [1.64, 0.08, len * 0.48]))
  for (const s of [-1, 1]) for (const z of [-len * 0.3, len * 0.3]) g.add(wheel(s * 0.86, 0.34, z, 0.68, 0.24))
  return g
}

/** Calls `fn` about every `every` seconds. */
export function pulse(every: number) {
  let left = 0
  return (dt: number, fn: () => void) => {
    left -= dt
    if (left <= 0) {
      left = every
      fn()
    }
  }
}

export const P = (id: string, label: string, biomes: Biome[] | null, weight: number, make: (ctx: PerkContext) => Actor | Actor[], extra: Partial<Perk> = {}): Perk => ({ id, label, biomes, weight, make, ...extra })
export const dark = (env: { night: number }) => env.night > 0.55

export function balloon(): THREE.Group {
  const g = new THREE.Group()
  const a = pick(['#f0627e', '#ffd97a', '#7fd6c2', '#8f9fe0', '#f5a487'])
  const b = pick(['#fdf4e6', '#ffd97a', '#f08aa0'])
  g.add(part(GEO.ico1, a, [0, 9, 0], [11, 12.5, 11]))
  g.add(part(GEO.cyl8, b, [0, 9, 0], [11.2, 2.4, 11.2]))
  g.add(part(GEO.cone, a, [0, 2.8, 0], [6, 4, 6], [Math.PI, 0, 0]))
  g.add(part(GEO.box, '#b98a7a', [0, -0.6, 0], [1.6, 1.3, 1.6]))
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(part(GEO.box, '#4a4468', [x * 0.75, 0.8, z * 0.75], [0.04, 2.2, 0.04]))
  return g
}

export function canopy(color: string): THREE.Group {
  const g = new THREE.Group()
  g.add(part(GEO.box, color, [0, 3.2, 0], [5, 0.3, 1.8]))
  for (const s of [-1, 1]) {
    g.add(part(GEO.box, color, [s * 2.8, 3.0, 0], [1, 0.3, 1.7], [0, 0, -s * 0.5]))
    g.add(part(GEO.box, '#4a4468', [s * 1.3, 1.7, 0], [0.03, 3.2, 0.03], [0, 0, s * 0.42]))
  }
  g.add(part(GEO.box, pick(['#3b3560', '#f0627e']), [0, 0, 0], [0.4, 1.2, 0.5]))
  g.add(part(GEO.ico, '#ffd2b8', [0, 0.8, 0], [0.3, 0.3, 0.3]))
  return g
}

export const MORE_PERKS: Perk[] = [
  // --- sky ---
  P('balloons', 'Hot air balloons', ['field', 'meadow', 'lake', 'desert', 'ridge'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const list = Array.from({ length: 2 + Math.floor(Math.random() * 4) }, (_, i) => {
      const b = balloon()
      b.position.set(rnd(-150, 150), rnd(28, 80), -i * 60 + rnd(-20, 20))
      b.scale.setScalar(rnd(0.9, 1.4))
      g.add(b)
      return { b, y: b.position.y, ph: rnd(0, 6) }
    })
    g.position.set(ROAD_X, 0, ctx.z - 80)
    return mover('balloons', g, -ctx.speed * 0.6, (dt, t) => {
      for (const o of list) {
        o.b.position.y = o.y + Math.sin(t * 0.3 + o.ph) * 3
        o.b.position.x += dt * 1.2
      }
    })
  }),
  P('aurora', 'Northern lights', ['snow', 'ridge', 'forest', 'lake'], 2.5, () => {
    const g = new THREE.Group()
    const bands = Array.from({ length: 26 }, (_, i) => {
      const m = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ color: i % 3 ? '#6dffb0' : '#b78cff', transparent: true, opacity: 0, fog: false, depthWrite: false }))
      g.add(m)
      return m
    })
    return sky('aurora', g, 80, (_dt, t) => {
      const fade = Math.min(1, t / 6, (80 - t) / 6)
      bands.forEach((m, i) => {
        const u = i / bands.length
        const wave = Math.sin(u * 9 + t * 0.35) * 40
        m.position.set(-420 + u * 840, 105 + wave * 0.3 + Math.sin(i * 2.1) * 8, -480 + wave)
        m.scale.set(36, 60 + Math.sin(t * 0.8 + i) * 22, 2)
        ;(m.material as THREE.MeshBasicMaterial).opacity = fade * (0.22 + 0.14 * Math.sin(t * 1.1 + i * 0.7))
      })
    })
  }, { ok: dark }),
  P('meteors', 'Shooting stars', null, 2, (ctx) => {
    const g = new THREE.Group()
    const stars = Array.from({ length: 5 }, () => {
      const m = new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ color: '#fffbe0', fog: false, transparent: true }))
      m.visible = false
      g.add(m)
      return { m, t0: rnd(0, 20), x: 0, y: 0, d: 1 }
    })
    // Now and then one of them makes it all the way down, somewhere out in the desert.
    const strike = ctx.biome === 'desert' || ctx.biome === 'wasteland' ? rnd(8, 16) : 1e9
    const side = either()
    const flash = lit(GEO.ico1, '#fff3c0', side * 190, 4, -330, 1)
    flash.visible = false
    g.add(flash)
    let hit = false
    return sky('meteors', g, 28, (_dt, t) => {
      for (const s of stars) {
        const f = (t - s.t0) / 0.9
        if (f < 0 || f > 1) {
          if (f > 1) {
            s.t0 = t + rnd(1, 7)
            s.x = rnd(-300, 300)
            s.y = rnd(95, 170)
            s.d = either()
          }
          s.m.visible = false
          continue
        }
        s.m.visible = true
        s.m.position.set(s.x + s.d * f * 120, s.y - f * 60, -420)
        s.m.rotation.z = s.d * -0.46
        s.m.scale.set(26, 0.9, 0.9)
        ;(s.m.material as THREE.MeshBasicMaterial).opacity = Math.sin(f * Math.PI)
      }
      const f = t - strike
      if (f > 0 && f < 1.2) {
        const big = stars[0].m
        big.visible = true
        big.position.set(side * (190 + (1.2 - f) * 150), 4 + (1.2 - f) * 230, -330)
        big.rotation.z = side * -0.99
        big.scale.set(60, 3, 3)
      }
      if (f >= 1.2 && f < 3) {
        if (!hit) ctx.sound('boom')
        hit = true
        flash.visible = true
        flash.scale.setScalar((f - 1.2) * 90)
        ;(flash.material as THREE.MeshBasicMaterial).transparent = true
        ;(flash.material as THREE.MeshBasicMaterial).opacity = 1 - (f - 1.2) / 1.8
        if (f > 2.2) ctx.shake(0.5)
      } else flash.visible = false
    })
  }, { ok: dark }),
  P('paragliders', 'Paragliders', ['ridge', 'lake', 'meadow'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const list = Array.from({ length: 3 }, (_, i) => {
      const c = canopy(pick(['#f0627e', '#ffd97a', '#7fd6c2', '#8f9fe0']))
      g.add(c)
      return { c, r: 18 + i * 9, h: 22 + i * 9, ph: i * 2.1 }
    })
    g.position.set(off(either(), 35), 0, ctx.z)
    return scenery('paragliders', g, (_dt, t) => {
      for (const o of list) {
        const a = t * 0.35 + o.ph
        o.c.position.set(Math.cos(a) * o.r, o.h + Math.sin(t * 0.2 + o.ph) * 4, Math.sin(a) * o.r)
        o.c.rotation.set(0, -a, -0.25)
      }
    })
  }),
  P('skydivers', 'Skydivers landing', ['field', 'meadow', 'airport', 'desert'], 2, (ctx) => {
    const g = new THREE.Group()
    const side = ctx.biome === 'airport' ? ctx.side : either()
    const list = Array.from({ length: 4 }, (_, i) => {
      const c = canopy(pick(['#f0627e', '#ffd97a', '#7fd6c2', '#fdf4e6']))
      c.scale.setScalar(0.8)
      g.add(c)
      return { c, x: rnd(-10, 10), z: i * 9, h: 55 + i * 18 }
    })
    g.position.set(off(side, 22), 0, ctx.z + 90)
    return scenery('skydivers', g, (dt, t) => {
      for (const o of list) {
        o.h = Math.max(0.6, o.h - dt * 4.5)
        const down = o.h <= 0.61
        o.c.position.set(o.x + (down ? 0 : Math.sin(t * 0.8 + o.z) * 3), o.h, o.z)
        // The canopy folds once they are on the ground.
        o.c.scale.set(0.8, down ? Math.max(0.55, o.c.scale.y - dt) : 0.8, 0.8)
      }
    })
  }),
  P('zeppelin', 'Zeppelin', ['city', 'suburb', 'industrial', 'lake', 'field'], 1.5, (ctx) => {
    const g = new THREE.Group()
    const c = pick(['#dcd9ee', '#ffd97a', '#f08aa0'])
    g.add(part(GEO.ico1, c, [0, 0, 0], [18, 18, 70]))
    g.add(part(GEO.box, '#4a4468', [0, -10, -6], [4, 3, 13]))
    for (let i = 0; i < 4; i++) g.add(part(GEO.box, '#f0627e', [Math.cos((i * Math.PI) / 2) * 7, Math.sin((i * Math.PI) / 2) * 7, 30], i % 2 ? [0.6, 9, 9] : [9, 0.6, 9]))
    const dir = either()
    g.position.set(-dir * 260, rnd(70, 95), ctx.z - 60)
    g.rotation.y = -dir * 1.2
    return mover('zeppelin', g, -ctx.speed * 0.6, (dt) => {
      g.position.x += dir * 7 * dt
      return Math.abs(g.position.x) < 420
    })
  }),
  P('rainbow', 'Rainbow', EARTH, 14, () => {
    const g = new THREE.Group()
    const mats = ['#ff6b6b', '#ffb347', '#ffe66b', '#7dff8a', '#6bb8ff', '#b78cff'].map((color, i) => {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, fog: false, depthWrite: false })
      const m = new THREE.Mesh(new THREE.TorusGeometry(300 - i * 7, 3.6, 4, 48, Math.PI), mat)
      g.add(m)
      return mat
    })
    const side = either()
    g.position.set(side * 120, -30, -470)
    g.rotation.y = -side * 0.35
    g.renderOrder = -5
    return {
      ...sky('rainbow', g, 75, (_dt, t) => mats.forEach((m) => (m.opacity = 0.42 * Math.min(1, t / 8, (75 - t) / 10)))),
      dispose: () => g.children.forEach((c) => (c as THREE.Mesh).geometry.dispose()),
    }
  }, { ok: (e) => e.sinceRain < 150 && e.wet < 0.05 && e.night < 0.3 }),
  P('eclipse', 'Solar eclipse', EARTH, 0.25, (ctx) => {
    const g = new THREE.Group()
    const disc = new THREE.Mesh(GEO.cyl8, shine('#0d0a1c'))
    const ring = new THREE.Mesh(GEO.cyl8, shine('#fff3c0'))
    disc.rotation.x = ring.rotation.x = Math.PI / 2
    g.add(ring, disc)
    ctx.sound('hum')
    return sky('eclipse', g, 60, (_dt, t) => {
      const f = Math.sin(Math.min(1, t / 60) * Math.PI) ** 0.6
      ctx.darken(f)
      ring.position.set(0, 128, -400)
      ring.scale.set(36, 1, 36)
      disc.position.set((1 - t / 30) * 40, 128, -398)
      disc.scale.set(34, 1, 34)
    })
  }, { ok: (e) => e.night < 0.2 && e.wet < 0.05 }),

  // --- on the road ---
  P('peloton', 'Racing peloton', ROADS, 2.5, (ctx) => {
    const g = new THREE.Group()
    const team = pick(['#f0627e', '#ffd97a', '#7fd6c2', '#8f9fe0'])
    const riders = Array.from({ length: 12 }, (_, i) => {
      const c = cyclist(i % 3 ? team : pick(['#f5a487', '#fdf4e6', '#b59ae6']))
      c.position.set(((i % 3) - 1) * 0.75, 0, Math.floor(i / 3) * 2.1 + (i % 2) * 0.5)
      g.add(c)
      return c
    })
    const car = boxCar(team)
    car.position.z = 20
    for (let i = 0; i < 3; i++) car.add(part(GEO.box, '#3b3560', [-0.5 + i * 0.5, 1.9, 0.2], [0.05, 0.7, 1.6]))
    g.add(car)
    g.position.set(PASS_X, 0, 30)
    ctx.sound('whoosh')
    return mover('peloton', g, -(ctx.speed + 4), (_dt, t) => {
      riders.forEach((c, i) => {
        c.rotation.z = Math.sin(t * 6 + i) * 0.03
        c.pedal(t * 6 + i)
      })
    }, true)
  }),
  P('moped', 'Old man on a moped', ['forest', 'lake', 'field', 'meadow', 'suburb', 'snow', 'swamp'], 3, () => {
    const g = new THREE.Group()
    g.add(wheel(0, 0.28, -0.6, 0.56, 0.1), wheel(0, 0.28, 0.6, 0.56, 0.1))
    g.add(part(GEO.box, '#7fd6c2', [0, 0.5, 0], [0.24, 0.3, 1.1]))
    g.add(part(GEO.box, '#dcd9ee', [0, 0.8, -0.6], [0.06, 0.7, 0.06], [0.3, 0, 0]), part(GEO.box, '#3b3560', [0, 1.1, -0.5], [0.6, 0.04, 0.04]))
    g.add(part(GEO.box, '#8f9fe0', [0, 0.95, 0.75], [0.5, 0.36, 0.42]), part(GEO.box, '#fdf4e6', [0, 1.18, 0.75], [0.4, 0.12, 0.34]))
    g.add(part(GEO.box, '#8a7a6a', [0, 1.15, 0.15], [0.44, 0.7, 0.3], [0.15, 0, 0]))
    g.add(part(GEO.ico1, '#ffd2b8', [0, 1.65, 0.05], [0.3, 0.3, 0.3]), part(GEO.cyl8, '#6b6484', [0, 1.8, 0.05], [0.36, 0.1, 0.4]))
    const smoke = puff('#e6e2f0', 0.15, 0.4, 1.4, 0.4)
    g.add(smoke)
    return drive('moped', g, 0, false, (_dt, t) => {
      smoke.scale.setScalar(0.3 + ((t * 2) % 1) * 0.5)
      smoke.position.z = 1.2 + ((t * 2) % 1) * 0.8
    })
  }),
  P('icecream', 'Ice cream van', ['suburb', 'city', 'lake', 'meadow'], 2.5, (ctx) => {
    const g = new THREE.Group()
    g.add(part(GEO.box, '#fdf4e6', [0, 1.5, 0.3], [2, 2.1, 4]), part(GEO.box, '#f08aa0', [0, 0.75, 0], [2.05, 0.6, 5]))
    g.add(part(GEO.box, '#fdf4e6', [0, 1.2, -2.1], [2, 1, 0.9]), part(GEO.box, '#dfe8ff', [0, 1.75, -1.72], [1.8, 0.8, 0.1], [0.2, 0, 0]))
    for (const s of [-1, 1]) {
      g.add(part(GEO.box, '#dfe8ff', [s * 1.01, 1.7, 0.6], [0.04, 0.8, 2]))
      for (const z of [-1.6, 1.5]) g.add(wheel(s * 0.95, 0.38, z, 0.76, 0.26))
    }
    g.add(part(GEO.cone, '#e0a060', [0, 3.1, 0.3], [0.9, 1.3, 0.9], [Math.PI, 0, 0]))
    g.add(part(GEO.ico1, '#f08aa0', [0, 3.95, 0.3], [1, 0.9, 1]), part(GEO.ico1, '#fdf4e6', [0, 4.5, 0.3], [0.75, 0.7, 0.75]))
    const tune = pulse(2.2)
    return drive('icecream', g, 38, Math.random() < 0.6, (dt) => tune(dt, () => ctx.sound('jingle', near(g, 90))))
  }),
  P('chase', 'Police chase', ['suburb', 'city', 'industrial', 'desert', 'field', 'forest'], 1.2, (ctx) => {
    const oncoming = Math.random() < 0.5
    const crook = boxCar(pick(['#3b3560', '#f0627e', '#ffd97a']))
    const cops = boxCar('#fdf4e6')
    cops.add(part(GEO.box, '#3b5fd0', [0, 0.7, 0], [1.82, 0.3, 1.6]))
    const lamps = [lit(GEO.box, '#ff3b4f', -0.35, 1.6, 0.1, [0.4, 0.2, 0.3]), lit(GEO.box, '#3b7bff', 0.35, 1.6, 0.1, [0.4, 0.2, 0.3])]
    cops.add(...lamps)
    const wail = pulse(1.7)
    const a = drive('chase', crook, 150, oncoming, (_dt, t) => (crook.rotation.z = Math.sin(t * 5) * 0.03))
    const b = drive('chase', cops, 150, oncoming, (dt, t) => {
      lamps.forEach((l, i) => (l.visible = Math.sin(t * 14) > 0 === (i === 0)))
      wail(dt, () => ctx.sound('siren', near(cops, 200)))
    })
    cops.position.z += oncoming ? -45 : 38
    return [a, b]
  }),
  P('reindeer', 'Reindeer herd on the road', ['snow'], 4, (ctx) => {
    const herd = Array.from({ length: 5 + Math.floor(Math.random() * 4) }, () => {
      const r = beast(pick(['#a89484', '#c2b0a0', '#8f7b6c']), 0.45, 0.55, 1.3, 0.75, { neck: 0.35, head: [0.26, 0.26, 0.5], legW: 0.1 })
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) r.head.add(part(GEO.box, '#eadfc6', [s * (0.16 + k * 0.1), 0.3 + k * 0.14, 0.02 - k * 0.05], [0.05, 0.3, 0.05], [0, 0, -s * (0.3 + k * 0.25)]))
      r.group.add(part(GEO.box, '#fdf4e6', [0, 1.15, 0.68], [0.2, 0.2, 0.08]))
      return r
    })
    return crossing('reindeer', herd, 2.6, -Math.max(45, ctx.speed * 9), 0.04, 2.2)
  }),
  P('combine', 'Combine harvester convoy', ['field'], 2.5, () => {
    const g = new THREE.Group()
    const C = '#7fbf6a'
    g.add(part(GEO.box, C, [0, 2.4, 1], [3.4, 2.8, 6]), part(GEO.box, '#dfe8ff', [0, 3.6, -2.6], [2.6, 1.8, 1.8]))
    g.add(part(GEO.box, '#ffd97a', [1.6, 4.4, 2], [0.5, 0.5, 6], [0.25, 0.4, 0]))
    for (const s of [-1, 1]) g.add(wheel(s * 1.9, 1.1, -1.4, 2.2, 0.8), wheel(s * 1.5, 0.6, 3, 1.2, 0.5))
    g.add(part(GEO.box, '#f0627e', [0, 0.8, -5], [6.6, 0.9, 1.4]))
    const reel = new THREE.Group()
    reel.position.set(0, 1.5, -5.6)
    for (let i = 0; i < 4; i++) reel.add(part(GEO.box, '#ffd97a', [0, Math.cos((i * Math.PI) / 2) * 0.8, Math.sin((i * Math.PI) / 2) * 0.8], [6.4, 0.08, 0.08]))
    g.add(reel)
    const beacon = lit(GEO.box, '#ffb020', 0, 4.7, -2.6, [0.3, 0.25, 0.3])
    g.add(beacon)
    // An escort car leads the way with its hazard lights on.
    const car = boxCar('#ffd97a')
    car.position.z = -22
    const hazard = lit(GEO.box, '#ffb020', 0, 1.6, 0.2, [1, 0.18, 0.3])
    car.add(hazard)
    g.add(car)
    return drive('combine', g, 26, true, (dt, t) => {
      reel.rotation.x -= dt * 3
      beacon.visible = hazard.visible = Math.sin(t * 9) > 0
    })
  }),
  P('rally', 'Rally car', ['forest', 'snow', 'desert', 'swamp'], 1.2, (ctx) => {
    const g = boxCar(pick(['#3b7bd0', '#f0627e', '#fdf4e6']), 3.9)
    g.add(part(GEO.box, '#3b3560', [0, 1.6, 1.9], [1.7, 0.08, 0.4]), part(GEO.box, '#ffd97a', [0, 0.9, -1.2], [1.82, 0.14, 0.5]))
    for (let i = 0; i < 4; i++) g.add(lit(GEO.cyl8, '#fff6cf', -0.6 + i * 0.4, 1.0, -2.1, [0.3, 0.1, 0.3]))
    const dust = Array.from({ length: 6 }, (_, i) => {
      const m = new THREE.Mesh(GEO.ico1, glow(ctx.biome === 'snow' ? '#ffffff' : '#d9c8a8', 0.5))
      m.position.set(rnd(-1, 1), 0.6 + i * 0.3, 3 + i * 2.6)
      m.scale.setScalar(1.4 + i * 0.8)
      g.add(m)
      return m
    })
    ctx.sound('motorbike')
    return drive('rally', g, 160, true, (_dt, t) => {
      g.rotation.y = Math.PI + Math.sin(t * 2.2) * 0.22
      g.position.x = ROAD_X - ROAD_HALF / 2 + Math.sin(t * 2.2) * 0.9
      dust.forEach((m, i) => m.scale.setScalar(1.4 + i * 0.8 + Math.sin(t * 9 + i) * 0.3))
    })
  }),

  // --- roadside ---
  P('sauna', 'Lakeside sauna', ['lake'], 3, (ctx) => {
    const g = new THREE.Group()
    // Find a stretch of shore near the spot, searching nearer and further in turn: the bank must leave room for the
    // sauna between road and water, and not be where the lake is only just opening up or closing off.
    const fits = (o: { dist: number } | null) => !!o && o.dist >= 10 && o.dist <= 18
    let z = ctx.z
    let shore = ctx.shore(z)
    for (let k = 1; k <= 40 && !fits(shore); k++) {
      z = ctx.z + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 6
      shore = ctx.shore(z)
    }
    // No open water anywhere near: better no sauna than one standing in the woods.
    if (!shore || !fits(shore)) return []
    const s = shore.side
    // The sauna stands on the bank; its jetty runs from the door out over the water.
    const at = shore.dist - 3.5
    g.add(part(GEO.box, '#b9715a', [0, 1.2, 0], [3.4, 2.4, 3]), part(GEO.prism, '#4a4468', [0, 2.9, 0], [4.2, 3.4, 1.4], [-Math.PI / 2, 0, Math.PI / 2]))
    g.add(part(GEO.box, '#6b6484', [1, 3.4, 0.6], [0.4, 1.2, 0.4]), part(GEO.box, '#3b3560', [s * 1.72, 1, 0], [0.06, 1.8, 0.8]))
    g.add(part(GEO.box, '#dd967f', [s * 5.5, 0.25, 0], [6, 0.12, 1.2]))
    const smoke = [0, 1, 2].map((i) => {
      const m = new THREE.Mesh(GEO.ico1, glow('#f3f0f8', 0.5))
      g.add(m)
      return { m, h: i * 1.5 }
    })
    const p = person()
    armsDown(p)
    p.group.rotation.y = (-s * Math.PI) / 2
    g.add(p.group)
    const splash = puff('#f3f8ff', s * 9.5, 0, 0, 0.1)
    g.add(splash)
    g.position.set(ROAD_X + s * at, 0, z)
    let run = -1
    return scenery('sauna', g, (dt, t) => {
      for (const o of smoke) {
        o.h = (o.h + dt) % 4.5
        o.m.position.set(1 + o.h * 0.3, 4.2 + o.h, 0.6)
        o.m.scale.setScalar(0.5 + o.h * 0.35)
      }
      // Out of the door, down the jetty and into the lake.
      if (run < 0 && g.position.z > -70) run = 0
      if (run >= 0) run += dt
      const x = 2 + Math.max(0, run) * 4.2
      const jump = Math.max(0, x - 8.5)
      p.group.position.set(s * Math.min(x, 9.6), 0.3 + Math.sin(Math.min(1, jump / 1.1) * Math.PI) * 1.2 - (jump > 1.1 ? 2 : 0) + Math.abs(Math.sin(t * 12)) * 0.08, 0)
      p.arms[0].rotation.z = jump > 0 ? 0.3 : 2.9
      p.arms[1].rotation.z = jump > 0 ? -0.3 : -2.9
      if (jump > 1.1 && !splash.userData.done) {
        splash.userData.done = true
        ctx.sound('splash', near(g, 80))
      }
      const sp = Math.max(0, 1 - Math.abs(jump - 1.5))
      splash.scale.setScalar(0.1 + sp * 2.4)
      splash.position.y = sp * 0.8
    })
  }),
  P('kicksled', 'Kicksled and ice fishing', ['snow'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    for (const s of [-1, 1]) g.add(part(GEO.box, '#4a4468', [s * 0.22, 0.04, 0.3], [0.04, 0.04, 2.2]), part(GEO.box, '#b98a7a', [s * 0.22, 0.6, -0.3], [0.05, 1.1, 0.05]))
    g.add(part(GEO.box, '#b98a7a', [0, 0.5, -0.5], [0.5, 0.06, 0.45]), part(GEO.box, '#b98a7a', [0, 1.15, -0.3], [0.56, 0.05, 0.05]))
    const p = person()
    p.group.position.z = 0.5
    p.group.rotation.x = -0.15
    p.arms[0].rotation.set(-1.2, 0, 2.9)
    p.arms[1].rotation.set(-1.2, 0, -2.9)
    g.add(p.group)
    g.position.set(off(side, 1.6), 0, ctx.z)
    g.rotation.y = Math.PI
    // Further out, someone sits fishing through a hole in the ice.
    const f = new THREE.Group()
    const fp = person()
    fp.group.position.y = -0.35
    armsDown(fp)
    f.add(fp.group, part(GEO.box, '#8f9fe0', [0, 0.2, 0.1], [0.5, 0.4, 0.4]), part(GEO.cyl8, '#5f7fb0', [0, 0.02, -0.9], [0.6, 0.03, 0.6]), part(GEO.box, '#3b3560', [0.2, 1.0, -0.5], [0.03, 0.03, 1]))
    f.position.set(off(-side, 9), 0, ctx.z - 15)
    f.rotation.y = side * 0.6
    return [mover('kicksled', g, 3.2, (_dt, t) => void (p.group.position.y = Math.abs(Math.sin(t * 2.4)) * 0.06)), scenery('kicksled', f)]
  }),
  P('kiosk', 'Doughnut and coffee kiosk', ['forest', 'lake', 'field', 'meadow', 'suburb', 'snow'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.box, '#ffd97a', [0, 1.3, 0], [3.2, 2.6, 2.6]), part(GEO.box, '#f0627e', [0, 2.75, 0], [3.8, 0.3, 3.2]))
    g.add(part(GEO.box, '#3b3560', [-side * 1.62, 1.6, 0], [0.06, 1.1, 1.8]), part(GEO.box, '#fdf4e6', [-side * 1.9, 1.05, 0], [0.6, 0.08, 2]))
    g.add(part(GEO.box, '#f08aa0', [-side * 2.2, 2.5, 0], [1.2, 0.08, 2.8], [0, 0, side * 0.3]))
    for (let i = 0; i < 3; i++) g.add(part(GEO.cyl8, i === 1 ? '#f08aa0' : '#e0a060', [-side * 1.9, 1.16, -0.6 + i * 0.6], [0.3, 0.12, 0.3]))
    const seller = person()
    seller.group.position.set(-side * 1.2, 0, 0)
    seller.group.rotation.y = side * (Math.PI / 2)
    g.add(seller.group)
    const s = sign('MUNKKI + KAHVI', 0, 4.1, 0, 0.9)
    g.add(s.sprite)
    g.position.set(off(side, 5), 0, ctx.z)
    return scenery('kiosk', g, (_dt, t) => {
      seller.arms[0].rotation.z = 0.5 + Math.sin(t * 7) * 0.5
      seller.arms[1].rotation.z = -2.9
    }, s.dispose)
  }),
  P('wedding', 'Wedding party', ['suburb', 'meadow', 'field'], 1.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.box, '#fdf4e6', [8, 3, 0], [7, 6, 11]), part(GEO.prism, '#b9715a', [8, 7.4, 0], [8, 11.4, 3], [-Math.PI / 2, 0, 0]))
    g.add(part(GEO.box, '#fdf4e6', [8, 6, -6.5], [3.4, 12, 3.4]), part(GEO.cone4, '#b9715a', [8, 14.5, -6.5], [5, 5, 5], [0, Math.PI / 4, 0]))
    g.add(part(GEO.box, '#8a5a4a', [4.45, 1.5, 0], [0.1, 3, 1.8]))
    const bride = person()
    const groom = person()
    bride.group.add(part(GEO.cone, '#ffffff', [0, 0.55, 0], [1.2, 1.2, 1.2]), part(GEO.box, '#ffffff', [0, 1.5, 0.2], [0.5, 0.9, 0.06]))
    groom.group.add(part(GEO.box, '#2b2838', [0, 1.16, 0], [0.5, 0.68, 0.3]))
    bride.group.position.set(2, 0, -0.4)
    groom.group.position.set(2, 0, 0.4)
    const guests = Array.from({ length: 8 }, (_, i) => {
      const p = person()
      p.group.position.set(0.5 + (i % 4) * 0.5, 0, (i < 4 ? -1 : 1) * (1.6 + (i % 4) * 0.5))
      p.group.rotation.y = i < 4 ? 0 : Math.PI
      g.add(p.group)
      return p
    })
    for (const p of [bride, groom]) {
      p.group.rotation.y = Math.PI / 2
      g.add(p.group)
    }
    const rice = Array.from({ length: 16 }, () => {
      const m = part(GEO.box, '#ffffff', [0, 0, 0], [0.06, 0.06, 0.06])
      g.add(m)
      return { m, a: rnd(0, TAU), ph: rnd(0, 1) }
    })
    g.scale.x = side
    g.position.set(off(side, 4), 0, ctx.z)
    const ring = pulse(3)
    return scenery('wedding', g, (dt, t) => {
      guests.forEach((p, i) => {
        p.arms[0].rotation.z = 0.3 + Math.sin(t * 6 + i) * 0.4
        p.arms[1].rotation.z = -0.3 - Math.sin(t * 6 + i + 1) * 0.4
      })
      for (const r of rice) {
        const f = (t * 0.8 + r.ph) % 1
        r.m.position.set(2 + Math.cos(r.a) * f * 1.6, 1.6 + Math.sin(f * Math.PI) * 1.4, Math.sin(r.a) * (1.8 - f * 1.4))
      }
      ring(dt, () => ctx.sound('bells', near(g, 90)))
    })
  }),
  P('scarecrow', 'Scarecrow that watches you', ['field'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.box, '#8a5a4a', [0, 1.3, 0], [0.1, 2.6, 0.1]), part(GEO.box, '#8a5a4a', [0, 1.9, 0], [2, 0.1, 0.1]))
    g.add(part(GEO.box, '#6f86e8', [0, 1.6, 0], [0.6, 0.9, 0.3]), part(GEO.box, '#6f86e8', [0, 1.9, 0], [1.8, 0.24, 0.26]))
    for (const s of [-1, 1]) g.add(part(GEO.cone4, '#ecd47f', [s * 1.0, 1.9, 0], [0.3, 0.4, 0.3], [0, 0, s * (Math.PI / 2)]))
    const head = new THREE.Group()
    head.position.y = 2.45
    head.add(part(GEO.ico1, '#ecd47f', [0, 0, 0], [0.5, 0.5, 0.5]), part(GEO.cone, '#8a5a4a', [0, 0.36, 0], [0.9, 0.5, 0.9]), part(GEO.cone4, '#f5a487', [0, 0, -0.3], [0.1, 0.3, 0.1], [-Math.PI / 2, 0, 0]))
    for (const s of [-1, 1]) head.add(part(GEO.box, '#3b3560', [s * 0.1, 0.08, -0.24], [0.07, 0.07, 0.03]))
    g.add(head)
    const crow = bird('#3b3560')
    crow.group.position.set(0.8, 2.05, 0)
    crow.group.scale.setScalar(0.5)
    g.add(crow.group)
    g.position.set(off(side, 9), 0, ctx.z)
    return scenery('scarecrow', g, () => {
      // Its body never moves. Its head always does.
      head.rotation.y = Math.atan2(g.position.x, g.position.z)
    })
  }),
  P('hitchhiker', 'Hitchhiking alien', ['desert', 'wasteland'], 1.2, (ctx) => {
    const g = new THREE.Group()
    const G = '#8fe08a'
    g.add(part(GEO.box, '#c9cde0', [0, 0.7, 0], [0.4, 0.7, 0.26]))
    for (const s of [-1, 1]) g.add(part(GEO.box, G, [s * 0.1, 0.2, 0], [0.1, 0.4, 0.1]), part(GEO.ico, '#16122a', [s * 0.13, 1.42, -0.22], [0.16, 0.24, 0.08]))
    g.add(part(GEO.ico1, G, [0, 1.4, 0], [0.6, 0.66, 0.56]), part(GEO.box, G, [0, 1.85, 0], [0.03, 0.3, 0.03]), part(GEO.ico, '#ffd97a', [0, 2.02, 0], [0.1, 0.1, 0.1]))
    const arm = new THREE.Group()
    arm.position.set(-0.24, 0.95, 0)
    arm.add(part(GEO.box, G, [-0.25, 0, 0], [0.5, 0.08, 0.08]), part(GEO.box, G, [-0.5, 0.1, 0], [0.07, 0.16, 0.07]))
    g.add(arm)
    const s = sign(pick(['MARS', 'ANYWHERE BUT HERE', 'AREA 52']), 0.5, 2.6, 0, 0.6)
    g.add(s.sprite, part(GEO.box, '#b98a7a', [0.4, 0.2, 0.2], [0.5, 0.4, 0.3]))
    g.position.set(off(1, 1.4), 0, ctx.z)
    g.rotation.y = Math.PI + 0.3
    return scenery('hitchhiker', g, (_dt, t) => void (arm.rotation.z = Math.sin(t * 3) * 0.2), s.dispose)
  }),
  P('camels', 'Camel caravan', ['desert'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const list = Array.from({ length: 5 }, (_, i) => {
      const c = beast('#d9b27a', 0.6, 0.8, 1.9, 1.3, { neck: 0.9, head: [0.3, 0.32, 0.6], legW: 0.14 })
      c.group.add(part(GEO.ico1, '#d9b27a', [0, 2.35, 0.1], [0.6, 0.7, 0.9]))
      c.group.add(part(GEO.box, pick(['#f0627e', '#6f86e8', '#7fd6c2']), [0, 2.2, 0.1], [0.66, 0.3, 1.1]))
      if (i % 2 === 0) {
        const r = person()
        r.group.position.set(0, 1.9, 0.1)
        r.group.scale.setScalar(0.85)
        armsDown(r)
        c.group.add(r.group)
      } else for (const s of [-1, 1]) c.group.add(part(GEO.box, '#b98a7a', [s * 0.45, 1.8, 0.2], [0.3, 0.5, 0.7]))
      c.group.position.z = i * 3.4
      g.add(c.group)
      return c
    })
    g.position.set(off(side, 20), 0, ctx.z - 20)
    // Each camel walks on the dune under its own feet.
    return mover('camels', g, -1.4, (_dt, t) => list.forEach((c, i) => {
      c.group.position.y = ctx.ground(g.position.x, g.position.z + c.group.position.z)
      trot(c, t * 3 + i, 0.4)
      c.head.rotation.x = Math.sin(t * 3 + i) * 0.08
    }))
  }),
  P('bigfoot', 'Bigfoot', ['forest', 'snow'], 0.5, (ctx) => {
    const g = new THREE.Group()
    const C = '#5a4638'
    const side = either()
    g.add(part(GEO.box, C, [0, 1.9, 0], [1.1, 1.5, 0.7]), part(GEO.ico1, C, [0, 2.95, -0.1], [0.7, 0.75, 0.7]), part(GEO.box, '#8a6a58', [0, 2.9, -0.4], [0.4, 0.3, 0.1]))
    const limbs = [-1, 1].map((s) => {
      const a = new THREE.Group()
      a.position.set(s * 0.7, 2.5, 0)
      a.add(part(GEO.box, C, [0, -0.8, 0], [0.3, 1.7, 0.3]))
      const l = new THREE.Group()
      l.position.set(s * 0.3, 1.2, 0)
      l.add(part(GEO.box, C, [0, -0.6, 0], [0.4, 1.2, 0.4]))
      g.add(a, l)
      return [a, l]
    })
    // Stands right at the roadside watching the rider come, then bolts for the trees.
    g.position.set(off(side, 3.2), 0, ctx.z)
    const WATCH = side * (Math.PI - 0.6)
    const FLEE = side * (Math.PI * 1.5)
    g.rotation.y = WATCH
    let run = 0
    return scenery('bigfoot', g, (dt, t) => {
      if (g.position.z > -16) run = Math.min(1, run + dt * 2.5)
      g.rotation.y = WATCH + (FLEE - WATCH) * run
      g.position.x += side * 7.5 * run * dt
      // Arms hang and sway while it watches; everything pumps once it runs.
      const pace = 3 + run * 8
      const swing = 0.12 + run * 0.9
      limbs.forEach(([a, l], i) => {
        a.rotation.x = Math.sin(t * pace + i * Math.PI) * swing
        l.rotation.x = -Math.sin(t * pace + i * Math.PI) * swing * run
      })
      g.position.y = Math.abs(Math.sin(t * pace)) * 0.12 * run
    })
  }),
  P('troll', 'Troll under the bridge', ['bridge'], 1.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const C = '#7f9a78'
    const head = new THREE.Group()
    head.add(part(GEO.dodeca, C, [0, 0, 0], [5, 4.4, 4.4]), part(GEO.cone, C, [0, -0.3, -2.4], [1.4, 2.2, 1.4], [-Math.PI / 2, 0, 0]))
    const eyes = [-1, 1].map((s) => {
      const e = lit(GEO.ico, '#ffe14f', s * 1.1, 0.7, -2.0, 0.7)
      head.add(e, part(GEO.cone4, '#fdf4e6', [s * 0.9, -1.7, -1.7], [0.5, 1, 0.5]), part(GEO.cone, C, [s * 2.7, 0.6, 0], [1.2, 2.6, 1.2], [0, 0, -s * 1.3]))
      return e
    })
    const hands = [-1, 1].map((s) => {
      const h = new THREE.Group()
      for (let k = 0; k < 4; k++) h.add(part(GEO.box, C, [k * 0.55 - 0.8, 0, 0], [0.5, 0.6, 1.6]))
      h.position.set(0, 0, s * 4.2)
      g.add(h)
      return h
    })
    g.add(head)
    g.position.set(off(side, 1.6), 0, ctx.z)
    g.rotation.y = (side * Math.PI) / 2
    let growled = false
    return scenery('troll', g, (_dt, t) => {
      // Fingers on the railing first; the head comes up for a look as the rider gets close.
      const up = Math.max(0, Math.min(1, (g.position.z + 110) / 50))
      hands.forEach((h) => h.position.set(0, 0.9, h.position.z))
      head.position.set(0, -6 + up * 6.5 + Math.sin(t * 1.5) * 0.15, 2.4)
      head.rotation.y = Math.atan2(g.position.x, g.position.z) - g.rotation.y + Math.PI
      eyes.forEach((e) => e.scale.setScalar(0.6 + Math.sin(t * 4) * 0.08))
      if (up > 0.9 && !growled) {
        growled = true
        ctx.sound('roar', 0.5)
      }
    })
  }),

  // --- water and swamp ---
  P('rowboat', 'Fisherman in a rowing boat', ['lake', 'swamp'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = ctx.biome === 'lake' ? ctx.side : either()
    g.add(part(GEO.box, '#b9715a', [0, 0.25, 0], [1.3, 0.5, 3.6]), part(GEO.cone4, '#b9715a', [0, 0.25, -2.2], [0.95, 1.2, 0.5], [-Math.PI / 2, Math.PI / 4, 0]))
    const p = person()
    p.group.position.y = -0.2
    p.arms[1].rotation.set(-1.2, 0, -2.9)
    armsDown({ arms: [p.arms[0], new THREE.Group()] })
    const rod = new THREE.Group()
    rod.position.set(0.3, 1.1, -0.3)
    rod.add(part(GEO.box, '#3b3560', [0, 0.7, -1.3], [0.04, 0.04, 3], [0.5, 0, 0]))
    const fish = new THREE.Group()
    fish.add(part(GEO.dodeca, '#8fb4d0', [0, 0, 0], [0.5, 0.8, 2]), part(GEO.cone4, '#8fb4d0', [0, 0, 1.3], [0.2, 0.9, 0.9], [Math.PI / 2, 0, 0]))
    g.add(p.group, rod, fish)
    g.position.set(off(side, ctx.biome === 'lake' ? 22 : 12), -0.3, ctx.z)
    g.rotation.y = rnd(0, TAU)
    let bite = -1
    return scenery('rowboat', g, (dt, t) => {
      g.position.y = -0.3 + Math.sin(t * 1.2) * 0.05
      g.rotation.z = Math.sin(t * 0.9) * 0.04
      if (bite < 0 && g.position.z > -60) {
        bite = 0
        ctx.sound('splash', near(g, 80))
      }
      if (bite >= 0) bite += dt
      // The catch of a lifetime arcs out of the water on the end of the line.
      const f = Math.min(1, Math.max(0, bite) / 1.6)
      fish.visible = bite >= 0
      fish.position.set(0.3, -0.8 + Math.sin(f * Math.PI * 0.75) * 3.4, -2.6 + f * 1.2)
      fish.rotation.x = f * 5
      rod.rotation.x = bite >= 0 ? -0.5 + Math.sin(t * 20) * 0.05 : 0
    })
  }),
  P('lakemonster', 'Lake monster', ['lake', 'bridge'], 0.5, (ctx) => {
    const g = new THREE.Group()
    const C = '#4f8f7a'
    const onBridge = ctx.biome === 'bridge'
    const humps = [0, 1, 2, 3].map((i) => {
      const m = part(GEO.ico1, C, [0, 0, 6 + i * 7], [4.5 - i * 0.6, 5 - i * 0.8, 7])
      g.add(m)
      return m
    })
    const neck = new THREE.Group()
    neck.add(part(GEO.cyl8, C, [0, 4, 0], [2, 9, 2], [0.25, 0, 0]), part(GEO.dodeca, C, [0, 9, -1.8], [2.4, 2, 4]))
    for (const s of [-1, 1]) neck.add(lit(GEO.ico, '#ffe14f', s * 0.8, 9.4, -3, 0.4))
    g.add(neck)
    g.position.set(off(onBridge ? either() : ctx.side, 75), onBridge ? -9.3 : -0.3, ctx.z - 30)
    return mover('lakemonster', g, -3, (_dt, t) => {
      // Surfaces, has a look round, and slips under again.
      const up = Math.sin(Math.min(1, t / 26) * Math.PI)
      neck.position.y = -11 + up * 11
      neck.rotation.y = Math.sin(t * 0.5) * 0.6
      humps.forEach((m, i) => (m.position.y = -3 + up * 1.6 + Math.sin(t * 1.4 - i * 0.9) * 0.9))
      return t < 30
    })
  }),
  P('wisps', "Will-o'-the-wisps", ['swamp', 'forest'], 3, (ctx) => {
    const g = new THREE.Group()
    const list = Array.from({ length: 9 }, (_, i) => {
      const m = new THREE.Mesh(GEO.ico1, glow(i % 3 ? '#9fffe0' : '#c9b4ff', 0.9))
      const halo = new THREE.Mesh(GEO.ico1, glow('#9fffe0', 0.18))
      halo.scale.setScalar(3.4)
      m.add(halo)
      g.add(m)
      return { m, x: rnd(4, 22) * either(), z: rnd(-40, 40), ph: rnd(0, 6) }
    })
    g.position.set(ROAD_X, 0, ctx.z + 60)
    return scenery('wisps', g, (_dt, t) => {
      for (const o of list) {
        o.m.position.set(o.x + Math.sin(t * 0.5 + o.ph) * 3, 1.2 + Math.sin(t * 1.1 + o.ph) * 0.6, o.z + Math.cos(t * 0.4 + o.ph) * 3)
        o.m.scale.setScalar(0.28 + Math.sin(t * 3 + o.ph) * 0.07)
      }
    })
  }, { ok: dark }),
  P('crocodile', 'Crocodile', ['swamp'], 3, (ctx) => {
    const g = new THREE.Group()
    const C = '#5f7f4a'
    const side = either()
    g.add(part(GEO.box, C, [0, 0.22, 0], [0.7, 0.3, 2.2]), part(GEO.box, C, [0, 0.22, -1.7], [0.45, 0.2, 1.3]), part(GEO.cone4, C, [0, 0.2, 2], [0.5, 2, 0.3], [Math.PI / 2, 0, 0]))
    for (let i = 0; i < 6; i++) g.add(part(GEO.cone4, '#4a6a3a', [0, 0.42, -0.8 + i * 0.4], [0.2, 0.2, 0.2]))
    for (const s of [-1, 1]) {
      g.add(part(GEO.box, '#ffe14f', [s * 0.18, 0.36, -1.15], [0.1, 0.1, 0.12]))
      for (const z of [-0.7, 0.7]) g.add(part(GEO.box, C, [s * 0.5, 0.1, z], [0.5, 0.14, 0.24]))
    }
    const jaw = part(GEO.box, '#fdf4e6', [0, 0.34, -1.7], [0.4, 0.06, 1.2])
    g.add(jaw)
    g.position.set(off(side, 3.2), 0, ctx.z)
    g.rotation.y = (side * Math.PI) / 2 + 0.3
    // The swamp's water surface, and how deep the crocodile lies in it: just the eyes and back showing.
    const WATER = -0.3
    const FLOAT = WATER - 0.2
    let slid = 0
    let swum = 0
    g.position.y = ctx.ground(g.position.x, g.position.z)
    return scenery('crocodile', g, (dt, t) => {
      const ground = ctx.ground(g.position.x, g.position.z)
      const wet = ground < WATER - 0.05
      if (!wet || swum < 1.5) {
        jaw.rotation.x = Math.max(0, Math.sin(t * 0.8)) * 0.35
        jaw.position.y = 0.34 + Math.max(0, Math.sin(t * 0.8)) * 0.3
      } else {
        jaw.rotation.x *= 1 - Math.min(1, dt * 3)
        jaw.position.y += (0.34 - jaw.position.y) * Math.min(1, dt * 3)
      }
      if (g.position.z > -22) slid += dt
      if (slid <= 0) return
      // Slides off the bank as the bike comes by, then glides out across the water and settles.
      if (wet) {
        if (swum === 0) ctx.sound('splash', 0.4)
        swum += dt
      }
      const pace = wet ? Math.max(0, 1.6 - swum * 0.4) : Math.min(1, slid) * 3
      g.position.x += side * pace * dt
      // On land it keeps to the ground, humps and all; in the water it floats.
      const want = wet ? Math.max(FLOAT, ground) : ground
      g.position.y += (want - g.position.y) * Math.min(1, dt * 6)
    })
  }),

  // --- far places ---
  P('monolith', 'Monolith', ['moon'], 2, (ctx) => {
    const g = new THREE.Group()
    const slab = part(GEO.box, '#0d0a1c', [0, 5.5, 0], [4, 11, 1])
    g.add(slab)
    g.position.set(off(either(), 9), 0, ctx.z)
    g.rotation.y = rnd(-0.4, 0.4)
    const hum = pulse(4.5)
    const actors = [scenery('monolith', g, (dt) => hum(dt, () => ctx.sound('hum', near(g, 120))))]
    // Once in a while someone else is out for a ride up here, too.
    if (Math.random() < 0.45) {
      const c = cyclist('#f7f3fb')
      c.add(part(GEO.ico1, '#f7f3fb', [0, 1.5, -0.45], [0.5, 0.5, 0.52]), part(GEO.box, '#ffd97a', [0, 1.5, -0.7], [0.3, 0.2, 0.06]), part(GEO.box, '#dcd9ee', [0, 1.35, 0.25], [0.4, 0.5, 0.3]))
      const arm = part(GEO.box, '#f7f3fb', [0.35, 1.6, -0.2], [0.1, 0.6, 0.1])
      c.add(arm)
      c.position.set(ROAD_X - ROAD_HALF / 2, 0, ctx.z - 120)
      c.rotation.y = Math.PI
      actors.push(mover('moonrider', c, 5, (_dt, t) => {
        arm.rotation.z = Math.sin(t * 7) * 0.6
        c.position.y = Math.max(0, Math.sin(t * 1.4)) * 0.5
        c.pedal(t * 3)
      }))
    }
    return actors
  }),
  P('trader', 'Wandering trader', ['wasteland'], 3, (ctx) => {
    const g = new THREE.Group()
    const p = person()
    p.arms[0].rotation.set(-1.4, 0, 2.9)
    p.arms[1].rotation.set(-1.4, 0, -2.9)
    p.group.add(part(GEO.cone, '#6b5a4a', [0, 1.3, 0], [1, 1.5, 0.8]), part(GEO.box, '#8a7a5a', [0, 1.4, 0.3], [0.6, 0.8, 0.4]))
    g.add(p.group)
    const cart = new THREE.Group()
    cart.position.z = -1.1
    cart.add(part(GEO.box, '#aab0cc', [0, 0.75, 0], [0.7, 0.5, 1]), part(GEO.box, '#aab0cc', [0, 1.1, 0.55], [0.7, 0.04, 0.04]))
    for (const s of [-1, 1]) for (const z of [-0.35, 0.35]) cart.add(wheel(s * 0.3, 0.12, z, 0.2, 0.06))
    for (let i = 0; i < 6; i++) cart.add(part(pick([GEO.box, GEO.cyl8, GEO.ico]), pick(['#f0627e', '#ffd97a', '#7fd6c2', '#8a5a4a', '#dcd9ee']), [rnd(-0.2, 0.2), 1.1 + i * 0.16, rnd(-0.3, 0.3)], [rnd(0.2, 0.4), rnd(0.2, 0.4), rnd(0.2, 0.4)], [rnd(0, 1), rnd(0, 3), 0]))
    g.add(cart)
    g.position.set(off(1, 1.6), 0, ctx.z)
    g.rotation.y = Math.PI
    const actors = [mover('trader', g, 1.2, (_dt, t) => void (p.group.position.y = Math.abs(Math.sin(t * 4)) * 0.05))]
    if (Math.random() < 0.4) {
      // Far out in the dust, something enormous comes up for air.
      const w = new THREE.Group()
      const segs = Array.from({ length: 14 }, (_, i) => {
        const m = part(GEO.cyl8, i % 2 ? '#b08a6a' : '#9a7558', [0, 0, 0], [15 - i * 0.5, 9, 15 - i * 0.5], [Math.PI / 2, 0, 0])
        w.add(m)
        return m
      })
      const mouth = part(GEO.cone, '#3b1f2a', [0, 0, 0], [13, 6, 13])
      w.add(mouth)
      w.position.set(off(either(), 95), 0, ctx.z - 120)
      w.rotation.y = rnd(0, TAU)
      let roared = false
      actors.push(scenery('sandworm', w, (_dt, t) => {
        const head = t * 0.5 - 0.6
        segs.forEach((m, i) => {
          const a = head - i * 0.16
          m.position.set(0, Math.sin(a) * 46 - 8, -Math.cos(a) * 46)
          m.rotation.x = Math.PI / 2 - a
          m.visible = a > -0.2 && a < Math.PI + 0.2
        })
        mouth.position.copy(segs[0].position)
        mouth.rotation.x = -head + Math.PI
        mouth.visible = segs[0].visible
        if (head > 0.3 && !roared) {
          roared = true
          ctx.sound('rumble', 0.7)
        }
        if (head > 0 && head < 3) ctx.shake(0.25)
      }))
    }
    return actors
  }),

  // --- third batch ---
  P('sheep', 'Sheep crossing with a sheepdog', ['meadow', 'field', 'ridge'], 3.5, (ctx) => {
    const flock = Array.from({ length: 7 + Math.floor(Math.random() * 5) }, () => {
      const s = beast('#fdf4e6', 0.5, 0.5, 0.9, 0.35, { head: [0.24, 0.26, 0.36], headC: '#4a4468', legW: 0.09 })
      s.group.add(part(GEO.ico1, '#fdf4e6', [0, 0.65, 0], [0.75, 0.7, 1.1]))
      return s
    })
    const dog = beast('#3b3560', 0.26, 0.28, 0.75, 0.38, { head: [0.22, 0.22, 0.34], legW: 0.07 })
    dog.group.add(part(GEO.box, '#fdf4e6', [0, 0.5, -0.3], [0.27, 0.2, 0.2]))
    ctx.sound('baa')
    return crossing('sheep', [...flock, dog], 2.8, -Math.max(38, ctx.speed * 7), 0.05, 1.2)
  }),
  P('horse', 'Horse and rider', ['field', 'meadow', 'forest', 'lake', 'desert'], 3, (ctx) => {
    const h = beast(pick(['#8a5a4a', '#5a4638', '#dcd9ee', '#c79a70']), 0.55, 0.7, 1.9, 1.05, { neck: 0.6, head: [0.3, 0.34, 0.7], legW: 0.14 })
    h.group.add(part(GEO.box, '#3b3560', [0, 1.55, 1.05], [0.12, 0.8, 0.12], [-0.4, 0, 0]), part(GEO.box, '#3b3560', [0, 2.05, -0.75], [0.1, 0.6, 0.5], [0.3, 0, 0]))
    const r = person()
    r.group.position.set(0, 1.35, 0.1)
    r.arms[0].rotation.set(-1.3, 0, 2.9)
    r.arms[1].rotation.set(-1.3, 0, -2.9)
    r.group.add(part(GEO.ico1, '#3b3560', [0, 1.82, 0], [0.36, 0.26, 0.4]))
    h.group.add(r.group)
    const g = h.group
    g.position.set(off(1, 2.6), 0, -50)
    let neighed = false
    return mover('horse', g, -ctx.speed * 0.72, (_dt, t) => {
      // Whinnies as the rider draws level.
      if (!neighed && g.position.z > -15) {
        neighed = true
        ctx.sound('neigh', 0.5 + near(g, 30) * 0.5)
      }
      trot(h, t * 7, 0.6)
      g.position.y = Math.abs(Math.sin(t * 7)) * 0.08
      r.group.position.y = 1.35 + Math.abs(Math.sin(t * 7 + 0.5)) * 0.1
      h.head.rotation.x = Math.sin(t * 7) * 0.1
    })
  }, { z: -50 }),
  P('marathon', 'Marathon runners', ['suburb', 'city', 'forest', 'lake', 'meadow'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const list = Array.from({ length: 10 }, (_, i) => {
      const p = person()
      p.group.add(part(GEO.box, '#fdf4e6', [0, 1.2, -0.15], [0.3, 0.24, 0.02]))
      p.group.position.set(rnd(-1.2, 1.2), 0, -i * rnd(2, 4))
      g.add(p.group)
      return { p, ph: rnd(0, 6) }
    })
    g.position.set(ROAD_X - ROAD_HALF / 2, 0, ctx.z)
    g.rotation.y = Math.PI
    return mover('marathon', g, 3.6, (_dt, t) => {
      for (const { p, ph } of list) {
        p.group.position.y = Math.abs(Math.sin(t * 9 + ph)) * 0.12
        p.group.rotation.x = -0.12
        p.arms[0].rotation.set(Math.sin(t * 9 + ph) * 0.9, 0, 2.9)
        p.arms[1].rotation.set(-Math.sin(t * 9 + ph) * 0.9, 0, -2.9)
      }
    })
  }),
  P('band', 'Marching band', ['suburb', 'city', 'meadow'], 2, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const list = Array.from({ length: 9 }, (_, i) => {
      const p = person()
      p.group.add(part(GEO.box, '#d9455f', [0, 1.16, 0], [0.5, 0.68, 0.3]), part(GEO.cyl8, '#d9455f', [0, 1.98, 0], [0.3, 0.36, 0.3]), part(GEO.box, '#ffd97a', [0, 2.26, 0], [0.06, 0.24, 0.06]))
      if (i === 0) p.group.add(part(GEO.cyl8, '#fdf4e6', [0, 1.1, -0.45], [0.9, 0.4, 0.9], [Math.PI / 2, 0, 0]))
      else p.group.add(part(GEO.cone, '#ffd97a', [0.1, 1.5, -0.55], [0.3, 0.7, 0.3], [Math.PI / 2, 0, 0]))
      p.arms[0].rotation.set(-1.4, 0, 2.6)
      p.arms[1].rotation.set(-1.4, 0, -2.6)
      p.group.position.set((i % 3) * 0.9 - 0.9, 0, Math.floor(i / 3) * 1.3)
      g.add(p.group)
      return p
    })
    g.position.set(off(side, 2.6), 0, -55)
    let beat = 0
    return mover('band', g, -ctx.speed * 0.8, (_dt, t) => {
      list.forEach((p, i) => (p.group.position.y = Math.max(0, Math.sin(t * 6.5 + (i % 2) * Math.PI)) * 0.09))
      const b = Math.floor(t * 2.07)
      if (b !== beat) {
        beat = b
        const v = near(g, 70)
        ctx.sound('drum', v)
        if (b % 4 === 0) ctx.sound('brass', v)
      }
    })
  }, { z: -55 }),
  P('ambulance', 'Ambulance with siren', ['forest', 'lake', 'field', 'meadow', 'desert', 'suburb', 'city', 'snow', 'industrial', 'swamp', 'airport'], 2, (ctx) => {
    const g = new THREE.Group()
    g.add(part(GEO.box, '#fdf4e6', [0, 1.45, 0.4], [2, 2.1, 4.2]), part(GEO.box, '#fdf4e6', [0, 1, -2.2], [2, 1.2, 1.2]), part(GEO.box, '#dfe8ff', [0, 1.6, -1.75], [1.8, 0.7, 0.1], [0.2, 0, 0]))
    g.add(part(GEO.box, '#f0627e', [0, 1.1, 0.4], [2.04, 0.3, 4.22]))
    for (const s of [-1, 1]) for (const z of [-1.7, 1.6]) g.add(wheel(s * 0.95, 0.4, z, 0.8, 0.28))
    const lamps = [-1, 1].map((s) => lit(GEO.box, '#3b7bff', s * 0.5, 2.62, -1.2, [0.5, 0.22, 0.3]))
    g.add(...lamps)
    const wail = pulse(1.7)
    return drive('ambulance', g, 120, Math.random() < 0.5, (dt, t) => {
      lamps.forEach((l, i) => (l.visible = Math.sin(t * 16) > 0 === (i === 0)))
      wail(dt, () => ctx.sound('siren', near(g, 220)))
    })
  }),
  P('train', 'Freight train', ['field', 'meadow', 'desert', 'industrial', 'snow', 'swamp'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const dir = either()
    g.add(part(GEO.box, '#e0463f', [0, 2.6, 0], [3.2, 3.6, 18]), part(GEO.box, '#ffd97a', [0, 2.2, 0], [3.25, 0.5, 18.05]), part(GEO.box, '#dfe8ff', [0, 3.5, -dir * 8.4], [2.8, 1, 0.8]))
    g.add(lit(GEO.box, '#fff6cf', 0, 1.6, -dir * 9.05, [1.6, 0.4, 0.1]))
    const COLORS = ['#8a5a4a', '#5f7fb0', '#7fbf6a', '#6b6484', '#d9a04a', '#b9715a']
    const cars = 18
    for (let i = 1; i <= cars; i++) {
      const z = dir * (i * 15.2 + 2)
      const kind = i % 4
      if (kind === 0) g.add(part(GEO.cyl8, '#dcd9ee', [0, 2.7, z], [3, 13, 3], [Math.PI / 2, 0, 0]))
      else if (kind === 1) for (let k = 0; k < 5; k++) g.add(part(GEO.cyl, '#b98a7a', [(k % 3) - 1, 2.2 + Math.floor(k / 3) * 0.9, z], [0.9, 13, 0.9], [Math.PI / 2, 0, 0]))
      else g.add(part(GEO.box, pick(COLORS), [0, 2.9, z], [3, 3.2, 13.6]))
      g.add(part(GEO.box, '#3b3560', [0, 1, z], [2.8, 0.5, 14.4]))
    }
    // Its own embankment and rails, as long as the train.
    const len = cars * 15.2 + 60
    g.add(part(GEO.box, '#b8b0c8', [0, 0.25, dir * (len / 2 - 20)], [5, 0.5, len + 260]))
    g.position.set(off(side, ctx.biome === 'industrial' ? 9 : 34), 0, dir > 0 ? ctx.z - 60 : -20)
    let horn = false
    // Where along the train the rider is nearest: anywhere from the locomotive to the last wagon.
    const tail = dir * (cars * 15.2 + 9)
    const nearest = new THREE.Object3D()
    return {
      kind: 'train',
      group: g,
      update: (dt, scroll) => {
        g.position.z += scroll - dir * 16 * dt
        const z0 = g.position.z
        const z1 = z0 + tail
        nearest.position.set(g.position.x, 0, Math.max(Math.min(z0, z1), Math.min(Math.max(z0, z1), 0)))
        // The rumble of the wagons, swelling as the train comes alongside and dying away as it leaves.
        const v = near(nearest, 160)
        if (v > 0) ctx.sound('train', v * v * 1.3, panOf(nearest))
        if (!horn && Math.abs(g.position.z) < 150) {
          horn = true
          ctx.sound('trainhorn')
        }
        return dir > 0 ? g.position.z > -900 && g.position.z < 500 : g.position.z < len + 260 && g.position.z > -700
      },
    }
  }),
  P('kites', 'Kite flyers', ['meadow', 'field', 'lake'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const list = [0, 1, 2].map((i) => {
      const p = person()
      p.group.position.set(i * 4, 0, i * 5 - 5)
      p.arms[0].rotation.z = 0.4
      const kite = new THREE.Group()
      kite.add(part(GEO.octa, pick(['#f0627e', '#ffd97a', '#7fd6c2', '#b59ae6']), [0, 0, 0], [2.2, 2.8, 0.1]))
      for (let k = 1; k < 5; k++) kite.add(part(GEO.box, pick(['#f0627e', '#fdf4e6', '#ffd97a']), [0, -1.4 - k * 0.7, 0], [0.3, 0.2, 0.05]))
      const line = part(GEO.box, '#fdf4e6', [0, 0, 0], [0.03, 1, 0.03])
      g.add(p.group, kite, line)
      return { p, kite, line, ph: i * 2 }
    })
    g.position.set(off(side, 12), 0, ctx.z)
    const hand = new THREE.Vector3()
    return scenery('kites', g, (_dt, t) => {
      for (const o of list) {
        o.kite.position.set(o.p.group.position.x + side * (8 + Math.sin(t * 0.7 + o.ph) * 4), 14 + Math.sin(t * 1.1 + o.ph) * 3, o.p.group.position.z - 4 + Math.cos(t * 0.5 + o.ph) * 3)
        o.kite.rotation.z = Math.sin(t * 1.3 + o.ph) * 0.4
        hand.copy(o.p.group.position).setY(2)
        o.line.position.copy(hand).lerp(o.kite.position, 0.5)
        o.line.scale.y = hand.distanceTo(o.kite.position)
        o.line.lookAt(g.localToWorld(o.kite.position.clone()))
        o.line.rotateX(Math.PI / 2)
      }
    })
  }),
  P('regatta', 'Sailing boats', ['lake', 'bridge'], 3, (ctx) => {
    const g = new THREE.Group()
    const onBridge = ctx.biome === 'bridge'
    const boats = Array.from({ length: 6 }, (_, i) => {
      const b = new THREE.Group()
      b.add(part(GEO.box, '#fdf4e6', [0, 0.4, 0], [1.6, 0.8, 5]), part(GEO.cone4, '#fdf4e6', [0, 0.4, -3.1], [1.15, 1.4, 0.8], [-Math.PI / 2, Math.PI / 4, 0]), part(GEO.box, '#4a4468', [0, 4.5, -0.4], [0.1, 8, 0.1]))
      b.add(part(GEO.prism, pick(['#fdf4e6', '#f0627e', '#ffd97a', '#8f9fe0']), [0.1, 4.3, 0.9], [2.6, 0.08, 7], [0, 0, Math.PI / 2]))
      b.position.set(rnd(-25, 25), 0, i * 14)
      b.rotation.z = rnd(0.08, 0.2)
      g.add(b)
      return b
    })
    g.position.set(off(onBridge ? either() : ctx.side, 60), onBridge ? -9.3 : -0.3, ctx.z - 40)
    return mover('regatta', g, -2, (_dt, t) => boats.forEach((b, i) => (b.position.y = Math.sin(t * 1.3 + i) * 0.15)))
  }),
  P('waterski', 'Water skier', ['lake'], 2.5, (ctx) => {
    const g = new THREE.Group()
    g.add(part(GEO.box, '#f0627e', [0, 0.4, 0], [2, 0.9, 5]), part(GEO.cone4, '#f0627e', [0, 0.4, -3.2], [1.42, 1.8, 0.9], [-Math.PI / 2, Math.PI / 4, 0]), part(GEO.box, '#dfe8ff', [0, 1.1, -0.6], [1.7, 0.6, 0.1], [0.4, 0, 0]))
    const skier = person()
    skier.arms[0].rotation.set(-1.4, 0, 2.9)
    skier.arms[1].rotation.set(-1.4, 0, -2.9)
    skier.group.rotation.x = 0.25
    g.add(skier.group, part(GEO.box, '#fdf4e6', [0, 1.1, 10.5], [0.03, 0.03, 16]))
    const spray = [0, 1, 2, 3].map((i) => {
      const m = puff('#f3f8ff', 0, 0, 0, 1)
      g.add(m)
      return { m, z: i < 2 ? 3 : 0, s: i % 2 ? 1 : -1, sk: i >= 2 }
    })
    g.position.set(off(ctx.side, 30), -0.3, ctx.z + 100)
    ctx.sound('motorbike', 0.5)
    return mover('waterski', g, -ctx.speed - 9, (_dt, t) => {
      const sway = Math.sin(t * 1.1) * 6
      skier.group.position.set(sway, 0.05, 19)
      skier.group.rotation.z = -Math.cos(t * 1.1) * 0.35
      for (const o of spray) {
        o.m.position.set((o.sk ? sway : 0) + o.s * 1.4, 0.4, (o.sk ? 20 : o.z) + 1)
        o.m.scale.setScalar(1.2 + Math.sin(t * 14 + o.s) * 0.4)
      }
      g.position.y = -0.3 + Math.sin(t * 9) * 0.05
    }, true)
  }),
  P('fireworks', 'Fireworks', ['city', 'suburb', 'lake', 'bridge', 'meadow'], 3, (ctx) => {
    const g = new THREE.Group()
    const COLORS = ['#ff6b8a', '#ffe14f', '#7dff9a', '#6bc8ff', '#d49bff', '#ffffff']
    const shells = Array.from({ length: 4 }, () => {
      const mat = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, fog: false })
      const sparks = Array.from({ length: 26 }, () => {
        const m = new THREE.Mesh(GEO.ico, mat)
        const a = rnd(0, TAU)
        const b = Math.acos(rnd(-1, 1))
        m.userData.d = new THREE.Vector3(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a))
        g.add(m)
        return m
      })
      return { mat, sparks, t0: rnd(0, 3), x: 0, y: 0, z: 0 }
    })
    g.position.set(off(either(), 8), 0, ctx.z - 130)
    // A recording of a whole show; while it plays, each shell's own bang stays quiet.
    ctx.sound('fireworks', 0.8)
    return mover('fireworks', g, -ctx.speed * 0.7, (_dt, t) => {
      for (const s of shells) {
        const f = (t - s.t0) / 2.2
        if (f > 1 || f < 0) {
          if (f > 1) {
            s.t0 = t + rnd(0.2, 1.6)
            s.x = rnd(-50, 50)
            s.y = rnd(55, 95)
            s.z = rnd(-30, 30)
            s.mat.color.set(pick(COLORS))
            s.mat.userData.fresh = true
          }
          s.sparks.forEach((m) => (m.visible = false))
          continue
        }
        if (s.mat.userData.fresh) {
          s.mat.userData.fresh = false
          ctx.sound('firework', 0.6)
        }
        const r = (1 - (1 - f) ** 3) * 26
        s.mat.opacity = 1 - f * f
        for (const m of s.sparks) {
          m.visible = true
          const d = m.userData.d as THREE.Vector3
          m.position.set(s.x + d.x * r, s.y + d.y * r - f * f * 9, s.z + d.z * r)
          m.scale.setScalar(1.3 - f * 0.6)
        }
      }
      return t < 45
    })
  }, { ok: dark }),
  P('wrecker', 'Wrecking ball', ['industrial', 'wasteland'], 2, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.box, '#ffd97a', [0, 1.6, 0], [3.4, 2, 5]), part(GEO.box, '#3b3560', [0, 0.5, 0], [4, 1, 6]), part(GEO.box, '#dfe8ff', [-1, 3.2, -1.2], [1.4, 1.4, 1.6]))
    g.add(part(GEO.box, '#ffd97a', [5, 10, 0], [0.7, 22, 0.7], [0, 0, -0.5]))
    const swing = new THREE.Group()
    swing.position.set(10.2, 19.4, 0)
    swing.add(part(GEO.box, '#4a4468', [0, -6, 0], [0.12, 12, 0.12]), part(GEO.ico1, '#3b3560', [0, -12.6, 0], [3, 3, 3]))
    g.add(swing)
    // What is left of the building it is working on.
    g.add(part(GEO.box, '#9a94ac', [17, 5, 0], [8, 10, 10]), part(GEO.box, '#9a94ac', [15, 11, -3], [3, 3, 4], [0.2, 0, 0.3]))
    const bits = Array.from({ length: 8 }, () => {
      const m = part(GEO.dodeca, '#9a94ac', [0, 0, 0], [rnd(0.5, 1.2), rnd(0.5, 1), rnd(0.5, 1.2)])
      g.add(m)
      return { m, a: rnd(-1, 1), v: rnd(3, 8) }
    })
    g.scale.x = side
    g.position.set(off(side, 9), 0, ctx.z)
    let last = 0
    let hitAt = -9
    return scenery('wrecker', g, (_dt, t) => {
      const a = Math.sin(t * 1.3)
      swing.rotation.z = a * 0.5
      if (a > 0.95 && last <= 0.95) {
        hitAt = t
        ctx.sound('thud', near(g, 110))
      }
      last = a
      const f = t - hitAt
      for (const b of bits) {
        b.m.visible = f < 1.6
        b.m.position.set(12.5 - f * b.v * 0.6, 7 + f * 4 - f * f * 7, b.a * (1 + f * 3))
      }
    })
  }),
  P('busker', 'Street musician', ['city', 'suburb'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const p = person()
    p.arms[0].rotation.set(-1.2, 0, 2.5)
    p.arms[1].rotation.set(-1.2, 0, -2.5)
    const box = new THREE.Group()
    box.position.set(0, 1.15, -0.3)
    const bellows = part(GEO.box, '#fdf4e6', [0, 0, 0], [0.4, 0.4, 0.2])
    box.add(bellows, part(GEO.box, '#d9455f', [-0.3, 0, 0], [0.16, 0.46, 0.24]), part(GEO.box, '#d9455f', [0.3, 0, 0], [0.16, 0.46, 0.24]))
    p.group.add(box)
    g.add(p.group, part(GEO.cyl8, '#3b3560', [0.5, 0.06, -0.7], [0.4, 0.1, 0.4]), part(GEO.cyl8, '#ffd97a', [0.5, 0.12, -0.7], [0.1, 0.02, 0.1]))
    g.position.set(off(side, 2), 0, ctx.z)
    g.rotation.y = side * 2.4
    const tune = pulse(1.7)
    return scenery('busker', g, (dt, t) => {
      box.scale.x = 1 + Math.sin(t * 3.7) * 0.25
      p.group.rotation.z = Math.sin(t * 1.85) * 0.06
      tune(dt, () => ctx.sound('accordion', near(g, 45)))
    })
  }),
  P('vultures', 'Vultures over a skeleton', ['desert', 'wasteland'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.box, '#f3eede', [0, 0.25, 0], [0.16, 0.16, 2.4]), part(GEO.box, '#f3eede', [0, 0.45, -1.5], [0.5, 0.4, 0.8]))
    for (const s of [-1, 1]) {
      g.add(part(GEO.cone4, '#f3eede', [s * 0.45, 0.75, -1.4], [0.12, 0.8, 0.12], [0, 0, -s * 0.9]))
      for (let i = 0; i < 5; i++) g.add(part(GEO.box, '#f3eede', [s * 0.4, 0.5, -0.6 + i * 0.4], [0.08, 0.9, 0.08], [0, 0, s * 0.5]))
    }
    const birds = Array.from({ length: 5 }, (_, i) => {
      const b = bird('#3b3040')
      b.group.scale.setScalar(2.2)
      g.add(b.group)
      return { b, r: 7 + i * 2.5, h: 12 + i * 2.5, ph: i * 1.3 }
    })
    g.position.set(off(side, 8), 0, ctx.z)
    return scenery('vultures', g, (_dt, t) => {
      for (const o of birds) {
        const a = t * 0.5 + o.ph
        o.b.group.position.set(Math.cos(a) * o.r, o.h, Math.sin(a) * o.r)
        o.b.group.rotation.set(0, -a + Math.PI, 0.3)
        o.b.wings.forEach((w, k) => (w.rotation.z = (k ? 1 : -1) * (0.15 + Math.sin(t * 1.5 + o.ph) * 0.1)))
      }
    })
  }),
  P('ostrich', 'Ostrich racing you', ['desert'], 2, (ctx) => {
    const g = new THREE.Group()
    g.add(part(GEO.ico1, '#3b3040', [0, 1.5, 0], [0.9, 0.8, 1.3]), part(GEO.ico, '#fdf4e6', [0, 1.6, 0.6], [0.6, 0.5, 0.5]))
    const neck = new THREE.Group()
    neck.position.set(0, 1.7, -0.5)
    neck.add(part(GEO.box, '#f2c0a0', [0, 0.55, -0.1], [0.12, 1.2, 0.12], [-0.15, 0, 0]), part(GEO.box, '#f2c0a0', [0, 1.2, -0.3], [0.2, 0.18, 0.3]), part(GEO.cone4, '#f5a487', [0, 1.18, -0.55], [0.12, 0.26, 0.08], [-Math.PI / 2, 0, 0]))
    const legs = [-1, 1].map((s) => leg('#f2c0a0', s * 0.2, 1.2, 0, 0.1, 1.2))
    g.add(neck, ...legs)
    g.position.set(off(1, 2.4), 0, -35)
    return mover('ostrich', g, -ctx.speed * 0.93, (_dt, t) => {
      legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 13 + i * Math.PI) * 0.9))
      g.position.y = Math.abs(Math.sin(t * 13)) * 0.1
      neck.rotation.x = Math.sin(t * 13) * 0.1
      neck.rotation.y = g.position.z > -12 && g.position.z < 4 ? -0.9 : 0
      return t < 80
    })
  }, { z: -35 }),
  P('mariachi', 'Mariachi trio', ['desert'], 2, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.cyl8, '#5fae7a', [3, 3, 0], [1.3, 6, 1.3]))
    for (const s of [-1, 1]) g.add(part(GEO.cyl8, '#5fae7a', [3 + s * 1.3, 3, 0], [0.7, 0.7, 0.7], [0, 0, Math.PI / 2]), part(GEO.cyl8, '#5fae7a', [3 + s * 1.7, 4, 0], [0.7, 2.4, 0.7]))
    const trio = [0, 1, 2].map((i) => {
      const p = person()
      p.group.add(part(GEO.cyl8, '#ffd97a', [0, 1.86, 0], [1.1, 0.06, 1.1]), part(GEO.cone, '#ffd97a', [0, 2.05, 0], [0.45, 0.45, 0.45]), part(GEO.box, '#2b2838', [0, 1.16, 0], [0.5, 0.68, 0.3]))
      if (i === 1) p.group.add(part(GEO.cone, '#ffd97a', [0.1, 1.5, -0.5], [0.3, 0.7, 0.3], [Math.PI / 2, 0, 0]))
      else p.group.add(part(GEO.box, '#e0a060', [0, 1.05, -0.24], [0.5, 0.36, 0.12], [0, 0, 0.5]), part(GEO.box, '#8a5a4a', [0.4, 1.3, -0.24], [0.6, 0.07, 0.06], [0, 0, 0.5]))
      p.arms[0].rotation.set(-1.2, 0, 2.6)
      p.arms[1].rotation.set(-1.2, 0, -2.6)
      p.group.position.set(0, 0, (i - 1) * 1.2)
      p.group.rotation.y = Math.PI / 2
      g.add(p.group)
      return p
    })
    g.scale.x = side
    g.position.set(off(side, 3.5), 0, ctx.z)
    // The trio bob along to their tune, which runs at about 109 beats a minute.
    const BEAT = Math.PI * (109 / 60)
    return scenery('mariachi', g, (_dt, t) => {
      trio.forEach((p, i) => (p.group.position.y = Math.abs(Math.sin(t * BEAT + i * 0.6)) * 0.07))
      // Heard down the road, louder as the bike rolls by and fading away behind.
      const v = near(g, 120)
      if (v > 0) ctx.sound('mariachi', v * v * 0.9, panOf(g))
    })
  }),
  P('mirage', 'Mirage oasis', ['desert'], 2.5, (ctx) => {
    const g = new THREE.Group()
    const mats: THREE.MeshBasicMaterial[] = []
    const add = (geo: THREE.BufferGeometry, color: string, p: [number, number, number], s: [number, number, number], r: [number, number, number] = [0, 0, 0]) => {
      const mat = glow(color, 0.8)
      mats.push(mat)
      const m = new THREE.Mesh(geo, mat)
      m.position.set(...p)
      m.scale.set(...s)
      m.rotation.set(...r)
      g.add(m)
    }
    add(GEO.cyl8, '#7fd0ff', [0, 0.1, 0], [22, 0.1, 14])
    for (let i = 0; i < 6; i++) {
      const x = rnd(-12, 12)
      const z = rnd(-8, 8)
      const h = rnd(6, 10)
      add(GEO.cyl, '#c79a70', [x, h / 2, z], [0.6, h, 0.6], [0.1, 0, rnd(-0.2, 0.2)])
      for (let k = 0; k < 5; k++) add(GEO.cone4, '#6fcf8a', [x + Math.cos(k * 1.26) * 1.6, h, z + Math.sin(k * 1.26) * 1.6], [0.8, 4, 1.6], [Math.sin(k * 1.26) * 1.2, 0, -Math.cos(k * 1.26) * 1.2])
    }
    add(GEO.cone4, '#fdf4e6', [6, 2, 3], [5, 4, 5], [0, Math.PI / 4, 0])
    g.position.set(off(either(), 20), 2.5, ctx.z - 60)
    return scenery('mirage', g, (_dt, t) => {
      // Shimmers in the heat, and thins to nothing the nearer it comes.
      const there = Math.max(0, Math.min(1, (-g.position.z - 70) / 140))
      mats.forEach((m, i) => (m.opacity = there * (0.7 + Math.sin(t * 5 + i) * 0.12)))
      g.scale.y = 1 + Math.sin(t * 3) * 0.03
      g.visible = there > 0.01
    })
  }),
  P('goats', 'Mountain goats', ['ridge'], 3.5, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.dodeca, '#a9a6cc', [0, 1.5, 0], [6, 4.4, 5]), part(GEO.dodeca, '#b9b4d6', [2, 3.6, -1], [3, 3, 3]))
    const list = [[-1, 3.6, 0.5], [2, 5, -1], [-2.4, 2.2, -1.4]].map(([x, y, z], i) => {
      const b = beast('#f7f3fb', 0.34, 0.42, 0.9, 0.5, { head: [0.2, 0.24, 0.36], legW: 0.08 })
      for (const s of [-1, 1]) b.head.add(part(GEO.cone4, '#6b6484', [s * 0.07, 0.24, 0.02], [0.05, 0.34, 0.05], [0.5, 0, 0]))
      b.head.add(part(GEO.box, '#f7f3fb', [0, -0.2, -0.26], [0.06, 0.2, 0.06]))
      b.group.position.set(x, y, z)
      b.group.rotation.y = rnd(0, TAU)
      g.add(b.group)
      return { b, y, ph: i * 2 }
    })
    g.position.set(off(side, 1.5), 0, ctx.z)
    return scenery('goats', g, (_dt, t) => {
      list.forEach((o, i) => {
        o.b.head.rotation.x = i === 2 ? 0.7 + Math.sin(t * 5) * 0.1 : Math.sin(t * 0.8 + o.ph) * 0.2
        o.b.group.position.y = o.y + (i === 1 ? Math.max(0, Math.sin(t * 2.2)) * 0.5 : 0)
      })
    })
  }),
  P('eagle', 'Eagle with a fish', ['ridge', 'lake', 'bridge'], 2.5, (ctx) => {
    const b = bird('#6a4a3a')
    const g = b.group
    g.add(part(GEO.ico, '#fdf4e6', [0, 0.03, -0.38], [0.2, 0.2, 0.24]), part(GEO.cone4, '#ffd97a', [0, 0, -0.56], [0.08, 0.16, 0.06], [-Math.PI / 2, 0, 0]), part(GEO.box, '#fdf4e6', [0, 0, 0.42], [0.3, 0.03, 0.2]))
    g.add(part(GEO.dodeca, '#8fb4d0', [0, -0.22, 0], [0.08, 0.12, 0.44]))
    g.scale.setScalar(3.4)
    const dir = either()
    g.position.set(ROAD_X - dir * 70, 16, -Math.max(40, ctx.speed * 5))
    g.rotation.y = (-dir * Math.PI) / 2
    ctx.sound('eagle', 0.35)
    let again = false
    return mover('eagle', g, 0, (dt, t) => {
      g.position.x += dir * 15 * dt
      // Once more as it sweeps low over the road.
      if (!again && dir * (g.position.x - ROAD_X) > -4) {
        again = true
        ctx.sound('eagle', 0.6)
      }
      const u = (g.position.x - ROAD_X) / 70
      g.position.y = 4.5 + u * u * 12
      b.wings.forEach((w, k) => (w.rotation.z = (k ? 1 : -1) * Math.sin(t * 5) * 0.6))
      return Math.abs(g.position.x - ROAD_X) < 90
    })
  }),
  P('cablecar', 'Cable car', ['ridge'], 3, (ctx) => {
    const g = new THREE.Group()
    const Y = 21
    const tilt = 0.12 * either()
    const z = ctx.z
    // The line runs out each way until the valley wall comes up to meet it; a station sits at each end.
    const reach = (s: number) => {
      let x = 20
      while (x < 160) {
        const next = x + 1
        const wx = ROAD_X + s * next * Math.cos(tilt)
        const wy = Y + s * next * Math.sin(tilt)
        // The ridge's walls without their bumps, for when the ground there is not built yet.
        const wall = -24 + Math.max(0, next - ROAD_HALF - 40) * 1.3
        if (Math.max(ctx.ground(wx, z), wall) > wy - 9) break
        x = next
      }
      return x
    }
    const ends = [reach(-1), reach(1)]
    const [x0, x1] = [-ends[0], ends[1]]
    g.add(part(GEO.box, '#3b3560', [(x0 + x1) / 2, 0, 0], [x1 - x0, 0.12, 0.12]))
    for (const x of [x0, x1]) {
      // Station: a hall hanging off the cable end, its floor down on the slope.
      const wy = Y + x * Math.sin(tilt)
      const floor = Math.max(ctx.ground(ROAD_X + x * Math.cos(tilt), z), -24 + Math.max(0, Math.abs(x) - ROAD_HALF - 40) * 1.3) - 2
      const h = wy + 3 - floor
      const st = new THREE.Group()
      st.position.x = x + Math.sign(x) * 3
      st.rotation.z = -tilt
      st.add(part(GEO.box, '#e8e4f0', [0, 3 - h / 2, 0], [8, h, 7]), part(GEO.box, '#d9455f', [0, 3.4, 0], [9, 0.8, 8]), part(GEO.box, '#3b3560', [-Math.sign(x) * 4.05, -3.6, 0], [0.1, 3.2, 3.4]))
      g.add(st)
    }
    for (const x of [x0 * 0.5, x1 * 0.5]) g.add(part(GEO.box, '#8f8aa8', [x, -30, 0], [1.4, 60, 1.4]), part(GEO.box, '#8f8aa8', [x, 0.4, 0], [3, 0.8, 3]))
    const car = new THREE.Group()
    car.add(part(GEO.box, '#4a4468', [0, -1.2, 0], [0.12, 2.4, 0.12]), part(GEO.box, pick(['#f0627e', '#ffd97a']), [0, -3.6, 0], [3, 2.6, 2.2]), part(GEO.box, '#dfe8ff', [0, -3.2, 0], [3.04, 1, 2.24]))
    g.add(car)
    g.position.set(ROAD_X, Y, z)
    g.rotation.z = tilt
    // Into the station, a pause for passengers, and back out: gentle on the start and the stop.
    const from = x0 + 2.5
    const to = x1 - 2.5
    const RIDE = (to - from) / 7
    const WAIT = 5
    const start = Math.random() * 2 * (RIDE + WAIT)
    let swing = 0
    return scenery('cablecar', g, (dt, t) => {
      const c = (t + start) % (2 * (RIDE + WAIT))
      const leg = c % (RIDE + WAIT)
      const f = Math.min(1, leg / RIDE)
      const eased = f * f * (3 - 2 * f)
      const u = c < RIDE + WAIT ? eased : 1 - eased
      car.position.x = from + (to - from) * u
      // The cabin swings back as it pulls away and settles at the stations.
      const pull = f < 1 ? Math.sin(f * Math.PI * 2) * 0.05 * (c < RIDE + WAIT ? 1 : -1) : 0
      swing += (pull - swing) * Math.min(1, dt * 3)
      car.rotation.z = -tilt + swing + Math.sin(t * 1.2) * 0.02
    })
  }),
  P('yeti', 'Yeti', ['snow', 'ridge'], 0.5, (ctx) => {
    const g = new THREE.Group()
    const C = '#f3f1fa'
    g.add(part(GEO.dodeca, C, [0, 2.2, 0], [2.2, 2.8, 1.7]), part(GEO.ico1, C, [0, 3.9, -0.1], [1.3, 1.3, 1.2]), part(GEO.box, '#8fb0d8', [0, 3.85, -0.6], [0.8, 0.6, 0.2]))
    for (const s of [-1, 1]) g.add(part(GEO.box, '#1c2540', [s * 0.2, 3.95, -0.71], [0.12, 0.12, 0.04]), part(GEO.box, C, [s * 0.55, 0.5, 0], [0.7, 1.1, 0.8]))
    g.add(part(GEO.box, '#fdf4e6', [0, 3.65, -0.72], [0.4, 0.1, 0.03]))
    const arms = [-1, 1].map((s) => {
      const a = new THREE.Group()
      a.position.set(s * 1.25, 3, 0)
      a.add(part(GEO.box, C, [0, 1, 0], [0.6, 2.2, 0.6]))
      a.rotation.z = -s * 2.6
      g.add(a)
      return a
    })
    const side = either()
    g.position.set(off(side, 11), 0, ctx.z)
    g.rotation.y = side * 2.2
    return scenery('yeti', g, (_dt, t) => {
      // A big, friendly wave.
      arms[0].rotation.z = 0.5 + Math.sin(t * 5) * 0.4
      g.position.y = Math.abs(Math.sin(t * 2.5)) * 0.1
    })
  }),
  P('snowmobile', 'Snowmobile', ['snow'], 3, (ctx) => {
    const g = new THREE.Group()
    const c = pick(['#f0627e', '#ffd97a', '#3b7bd0'])
    g.add(part(GEO.box, c, [0, 0.6, -0.3], [0.9, 0.5, 1.8]), part(GEO.box, '#3b3560', [0, 0.3, 0.6], [0.6, 0.4, 1.8]), part(GEO.box, '#3b3560', [0, 0.85, 0.7], [0.5, 0.16, 1]), part(GEO.box, '#dfe8ff', [0, 1.05, -0.8], [0.7, 0.5, 0.06], [0.5, 0, 0]))
    for (const s of [-1, 1]) g.add(part(GEO.box, '#dcd9ee', [s * 0.55, 0.08, -1], [0.16, 0.06, 1.5]))
    const p = person()
    p.group.position.set(0, 0.45, 0.6)
    p.group.rotation.x = -0.3
    p.arms[0].rotation.set(-1.5, 0, 2.9)
    p.arms[1].rotation.set(-1.5, 0, -2.9)
    g.add(p.group)
    const plume = [0, 1, 2].map((i) => {
      const m = puff('#ffffff', 0, 0.5 + i * 0.4, 2.2 + i * 1.3, 1 + i * 0.6)
      g.add(m)
      return m
    })
    g.position.set(off(1, 4), 0, 30)
    ctx.sound('motorbike', 0.6)
    return mover('snowmobile', g, -ctx.speed - 6, (_dt, t) => {
      g.position.y = Math.abs(Math.sin(t * 5)) * 0.12
      g.rotation.x = Math.sin(t * 5) * 0.05
      plume.forEach((m, i) => m.scale.setScalar(1 + i * 0.6 + Math.sin(t * 12 + i) * 0.3))
    }, true)
  }, { z: -60 }),
  P('santa', "Santa's sleigh", ['snow'], 0.7, (ctx) => {
    const g = new THREE.Group()
    for (let i = 0; i < 6; i++) {
      const r = beast('#a8876a', 0.4, 0.5, 1.1, 0.6, { neck: 0.3, head: [0.24, 0.24, 0.4], legW: 0.08 })
      r.group.position.set((i % 2) * 1.2 - 0.6, 0, -4 - Math.floor(i / 2) * 2.2)
      if (i >= 4) r.head.add(lit(GEO.ico, '#ff3b4f', 0, 0, -0.45, 0.14))
      r.legs.forEach((l, k) => (l.rotation.x = k % 2 ? 0.8 : -0.8))
      g.add(r.group)
    }
    g.add(part(GEO.box, '#d9455f', [0, 0.7, 0.6], [1.8, 1, 3]), part(GEO.box, '#d9455f', [0, 1.4, 1.9], [1.8, 1.2, 0.3]), part(GEO.box, '#ffd97a', [0, 0.1, 0.6], [2, 0.1, 3.6]), part(GEO.ico1, '#8a5a4a', [0, 1.8, 1.2], [1.5, 1.6, 1.4]))
    g.add(part(GEO.box, '#d9455f', [0, 1.6, 0], [0.8, 0.9, 0.6]), part(GEO.ico1, '#ffd2b8', [0, 2.3, 0], [0.44, 0.44, 0.44]), part(GEO.cone, '#d9455f', [0, 2.7, 0.05], [0.44, 0.6, 0.44]), part(GEO.ico, '#ffffff', [0, 2.12, -0.2], [0.4, 0.34, 0.2]))
    g.add(part(GEO.box, '#8a5a4a', [0, 1, -4], [0.04, 0.04, 8]))
    g.scale.setScalar(2.2)
    const dir = either()
    g.position.set(-dir * 260, 60, ctx.z - 40)
    g.rotation.y = -dir * 1.25
    const bells = pulse(1.7)
    return mover('santa', g, -ctx.speed * 0.6, (dt, t) => {
      g.position.x += dir * 22 * dt
      g.position.y = 62 + Math.sin(t * 0.8) * 8
      g.rotation.x = Math.cos(t * 0.8) * 0.12
      bells(dt, () => ctx.sound('sleigh', 0.8))
      return Math.abs(g.position.x) < 400
    })
  }),
  P('frogs', 'Frog choir', ['swamp'], 4, (ctx) => {
    const frog = (s: number): Legged & { throat: THREE.Mesh } => {
      const group = new THREE.Group()
      const C = pick(['#6fbf5a', '#8fd06a', '#5fa84a'])
      group.add(part(GEO.ico1, C, [0, 0.16, 0], [0.34, 0.26, 0.4]))
      const head = new THREE.Group()
      head.position.set(0, 0.24, -0.16)
      head.add(part(GEO.ico, C, [0, 0, 0], [0.3, 0.2, 0.26]))
      for (const k of [-1, 1]) head.add(part(GEO.ico, '#ffe14f', [k * 0.1, 0.1, -0.02], [0.09, 0.09, 0.09]))
      const throat = part(GEO.ico1, '#eaf5c0', [0, 0.12, -0.26], [0.2, 0.2, 0.2])
      const legs = [-1, 1].flatMap((k) => [leg(C, k * 0.14, 0.1, -0.1, 0.06, 0.1), leg(C, k * 0.2, 0.12, 0.12, 0.1, 0.12)])
      group.add(head, throat, ...legs)
      group.scale.setScalar(s)
      return { group, legs, head, throat }
    }
    const g = new THREE.Group()
    const side = either()
    const choir = Array.from({ length: 6 }, (_, i) => {
      const f = frog(rnd(1, 1.6))
      f.group.position.set(rnd(-1.5, 1.5), 0, i * 1.1)
      f.group.rotation.y = side * (Math.PI / 2) + rnd(-0.5, 0.5)
      g.add(f.group)
      return { f, ph: i * 0.37 }
    })
    g.position.set(off(side, 2.4), 0, ctx.z)
    const croak = pulse(0.33)
    const actors: Actor[] = [scenery('frogs', g, (dt, t) => {
      choir.forEach((o) => o.f.throat.scale.setScalar(0.2 + Math.max(0, Math.sin(t * 6 + o.ph * 9)) * 0.22))
      croak(dt, () => ctx.sound('croak', near(g, 35) * rnd(0.25, 0.6), panOf(g)))
    })]
    // And now and then, a very large one hops across the road.
    if (Math.random() < 0.4) actors.push(crossing('frogs', [frog(5)], 4.5, -Math.max(35, ctx.speed * 5), 1.6, 1))
    return actors
  }),
  P('aliens', 'Aliens playing football', ['moon'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    const team = Array.from({ length: 4 }, (_, i) => {
      const a = new THREE.Group()
      const G = '#8fe08a'
      a.add(part(GEO.box, G, [0, 0.5, 0], [0.34, 0.5, 0.24]), part(GEO.ico1, G, [0, 1.05, 0], [0.56, 0.6, 0.5]), part(GEO.box, G, [0, 1.45, 0], [0.03, 0.26, 0.03]), part(GEO.ico, '#ffd97a', [0, 1.6, 0], [0.1, 0.1, 0.1]))
      for (const s of [-1, 1]) a.add(part(GEO.box, G, [s * 0.1, 0.13, 0], [0.1, 0.26, 0.1]), part(GEO.ico, '#16122a', [s * 0.12, 1.08, -0.2], [0.14, 0.2, 0.08]))
      a.position.set(Math.cos((i * Math.PI) / 2) * 5, 0, Math.sin((i * Math.PI) / 2) * 5)
      g.add(a)
      return a
    })
    const ball = lit(GEO.ico1, '#ff8ad0', 0, 0, 0, 0.7)
    g.add(ball)
    for (const s of [-1, 1]) g.add(part(GEO.box, '#dcd9ee', [0, 1.5, s * 9], [4, 0.12, 0.12]), part(GEO.box, '#dcd9ee', [-2, 0.75, s * 9], [0.12, 1.5, 0.12]), part(GEO.box, '#dcd9ee', [2, 0.75, s * 9], [0.12, 1.5, 0.12]))
    g.position.set(off(side, 10), 0, ctx.z)
    return scenery('aliens', g, (_dt, t) => {
      // Low gravity: long, lazy passes round the circle.
      const k = t / 2.4
      const from = team[Math.floor(k) % 4].position
      const to = team[(Math.floor(k) + 1) % 4].position
      const f = k % 1
      ball.position.lerpVectors(from, to, f).setY(0.4 + Math.sin(f * Math.PI) * 7)
      team.forEach((a, i) => {
        a.position.y = Math.max(0, Math.sin(t * 1.3 + i * 1.6)) * 1.6
        a.lookAt(g.localToWorld(ball.position.clone().setY(a.position.y)))
        a.rotateY(Math.PI)
      })
    })
  }),
  P('rovers', 'Moon buggy race', ['moon'], 3, (ctx) => {
    const buggy = (color: string) => {
      const g = new THREE.Group()
      g.add(part(GEO.box, '#c9cde0', [0, 0.8, 0], [1.6, 0.3, 2.8]), part(GEO.box, color, [0, 1.1, 0.4], [1.2, 0.5, 0.8]), part(GEO.cyl8, '#ffd97a', [0.5, 2, -1], [1, 0.1, 1], [0.6, 0, 0]), part(GEO.box, '#6b6484', [0.5, 1.4, -1], [0.06, 1.2, 0.06]))
      for (const s of [-1, 1]) for (const z of [-1, 1]) g.add(wheel(s * 1, 0.5, z, 1, 0.4, '#6b6484'))
      g.add(part(GEO.box, '#f7f3fb', [0, 1.5, 0.3], [0.5, 0.7, 0.4]), part(GEO.ico1, '#f7f3fb', [0, 2.1, 0.3], [0.5, 0.5, 0.5]), part(GEO.box, '#ffd97a', [0, 2.1, 0.06], [0.3, 0.2, 0.06]))
      return g
    }
    const side = either()
    return ['#f0627e', '#6f86e8'].map((color, i) => {
      const g = buggy(color)
      g.position.set(off(side, 6 + i * 4), 0, 30 + i * 14)
      const dust = [0, 1, 2].map((k) => {
        const m = puff('#b8b8c4', 0, 0.5 + k * 0.5, 2 + k * 1.5, 1 + k * 0.7)
        g.add(m)
        return m
      })
      return mover('rovers', g, -ctx.speed - 5 - i, (_dt, t) => {
        // Every bump sends it a long way up.
        g.position.y = Math.max(0, Math.sin(t * 1.5 + i * 2)) * 1.8
        g.rotation.x = Math.cos(t * 1.5 + i * 2) * 0.18
        dust.forEach((m, k) => m.scale.setScalar(1 + k * 0.7 + Math.sin(t * 8 + k) * 0.2))
      })
    })
  }, { z: -60 }),
  P('twoheads', 'Two-headed cow', ['wasteland'], 2.5, (ctx) => {
    const b = beast('#fdf4e6', 0.8, 0.85, 1.9, 0.75, { head: [0.01, 0.01, 0.01], legW: 0.17 })
    b.group.add(part(GEO.box, '#4a4468', [0.1, 1.3, 0.3], [0.82, 0.5, 0.7]), part(GEO.box, '#8fe08a', [-0.2, 1.4, -0.5], [0.5, 0.4, 0.4]), part(GEO.ico, '#f08aa0', [0, 0.62, 0.5], [0.4, 0.3, 0.4]))
    const heads = [-1, 1].map((s) => {
      const h = new THREE.Group()
      h.position.set(s * 0.3, 1.5, -1)
      h.add(part(GEO.box, '#fdf4e6', [0, 0, -0.3], [0.42, 0.44, 0.7]), part(GEO.box, '#f08aa0', [0, -0.08, -0.68], [0.36, 0.26, 0.12]))
      for (const k of [-1, 1]) h.add(part(GEO.cone4, '#eadfc6', [k * 0.2, 0.3, -0.05], [0.08, 0.26, 0.08], [0, 0, -k * 0.5]))
      b.group.add(h)
      return h
    })
    const side = either()
    const g = b.group
    g.position.set(off(side, 4.5), 0, ctx.z)
    g.rotation.y = side * 1.9
    let mooed = false
    return scenery('twoheads', g, (_dt, t) => {
      // One head grazes while the other keeps watch; then they swap.
      heads.forEach((h, i) => {
        const graze = Math.sin(t * 0.5 + i * Math.PI) > 0
        h.rotation.x += ((graze ? -1 : 0.1) - h.rotation.x) * 0.05
        h.rotation.y = graze ? 0 : Math.sin(t * 1.2) * 0.5
      })
      if (!mooed && g.position.z > -30) {
        mooed = true
        ctx.sound('moo')
        ctx.sound('moo', 0.6)
      }
    })
  }),
  P('barrelfire', 'Survivors round a fire', ['wasteland'], 3, (ctx) => {
    const g = new THREE.Group()
    const side = either()
    g.add(part(GEO.cyl8, '#8a4a3a', [0, 0.6, 0], [0.9, 1.2, 0.9]))
    const flames = [0, 1, 2].map((i) => {
      const m = lit(GEO.cone, ['#ffb347', '#ff7a3c', '#fff3a0'][i], (i - 1) * 0.15, 1.5, 0, 0.5)
      g.add(m)
      return m
    })
    const light = new THREE.PointLight('#ff9a4a', 50, 18, 1.7)
    light.position.y = 1.8
    g.add(light)
    for (let i = 0; i < 4; i++) {
      const a = i * 1.5 + 0.4
      const p = person()
      p.group.add(part(GEO.cone, pick(['#6b5a4a', '#5a5a66', '#7a6a4a']), [0, 1.3, 0], [0.9, 1.4, 0.7]))
      p.group.position.set(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5)
      p.group.rotation.y = Math.atan2(Math.cos(a), Math.sin(a))
      p.arms[0].rotation.set(-1.3, 0, 2.9)
      p.arms[1].rotation.set(-1.3, 0, -2.9)
      g.add(p.group)
    }
    g.position.set(off(side, 4), 0, ctx.z)
    return scenery('barrelfire', g, (_dt, t) => {
      flames.forEach((m, i) => m.scale.set(0.4, 0.8 + Math.sin(t * (11 + i * 4) + i) * 0.3, 0.4))
      light.intensity = 45 + Math.sin(t * 13) * 10
    })
  }),
  P('marshaller', 'Marshaller and follow-me car', ['airport'], 4, (ctx) => {
    const g = new THREE.Group()
    const p = person()
    p.group.add(part(GEO.box, '#e6ff4f', [0, 1.16, 0], [0.5, 0.68, 0.3]), part(GEO.box, '#3b3560', [0, 1.7, 0], [0.5, 0.1, 0.2]))
    const wands = p.arms.map((a) => {
      const w = lit(GEO.box, '#ff7a3c', 0, 0.95, 0, [0.07, 0.6, 0.07])
      a.add(w)
      return w
    })
    g.add(p.group)
    g.position.set(off(-ctx.side, 2.2), 0, ctx.z)
    g.rotation.y = Math.PI + -ctx.side * 0.5
    const car = boxCar('#ffd97a', 3.8)
    for (let i = 0; i < 6; i++) car.add(part(GEO.box, '#3b3560', [0, 0.62, -1.6 + i * 0.64], [1.82, 0.63, 0.3]))
    const s = sign('FOLLOW ME', 0, 2.5, 0.4, 0.7)
    const beacon = lit(GEO.box, '#ffb020', 0, 1.6, 0.2, [0.3, 0.2, 0.3])
    car.add(s.sprite, beacon)
    car.position.set(off(-ctx.side, 6), 0, ctx.z + 40)
    return [
      scenery('marshaller', g, (_dt, t) => {
        // Waves the rider on down the taxiway, wands crossing overhead.
        p.arms[0].rotation.z = 0.5 + Math.sin(t * 4) * 0.5
        p.arms[1].rotation.z = -0.5 - Math.sin(t * 4) * 0.5
        wands.forEach((w) => w.scale.setScalar(1))
      }),
      { ...mover('marshaller', car, -ctx.speed * 0.9, (_dt, t) => (beacon.visible = Math.sin(t * 9) > 0)), dispose: s.dispose },
    ]
  }),
]

