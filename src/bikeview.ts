import * as THREE from 'three'
import { bikeFront, foodModel, type BikeId } from './scene/cockpit'
import { GEO, flat, part } from './scene/lowpoly'

type V3 = [number, number, number]

const DARK = '#4a4468'
const SILVER = '#dcd9ee'
const CARBON = '#35304a'
const RED = '#f0627e'

/** Where things sit, in the cockpit's space: the handlebar at the origin, forward is -z. */
const GROUND = -1.0
const AXLE_Y = -0.66
const FRONT_Z = -0.13
const REAR_Z = 1.08
/** Height of the middle of a food on the turntable. */
export const FOOD_Y = -0.42
export const BIKE_MID_Z = (FRONT_Z + REAR_Z) / 2
const BB: V3 = [0, -0.73, 0.66]
const SEAT: V3 = [0, -0.2, 0.84]

interface Look {
  frame: string
  /** Tube radius, metres. */
  tube: number
  tyre: number
  rim?: string
  saddle: string
  post: string
}

const LOOKS: Record<BikeId, Look> = {
  hybrid: { frame: '#5fae9a', tube: 0.017, tyre: 0.027, saddle: '#a9714f', post: SILVER },
  randonneur: { frame: '#8f9fe0', tube: 0.021, tyre: 0.02, saddle: DARK, post: SILVER },
  carbon: { frame: CARBON, tube: 0.026, tyre: 0.018, rim: CARBON, saddle: '#1f1c2c', post: CARBON },
}

const UP = new THREE.Vector3(0, 1, 0)

/** A straight tube from a to b. */
function rod(a: V3, b: V3, radius: number, color: string, flatten = 1): THREE.Mesh {
  const from = new THREE.Vector3(...a)
  const to = new THREE.Vector3(...b)
  const mesh = new THREE.Mesh(GEO.cyl8, flat(color))
  mesh.position.copy(from).add(to).multiplyScalar(0.5)
  mesh.scale.set(radius * 2 * flatten, from.distanceTo(to), radius * 2)
  mesh.quaternion.setFromUnitVectors(UP, to.sub(from).normalize())
  return mesh
}

function wheel(g: THREE.Group, z: number, look: Look, withTyre: boolean) {
  const spin = new THREE.Group()
  spin.position.set(0, AXLE_Y, z)
  if (withTyre) {
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.34, look.tyre, 6, 28), flat(DARK))
    tyre.rotation.y = Math.PI / 2
    spin.add(tyre)
    if (look.rim) {
      const deep = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.045, 4, 28), flat(look.rim))
      deep.rotation.y = Math.PI / 2
      deep.scale.z = 0.35
      spin.add(deep)
    }
  }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.318, 0.011, 4, 28), flat(look.rim ?? SILVER))
  rim.rotation.y = Math.PI / 2
  spin.add(rim)
  spin.add(part(GEO.cyl8, SILVER, [0, 0, 0], [0.05, 0.1, 0.05], [0, 0, Math.PI / 2]))
  const reach = look.rim ? 0.25 : 0.315
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const side = i % 2 ? 0.03 : -0.03
    spin.add(rod([side, 0, 0], [0, Math.sin(a) * reach, Math.cos(a) * reach], 0.003, SILVER))
  }
  g.add(spin)
  return spin
}

/** An arc of mudguard over a wheel, from angle a to b (0 = straight back, quarter turn = top). */
function mudguard(g: THREE.Group, z: number, from: number, to: number, color: string) {
  const steps = 9
  for (let i = 0; i < steps; i++) {
    const a = from + ((to - from) * (i + 0.5)) / steps
    const r = 0.385
    g.add(part(GEO.box, color, [0, AXLE_Y + Math.sin(a) * r, z + Math.cos(a) * r], [0.07, 0.008, ((to - from) * r) / steps + 0.01], [Math.PI / 2 - a, 0, 0]))
  }
}

function bottle(g: THREE.Group, at: V3, lean: number, color: string) {
  g.add(part(GEO.cyl8, color, at, [0.07, 0.17, 0.07], [lean, 0, 0]))
  const up = new THREE.Vector3(0, 0.105, 0).applyEuler(new THREE.Euler(lean, 0, 0))
  g.add(part(GEO.cyl8, DARK, [at[0] + up.x, at[1] + up.y, at[2] + up.z], [0.04, 0.04, 0.04], [lean, 0, 0]))
}

/** The whole bike, built around the same front end the rider sees while riding. */
export function buildBike(id: BikeId): { group: THREE.Group; spin: THREE.Object3D[] } {
  const look = LOOKS[id]
  const g = new THREE.Group()
  const front = bikeFront(id)
  g.add(front.group)

  // The cockpit's top tube runs on behind the rider; pull the back of the bike in under the saddle.
  const { frame, tube } = look
  const flatten = id === 'carbon' ? 0.62 : 1
  const head: V3 = [0, -0.215, 0.125]
  g.add(rod([0, -0.19, 0.13], BB, tube * 1.15, frame, flatten))
  g.add(rod(BB, SEAT, tube, frame, flatten))
  for (const s of [-1, 1]) {
    g.add(rod([s * 0.03, head[1], head[2]], [s * 0.055, AXLE_Y, FRONT_Z], tube * 0.7, id === 'hybrid' ? SILVER : frame))
    g.add(rod([s * 0.02, SEAT[1] - 0.03, SEAT[2]], [s * 0.06, AXLE_Y, REAR_Z], tube * 0.55, frame))
    g.add(rod([s * 0.03, BB[1], BB[2]], [s * 0.06, AXLE_Y, REAR_Z], tube * 0.65, frame))
  }
  g.add(part(GEO.cyl8, frame, BB, [0.07, 0.09, 0.07], [0, 0, Math.PI / 2]))

  // Seat post and saddle.
  const top: V3 = [0, SEAT[1] + (id === 'hybrid' ? 0.1 : 0.17), SEAT[2] + (id === 'hybrid' ? 0.035 : 0.058)]
  g.add(rod(SEAT, top, id === 'carbon' ? 0.018 : 0.013, look.post, flatten))
  if (id === 'hybrid') {
    g.add(part(GEO.box, look.saddle, [0, top[1] + 0.03, top[2] + 0.03], [0.17, 0.05, 0.2]))
    g.add(part(GEO.box, look.saddle, [0, top[1] + 0.03, top[2] - 0.1], [0.07, 0.04, 0.12]))
    for (const s of [-1, 1]) g.add(part(GEO.cyl8, SILVER, [s * 0.05, top[1] - 0.012, top[2] + 0.07], [0.04, 0.05, 0.04]))
  } else {
    g.add(part(GEO.box, look.saddle, [0, top[1] + 0.018, top[2] + 0.04], [0.13, 0.03, 0.14]))
    g.add(part(GEO.box, look.saddle, [0, top[1] + 0.016, top[2] - 0.08], [0.045, 0.026, 0.13]))
  }

  // Wheels: the cockpit model already has the front tyre.
  const spin: THREE.Object3D[] = [wheel(g, FRONT_Z, look, false), wheel(g, REAR_Z, look, true)]

  // Drivetrain on the right-hand side.
  const cranks = new THREE.Group()
  cranks.position.set(...BB)
  const ring = id === 'hybrid' ? 0.17 : 0.2
  cranks.add(part(GEO.cyl8, id === 'carbon' ? CARBON : SILVER, [0.055, 0, 0], [ring, 0.008, ring], [0, 0, Math.PI / 2]))
  cranks.add(part(GEO.cyl8, DARK, [0.058, 0, 0], [ring * 0.55, 0.01, ring * 0.55], [0, 0, Math.PI / 2]))
  for (const s of [-1, 1]) {
    cranks.add(part(GEO.box, id === 'carbon' ? CARBON : SILVER, [s * 0.075, s * 0.085, 0], [0.014, 0.19, 0.03]))
    cranks.add(part(GEO.box, DARK, [s * 0.12, s * 0.17, 0], [0.085, 0.018, 0.06]))
  }
  cranks.rotation.x = 0.5
  g.add(cranks)
  spin.push(cranks)
  g.add(part(GEO.cyl8, SILVER, [0.045, AXLE_Y, REAR_Z], [0.1, 0.03, 0.1], [0, 0, Math.PI / 2]))
  for (const dy of [-1, 1]) {
    g.add(rod([0.055, BB[1] + (dy * ring) / 2, BB[2]], [0.05, AXLE_Y + dy * 0.045, REAR_Z], 0.005, DARK))
  }
  g.add(part(GEO.box, DARK, [0.055, AXLE_Y - 0.08, REAR_Z - 0.01], [0.012, 0.11, 0.03], [0.3, 0, 0]))

  // The computer on its mount.
  const computer = new THREE.Group()
  computer.position.set(...front.computer)
  computer.rotation.x = front.tilt - Math.PI / 2
  const size: V3 = id === 'hybrid' ? [0.07, 0.016, 0.05] : id === 'carbon' ? [0.062, 0.016, 0.105] : [0.055, 0.016, 0.09]
  computer.add(part(GEO.box, '#2b2838', [0, 0, 0], size))
  computer.add(part(GEO.box, id === 'hybrid' ? '#c9d6c0' : '#8fd0f0', [0, 0.009, 0], [size[0] * 0.84, 0.002, size[2] * 0.8]))
  g.add(computer)

  if (id === 'hybrid') {
    // Mudguards, a kickstand, a rack with a reflector.
    mudguard(g, FRONT_Z, 0.2, 2.2, SILVER)
    mudguard(g, REAR_Z, -0.15, 2.3, SILVER)
    g.add(rod([-0.05, BB[1] - 0.02, BB[2] + 0.1], [-0.2, GROUND - 0.03, BB[2] + 0.3], 0.009, SILVER))
    g.add(part(GEO.box, DARK, [0, AXLE_Y + 0.42, REAR_Z + 0.02], [0.15, 0.012, 0.36]))
    for (const s of [-1, 1]) g.add(rod([s * 0.07, AXLE_Y + 0.42, REAR_Z + 0.12], [s * 0.065, AXLE_Y, REAR_Z], 0.006, DARK))
    g.add(part(GEO.box, RED, [0, AXLE_Y + 0.4, REAR_Z + 0.21], [0.07, 0.04, 0.012], [0, 0, 0], '#a02038'))
  } else if (id === 'randonneur') {
    // A saddle bag for the long nights, a frame bag and two bottles.
    g.add(part(GEO.cyl8, '#f5a487', [0, top[1] - 0.06, top[2] + 0.2], [0.13, 0.34, 0.13], [1.35, 0, 0]))
    g.add(part(GEO.cyl8, '#e08a6e', [0, top[1] - 0.022, top[2] + 0.365], [0.11, 0.02, 0.11], [1.35, 0, 0]))
    g.add(part(GEO.box, '#fdf4e6', [0, top[1] - 0.03, top[2] + 0.1], [0.14, 0.02, 0.03]))
    g.add(part(GEO.box, '#f5a487', [0, -0.25, 0.47], [0.05, 0.1, 0.5], [0.09, 0, 0]))
    bottle(g, [0, -0.5, 0.36], -0.83, '#fdf4e6')
    bottle(g, [0, -0.5, 0.7], 0.33, '#ffd97a')
    g.add(part(GEO.box, RED, [0, top[1] - 0.075, top[2] + 0.375], [0.05, 0.03, 0.012], [0, 0, 0], '#a02038'))
  } else {
    // An aero bottle and a red flash on the down tube and seat stays.
    bottle(g, [0, -0.5, 0.36], -0.83, RED)
    g.add(rod([0.019, -0.3, 0.25], [0.019, -0.6, 0.45], 0.012, RED, 0.2))
    g.add(rod([-0.019, -0.3, 0.25], [-0.019, -0.6, 0.45], 0.012, RED, 0.2))
    g.add(part(GEO.box, RED, [0, top[1] - 0.04, top[2] + 0.02], [0.02, 0.05, 0.008]))
  }
  return { group: g, spin }
}

/** A food many times life size, centred a little above the turntable and tipped towards the viewer. */
export function foodFigure(id: string): THREE.Group {
  const group = new THREE.Group()
  const food = foodModel(id)
  food.geometry.computeBoundingBox()
  const size = food.geometry.boundingBox!.getSize(new THREE.Vector3())
  const centre = food.geometry.boundingBox!.getCenter(new THREE.Vector3())
  food.scale.setScalar(0.95 / Math.max(size.x, size.y, size.z, food.userData.extent ?? 0))
  food.position.copy(centre).multiplyScalar(-food.scale.x)
  const tilt = new THREE.Group()
  tilt.add(food)
  tilt.rotation.set(0.35, 0, 0.3)
  tilt.position.y = FOOD_Y
  group.add(tilt)
  return group
}

/** Lights that suit the models, the same on the turntable and in the icons. */
export function studioLights(scene: THREE.Scene) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#c9b8e0', 1.9))
  const sun = new THREE.DirectionalLight('#fff3d6', 2.2)
  sun.position.set(2.5, 4, 3)
  scene.add(sun)
}

interface Model {
  group: THREE.Group
  spin: THREE.Object3D[]
}

/** A small turntable: one bike or food at a time, slowly rotating, with its wheels turning. */
export class BikeView {
  readonly canvas = document.createElement('canvas')
  private renderer: THREE.WebGLRenderer | null = null
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1.6, 0.1, 30)
  private turntable = new THREE.Group()
  private models = new Map<string, Model>()
  private current: Model | null = null
  private floor: THREE.Mesh
  private frame = 0
  private last = 0
  /** Extra turn from dragging, and how fast it turns on its own. */
  private drag: { x: number; angle: number } | null = null

  constructor() {
    this.canvas.className = 'bike-view'
    studioLights(this.scene)
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.15, 40), new THREE.MeshBasicMaterial({ color: '#e9e0f4' }))
    floor.rotation.x = -Math.PI / 2
    floor.position.y = GROUND - 0.005
    this.turntable.add(floor)
    this.floor = floor
    this.turntable.rotation.y = -0.9
    this.scene.add(this.turntable)
    this.camera.position.set(0, 0.1, 3.45)
    this.camera.lookAt(0, -0.5, 0)

    this.canvas.addEventListener('pointerdown', (e) => {
      this.drag = { x: e.clientX, angle: this.turntable.rotation.y }
      this.canvas.setPointerCapture(e.pointerId)
    })
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.drag) this.turntable.rotation.y = this.drag.angle + (e.clientX - this.drag.x) * 0.012
    })
    const release = () => (this.drag = null)
    this.canvas.addEventListener('pointerup', release)
    this.canvas.addEventListener('pointercancel', release)
  }

  show(id: BikeId) {
    this.set(`bike:${id}`, () => {
      const bike = buildBike(id)
      // Centre the wheelbase on the turntable.
      bike.group.position.z = -(FRONT_Z + REAR_Z) / 2
      return bike
    })
    this.floor.scale.setScalar(1)
    this.floor.visible = true
    // The tyre is a ring around the rim, so it reaches a little below the nominal ground.
    this.floor.position.y = AXLE_Y - 0.34 - LOOKS[id].tyre - 0.004
  }

  /** A food, many times life size, floating over the turntable. */
  showFood(id: string) {
    this.set(`food:${id}`, () => ({ group: foodFigure(id), spin: [] }))
    this.floor.scale.setScalar(0.62)
    this.floor.position.y = GROUND - 0.005
    this.floor.visible = id !== 'vihreakuula'
  }

  private set(key: string, build: () => Model) {
    let model = this.models.get(key)
    if (!model) this.models.set(key, (model = build()))
    if (this.current) this.turntable.remove(this.current.group)
    this.current = model
    this.turntable.add(model.group)
  }

  start() {
    if (this.frame) return
    try {
      this.renderer ??= new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true })
    } catch {
      this.canvas.hidden = true
      return
    }
    this.last = performance.now()
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const tick = (now: number) => {
      this.frame = requestAnimationFrame(tick)
      const dt = Math.min(0.1, (now - this.last) / 1000)
      this.last = now
      const { clientWidth: w, clientHeight: h } = this.canvas
      if (!w || !h) return
      const ratio = Math.min(2, devicePixelRatio)
      if (this.canvas.width !== Math.round(w * ratio) || this.canvas.height !== Math.round(h * ratio)) {
        this.renderer!.setPixelRatio(ratio)
        this.renderer!.setSize(w, h, false)
        this.camera.aspect = w / h
        this.camera.updateProjectionMatrix()
      }
      if (!this.drag && !still) {
        this.turntable.rotation.y += dt * 0.6
        for (const s of this.current?.spin ?? []) s.rotation.x -= dt * 2.2
      }
      this.renderer!.render(this.scene, this.camera)
    }
    this.frame = requestAnimationFrame(tick)
  }

  stop() {
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }
}
