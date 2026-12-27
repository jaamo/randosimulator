import * as THREE from 'three'
import { Builder, GEO, flat, hash2, part, sceneryMaterial } from './lowpoly'

type V3 = [number, number, number]

const DARK = '#4a4468'
const SILVER = '#dcd9ee'
const CREAM = '#fdf4e6'
const FRAME = '#8f9fe0'
const SKIN = '#ffd2b8'
const SLEEVE = '#6f86e8'
const TAPE = '#2b2838'

/** Centre of the handlebar in the rider's space. Everything on the bike hangs off this point. */
export const BAR: V3 = [0, 1.0, -0.55]
/** Height of the rider's eyes above the road: where the camera sits. */
const EYE = 1.3
const BELL_AT = new THREE.Vector3()

function tube(points: V3[], radius: number, color: string, segments = 28): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  return new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, 6), flat(color))
}

const mirror = (p: V3): V3 => [-p[0], p[1], p[2]]

/** Small low-poly models of each food, shown in the rider's hand. */
function buildFood(id: string): THREE.Mesh {
  const b = new Builder()
  switch (id) {
    case 'vesi':
      b.add(GEO.cyl8, '#bfe3ff', [0, 0, 0], [0.055, 0.13, 0.055])
      b.add(GEO.cyl8, '#8f9fe0', [0, 0.075, 0], [0.04, 0.025, 0.04])
      b.add(GEO.cyl8, CREAM, [0, 0.095, 0], [0.022, 0.025, 0.022])
      break
    case 'banaani':
      b.add(GEO.box, '#ffe27a', [0, 0, 0], [0.03, 0.03, 0.07])
      b.add(GEO.box, '#ffe27a', [0, 0.012, -0.055], [0.028, 0.028, 0.06], [0.45, 0, 0])
      b.add(GEO.box, '#ffe27a', [0, 0.012, 0.055], [0.028, 0.028, 0.06], [-0.45, 0, 0])
      b.add(GEO.box, '#a98a6a', [0, 0.035, -0.088], [0.014, 0.014, 0.02], [0.7, 0, 0])
      break
    case 'karkki':
      b.add(GEO.ico1, '#f08aa0', [0, 0, 0], [0.05, 0.045, 0.05])
      b.add(GEO.cone, CREAM, [0.04, 0, 0], [0.04, 0.04, 0.04], [0, 0, Math.PI / 2])
      b.add(GEO.cone, CREAM, [-0.04, 0, 0], [0.04, 0.04, 0.04], [0, 0, -Math.PI / 2])
      break
    case 'sipsit':
      // A tall tube of stacked crisps: red can, silver base, lid off, a few curved crisps on top.
      b.add(GEO.cyl8, '#e2485f', [0, 0, 0], [0.062, 0.16, 0.062])
      b.add(GEO.cyl8, '#dcd9ee', [0, -0.084, 0], [0.064, 0.01, 0.064])
      b.add(GEO.cyl8, '#dcd9ee', [0, 0.081, 0], [0.065, 0.006, 0.065])
      b.add(GEO.cyl8, '#ffd97a', [0, 0.012, 0], [0.0635, 0.05, 0.0635])
      b.add(GEO.cyl8, '#fdf4e6', [0, 0.012, 0], [0.064, 0.024, 0.064])
      b.add(GEO.cyl8, '#f6e2a0', [0, 0.088, 0], [0.052, 0.006, 0.044], [0.12, 0, 0])
      b.add(GEO.cyl8, '#f3d68a', [0.004, 0.097, 0.002], [0.052, 0.006, 0.044], [0.3, 0.4, 0.1])
      b.add(GEO.cyl8, '#f6e2a0', [0.012, 0.112, 0.004], [0.052, 0.006, 0.044], [0.75, 0.2, 0.35])
      break
    case 'energiajuoma':
      b.add(GEO.cyl8, '#7fd6c2', [0, 0, 0], [0.052, 0.125, 0.052])
      b.add(GEO.cyl8, '#3b3560', [0, 0.01, 0], [0.053, 0.04, 0.053])
      b.add(GEO.cyl8, '#ffd97a', [0, 0.01, 0], [0.054, 0.012, 0.054])
      b.add(GEO.cyl8, '#dcd9ee', [0, 0.066, 0], [0.046, 0.008, 0.046])
      break
    case 'bounty':
      b.add(GEO.box, '#f7f3fb', [0, 0, 0], [0.045, 0.022, 0.12])
      b.add(GEO.box, '#6fb1f0', [0, 0, 0.02], [0.047, 0.024, 0.045])
      b.add(GEO.box, '#8ed3a1', [0, 0, -0.035], [0.047, 0.024, 0.012])
      break
    case 'snickers':
      b.add(GEO.box, '#8a5a4a', [0, 0, 0], [0.045, 0.024, 0.125])
      b.add(GEO.box, '#6f86e8', [0, 0, 0], [0.047, 0.026, 0.06])
      b.add(GEO.box, '#f0627e', [0, 0, 0.036], [0.047, 0.026, 0.008])
      break
    case 'tupla':
      b.add(GEO.box, '#f0627e', [0, 0, 0], [0.06, 0.02, 0.12])
      b.add(GEO.box, '#ffe27a', [0, 0, 0], [0.062, 0.022, 0.05])
      b.add(GEO.box, '#8a5a4a', [0, 0, -0.062], [0.05, 0.016, 0.012])
      break
    case 'vaniljakastike':
      b.add(GEO.box, '#ffe9a8', [0, 0, 0], [0.06, 0.1, 0.06])
      b.add(GEO.prism, '#ffe9a8', [0, 0.058, 0], [0.069, 0.06, 0.035], [-Math.PI / 2, 0, 0])
      b.add(GEO.box, '#6fb1f0', [0, -0.015, 0], [0.062, 0.03, 0.062])
      break
    case 'roiskelappa':
      // A whole small pizza, 20 cm across: crust, sauce, cheese and a scatter of toppings.
      b.add(GEO.cyl8, '#f3d08a', [0, 0, 0], [0.2, 0.014, 0.2])
      b.add(GEO.cyl8, '#f0627e', [0, 0.006, 0], [0.172, 0.008, 0.172])
      b.add(GEO.cyl8, '#ffe9a8', [0, 0.009, 0], [0.156, 0.006, 0.156])
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + 0.3
        const r = i % 2 ? 0.05 : 0.028
        b.add(GEO.cyl8, '#d9455f', [Math.cos(a) * r, 0.014, Math.sin(a) * r], [0.03, 0.006, 0.03])
      }
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + 0.9
        b.add(GEO.box, '#8ed3a1', [Math.cos(a) * 0.058, 0.014, Math.sin(a) * 0.058], [0.012, 0.005, 0.02], [0, a, 0])
      }
      break
    default:
      b.add(GEO.ico1, '#7fd67f', [0, 0, 0], [0.06, 0.06, 0.06], [0, 0, 0], 0.1)
  }
  const mesh = b.build(sceneryMaterial)
  mesh.visible = false
  if (id === 'vihreakuula') makeEpic(mesh)
  return mesh
}

function glowTexture(draw: (c: CanvasRenderingContext2D, size: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  draw(canvas.getContext('2d')!, 256)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** Vihreä kuula is no ordinary sweet: it glows from within, with a halo and slowly turning rays behind it. */
function makeEpic(mesh: THREE.Mesh) {
  mesh.material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#12a843', emissiveIntensity: 0.9 })
  const sprite = (map: THREE.Texture, size: number, opacity: number) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity }))
    s.scale.setScalar(size)
    mesh.add(s)
    return s
  }
  const halo = sprite(
    glowTexture((c, n) => {
      const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2)
      g.addColorStop(0, 'rgba(210,255,190,1)')
      g.addColorStop(0.3, 'rgba(110,255,140,0.55)')
      g.addColorStop(1, 'rgba(60,255,120,0)')
      c.fillStyle = g
      c.fillRect(0, 0, n, n)
    }),
    0.2,
    0.9,
  )
  const rayMap = glowTexture((c, n) => {
    c.translate(n / 2, n / 2)
    for (let i = 0; i < 14; i++) {
      const long = i % 2 === 0
      const reach = (n / 2) * (long ? 1 : 0.68)
      const g = c.createLinearGradient(0, 0, reach, 0)
      g.addColorStop(0, 'rgba(255,255,200,0.95)')
      g.addColorStop(0.5, 'rgba(150,255,130,0.4)')
      g.addColorStop(1, 'rgba(90,255,120,0)')
      c.fillStyle = g
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(reach, -n * (long ? 0.035 : 0.022))
      c.lineTo(reach, n * (long ? 0.035 : 0.022))
      c.closePath()
      c.fill()
      c.rotate((Math.PI * 2) / 14)
    }
  })
  const rays = sprite(rayMap, 0.4, 0.8)
  const counter = sprite(rayMap, 0.3, 0.5)
  // The rays turn and the glow breathes whenever the kuula is on screen.
  rays.onBeforeRender = () => {
    const t = performance.now() / 1000
    rays.material.rotation = t * 0.35
    counter.material.rotation = -t * 0.55
    halo.scale.setScalar(0.2 + Math.sin(t * 2.4) * 0.025)
    rays.scale.setScalar(0.4 + Math.sin(t * 1.7) * 0.03)
  }
  mesh.userData.extent = 0.24
}

/** A hand, gloved or bare, fingers pointing forward (-z), origin at the wrist. `side` is -1 left, 1 right. */
function buildHand(side: number, gloved: boolean): THREE.Group {
  const hand = new THREE.Group()
  const GLOVE = gloved ? '#6f86e8' : SKIN
  const GLOVE_DARK = gloved ? '#5a70d0' : '#f6c3a7'
  // Back of the hand, padded knuckles, wrist cuff with a velcro strap.
  hand.add(part(GEO.box, GLOVE, [0, 0, -0.05], [0.086, 0.034, 0.076]))
  hand.add(part(GEO.box, GLOVE, [0, -0.001, -0.004], [0.07, 0.032, 0.03]))
  hand.add(part(GEO.box, GLOVE_DARK, [0, 0.002, 0.02], [0.064, 0.04, 0.03]))
  if (gloved) {
    hand.add(part(GEO.box, CREAM, [side * 0.01, 0.023, 0.02], [0.04, 0.006, 0.018]))
    hand.add(part(GEO.box, GLOVE_DARK, [0, 0.019, -0.05], [0.05, 0.006, 0.04]))
  }

  // Four fingers, each with a gloved first joint and a bare, curled fingertip.
  const lengths = [0.036, 0.042, 0.04, 0.032]
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.0215 * -side
    const finger = new THREE.Group()
    finger.position.set(x, 0.002, -0.088)
    finger.rotation.x = -0.85 - i * 0.06
    finger.add(part(GEO.box, GLOVE_DARK, [0, 0.012, -0.004], [0.02, 0.012, 0.016]))
    finger.add(part(GEO.box, GLOVE, [0, 0, -lengths[i] / 2], [0.0195, 0.024, lengths[i]]))
    const tip = new THREE.Group()
    tip.position.set(0, 0, -lengths[i])
    tip.rotation.x = -1.0
    tip.add(part(GEO.box, SKIN, [0, 0, -0.015], [0.0175, 0.02, 0.034]))
    tip.add(part(GEO.box, '#ffe4d4', [0, 0.0105, -0.024], [0.012, 0.002, 0.012]))
    finger.add(tip)
    hand.add(finger)
  }

  // Thumb, wrapping around the inside of the hood.
  const thumb = new THREE.Group()
  thumb.position.set(-side * 0.043, -0.008, -0.022)
  thumb.rotation.set(-0.35, side * 0.55, 0)
  thumb.add(part(GEO.box, GLOVE, [0, 0, -0.02], [0.026, 0.026, 0.044]))
  const thumbTip = new THREE.Group()
  thumbTip.position.set(0, 0, -0.042)
  thumbTip.rotation.set(-0.5, -side * 0.3, 0)
  thumbTip.add(part(GEO.box, SKIN, [0, 0, -0.016], [0.022, 0.022, 0.034]))
  thumb.add(thumbTip)
  hand.add(thumb)
  return hand
}

interface Pose {
  pos: V3
  rot: V3
}

const lerpPose = (a: Pose, b: Pose, t: number, pos: THREE.Vector3, rot: THREE.Euler) => {
  const s = t * t * (3 - 2 * t)
  pos.set(a.pos[0] + (b.pos[0] - a.pos[0]) * s, a.pos[1] + (b.pos[1] - a.pos[1]) * s, a.pos[2] + (b.pos[2] - a.pos[2]) * s)
  rot.set(a.rot[0] + (b.rot[0] - a.rot[0]) * s, a.rot[1] + (b.rot[1] - a.rot[1]) * s, a.rot[2] + (b.rot[2] - a.rot[2]) * s)
}

// On the hoods as in a real riding photo: hand wraps the hood from the outside, palm facing in.
const HOOD: Pose = { pos: [0.262, 0.03, 0.005], rot: [-0.2, 0.22, -1.05] }
const OVER_BAG: Pose = { pos: [0.12, 0.21, 0.125], rot: [-1.25, 0, 0] }
const IN_BAG: Pose = { pos: [0.11, 0.125, 0.11], rot: [-1.4, 0, 0] }
// Left hand, holding the camera up for a snapshot.
const AIM: Pose = { pos: [-0.17, 0.3, -0.04], rot: [-0.7, -0.25, 0.5] }
const MOUTH: Pose = { pos: [0.05, 0.0, 0.42], rot: [0.75, 0.5, 0.2] }

/** Eating animation: [end time, pose reached at that time]. */
const EAT: [number, Pose][] = [
  [0.26, OVER_BAG],
  [0.4, IN_BAG],
  [0.52, IN_BAG],
  [0.66, OVER_BAG],
  [1.0, MOUTH],
  [1.28, MOUTH],
  [1.7, HOOD],
]
const EAT_GRAB = 0.46
const EAT_BITE = 1.08

// Flat bar: hand rests on top of the grip, palm down, fingers curled over the front.
const GRIP: Pose = { pos: [0.29, 0.052, 0.078], rot: [-0.12, 0.14, 0] }

export type BikeId = 'hybrid' | 'randonneur' | 'carbon'

interface Screen {
  group: THREE.Group
  canvas: HTMLCanvasElement
  texture: THREE.CanvasTexture
}

/** A cycling computer: a body with a canvas-backed display on top. Sizes in metres, canvas in pixels. */
function buildScreen(body: [number, number], display: [number, number], pixels: [number, number], color: string): Screen {
  const group = new THREE.Group()
  group.add(part(GEO.box, color, [0, 0, 0], [body[0], 0.018, body[1]]))
  const canvas = document.createElement('canvas')
  canvas.width = pixels[0]
  canvas.height = pixels[1]
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  const face = new THREE.Mesh(new THREE.PlaneGeometry(display[0], display[1]), new THREE.MeshBasicMaterial({ map: texture, fog: false }))
  face.rotation.x = -Math.PI / 2
  face.position.y = 0.0095
  group.add(face)
  return { group, canvas, texture }
}

const FONT = 'system-ui, sans-serif'

/** Steel hybrid: a small black-and-white LCD that shows the speed and nothing else. */
function drawBasic(c: CanvasRenderingContext2D, speed: number) {
  c.fillStyle = '#c3cbb6'
  c.fillRect(0, 0, 200, 128)
  c.fillStyle = '#1c1f1a'
  c.textAlign = 'right'
  c.font = `800 78px ${FONT}`
  c.fillText(speed.toFixed(1), 186, 84)
  c.font = `700 20px ${FONT}`
  c.fillText('KM/H', 186, 114)
}

/** Randonneur: colour screen with speed and distance. */
function drawColour(c: CanvasRenderingContext2D, speed: number, distance: string) {
  c.fillStyle = '#1c2540'
  c.fillRect(0, 0, 192, 288)
  c.fillStyle = '#f0627e'
  c.fillRect(0, 0, 192, 10)
  c.textAlign = 'center'
  c.fillStyle = '#7fd6c2'
  c.font = `700 20px ${FONT}`
  c.fillText('SPEED KM/H', 96, 44)
  c.fillStyle = '#ffffff'
  c.font = `800 86px ${FONT}`
  c.fillText(speed.toFixed(1), 96, 124)
  c.fillStyle = '#34406a'
  c.fillRect(14, 148, 164, 4)
  c.fillStyle = '#ffd97a'
  c.font = `700 20px ${FONT}`
  c.fillText('DISTANCE KM', 96, 190)
  c.fillStyle = '#ffffff'
  c.font = `800 ${distance.length > 6 ? 44 : 56}px ${FONT}`
  c.fillText(distance, 96, 250)
}

/** Carbon bike: speed, distance, power, cadence and a map that scrolls with the ride. */
function drawPro(c: CanvasRenderingContext2D, speed: number, distance: string, km: number, watts: number, cadence: number) {
  c.fillStyle = '#12162a'
  c.fillRect(0, 0, 256, 400)
  c.textAlign = 'center'
  const cell = (x: number, y: number, label: string, value: string, color: string, size: number) => {
    c.fillStyle = color
    c.font = `700 15px ${FONT}`
    c.fillText(label, x, y)
    c.fillStyle = '#ffffff'
    c.font = `800 ${size}px ${FONT}`
    c.fillText(value, x, y + size * 0.92)
  }
  cell(72, 24, 'SPEED KM/H', speed.toFixed(1), '#7fd6c2', 64)
  cell(194, 24, 'DIST KM', distance, '#ffd97a', distance.length > 5 ? 26 : 34)
  cell(64, 116, 'POWER W', String(watts), '#f0627e', 50)
  cell(192, 116, 'CADENCE', String(cadence), '#8f9fe0', 50)
  c.fillStyle = '#2c3358'
  c.fillRect(128, 104, 2, 78)
  c.fillRect(10, 98, 236, 2)

  // --- map: the route runs up the screen, the rider's arrow stays put ---
  const top = 196
  const height = 204
  const scroll = km * 420
  c.save()
  c.beginPath()
  c.rect(0, top, 256, height)
  c.clip()
  c.fillStyle = '#e4ecd4'
  c.fillRect(0, top, 256, height)
  const me = top + height * 0.68
  /** Where the route is, in screen x, `ahead` pixels up the road from the rider. */
  const route = (ahead: number) => 128 + Math.sin((scroll + ahead) / 70) * 46 + Math.sin((scroll + ahead) / 23) * 12
  const centre = route(0)
  // Woods, lakes and side roads, laid out on a grid that slides past.
  for (let k = Math.floor((scroll - 120) / 90); k <= Math.floor((scroll + 260) / 90); k++) {
    const y = me - (k * 90 - scroll)
    const a = hash2(k, 7)
    const b = hash2(k, 31)
    c.fillStyle = a > 0.3 ? '#a9c9f2' : '#b9dca6'
    c.beginPath()
    c.ellipse(128 + b * 110 - centre + 128, y, 30 + Math.abs(a) * 26, 20 + Math.abs(b) * 16, a, 0, Math.PI * 2)
    c.fill()
    if (a < -0.2) {
      c.strokeStyle = '#ffffff'
      c.lineWidth = 5
      c.beginPath()
      c.moveTo(0, y + b * 30)
      c.lineTo(256, y - b * 40)
      c.stroke()
    }
  }
  c.lineJoin = 'round'
  for (const [width, color] of [[13, '#ffffff'], [7, '#e0559a']] as const) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    for (let ahead = -80; ahead <= 160; ahead += 8) c.lineTo(route(ahead) - centre + 128, me - ahead)
    c.stroke()
  }
  c.fillStyle = '#12162a'
  c.strokeStyle = '#ffffff'
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(128, me - 15)
  c.lineTo(140, me + 11)
  c.lineTo(128, me + 5)
  c.lineTo(116, me + 11)
  c.closePath()
  c.fill()
  c.stroke()
  c.restore()
}

interface Model {
  group: THREE.Group
  /** Where the hands rest. */
  rest: Pose
  /** Where the computer sits, and how far it is tipped towards the rider. */
  computer: V3
  tilt: number
  /** The bell, on the bike that has one. */
  bell?: THREE.Group
}

const CARBON = '#35304a'
const RED = '#f0627e'

/** Drop bar with brake hoods, shared by the two road bikes. */
function dropBar(g: THREE.Group, hood: string, lever: string) {
  const half: V3[] = [
    [0.05, 0, 0],
    [0.17, 0, 0],
    [0.205, 0, -0.015],
    [0.215, 0, -0.06],
    [0.215, -0.006, -0.1],
    [0.218, -0.05, -0.128],
    [0.222, -0.1, -0.108],
    [0.226, -0.132, -0.05],
    [0.23, -0.136, 0.04],
  ]
  g.add(tube(half, 0.0165, TAPE), tube(half.map(mirror), 0.0165, TAPE))
  for (const s of [-1, 1]) {
    g.add(part(GEO.box, hood, [s * 0.215, 0.022, -0.118], [0.036, 0.062, 0.085], [-0.35, 0, 0]))
    g.add(part(GEO.box, hood, [s * 0.215, 0.058, -0.158], [0.032, 0.05, 0.04], [-0.2, 0, 0]))
    g.add(part(GEO.box, lever, [s * 0.215, -0.05, -0.172], [0.014, 0.125, 0.022], [0.16, 0, 0]))
    g.add(part(GEO.cyl8, DARK, [s * 0.23, -0.136, 0.045], [0.036, 0.012, 0.036], [Math.PI / 2, 0, 0]))
  }
}

/** Clip-on aero bars with arm pads. */
function aeroBars(g: THREE.Group, bar: string, pad: string) {
  const ext: V3[] = [
    [0.062, 0.042, 0.07],
    [0.062, 0.042, -0.1],
    [0.057, 0.046, -0.25],
    [0.052, 0.075, -0.325],
    [0.049, 0.125, -0.36],
  ]
  g.add(tube(ext, 0.011, bar), tube(ext.map(mirror), 0.011, bar))
  for (const s of [-1, 1]) {
    g.add(part(GEO.box, DARK, [s * 0.062, 0.022, 0], [0.03, 0.05, 0.036]))
    g.add(part(GEO.cyl8, DARK, [s * 0.05, 0.112, -0.352], [0.03, 0.05, 0.03], [-0.5, 0, 0]))
    g.add(part(GEO.box, DARK, [s * 0.1, 0.066, 0.02], [0.08, 0.014, 0.115], [0, 0, s * 0.12]))
    g.add(part(GEO.box, pad, [s * 0.1, 0.078, 0.02], [0.07, 0.012, 0.1], [0, 0, s * 0.12]))
  }
  g.add(part(GEO.box, bar, [0, 0.048, -0.19], [0.125, 0.012, 0.022]))
}

function frontWheel(g: THREE.Group, tyre: number, rim?: string) {
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.34, tyre, 6, 28), flat(DARK))
  wheel.position.set(0, -0.66, -0.13)
  wheel.rotation.y = Math.PI / 2
  g.add(wheel)
  if (rim) {
    // Deep-section rim.
    const deep = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.045, 4, 28), flat(rim))
    deep.position.copy(wheel.position)
    deep.rotation.y = Math.PI / 2
    deep.scale.z = 0.35
    g.add(deep)
  }
}

/** Rolled handlebar bag strapped under the bar. */
function barBag(g: THREE.Group, color: string, dark: string, strap: string, size = 1) {
  const y = -0.09 + (1 - size) * 0.06
  g.add(part(GEO.cyl8, color, [0, y, -0.125], [0.2 * size, 0.36, 0.2 * size], [0, 0, Math.PI / 2]))
  for (const s of [-1, 1]) {
    g.add(part(GEO.cyl8, dark, [s * 0.19, y, -0.125], [0.17 * size, 0.03, 0.17 * size], [0, 0, Math.PI / 2]))
    g.add(part(GEO.box, DARK, [s * 0.21, y, -0.125], [0.014, 0.05, 0.03]))
    g.add(part(GEO.box, strap, [s * 0.11, -0.045, -0.06], [0.024, 0.13, 0.016], [-0.75, 0, 0]))
  }
  g.add(part(GEO.box, dark, [0, 0.005, -0.15], [0.2, 0.012, 0.07], [0.25, 0, 0]))
}

/** Steel hybrid: flat bar with grips and brake levers, quill stem, bell, wicker basket. */
function buildHybrid(): Model {
  const g = new THREE.Group()
  const STEEL = '#5fae9a'
  const LEATHER = '#a9714f'
  const half: V3[] = [
    [0.0, 0, 0],
    [0.1, 0.008, 0.002],
    [0.2, 0.018, 0.014],
    [0.345, 0.02, 0.04],
  ]
  g.add(tube(half, 0.0135, SILVER, 12), tube(half.map(mirror), 0.0135, SILVER, 12))
  for (const s of [-1, 1]) {
    // Grip, brake lever on its clamp, shifter pod.
    g.add(part(GEO.cyl8, LEATHER, [s * 0.29, 0.02, 0.03], [0.04, 0.115, 0.04], [0, -s * 0.17, Math.PI / 2]))
    g.add(part(GEO.cyl8, '#8a5a4a', [s * 0.35, 0.02, 0.041], [0.046, 0.012, 0.046], [0, -s * 0.17, Math.PI / 2]))
    g.add(part(GEO.box, DARK, [s * 0.212, 0.016, 0.006], [0.024, 0.036, 0.04]))
    g.add(part(GEO.box, SILVER, [s * 0.262, 0.004, -0.048], [0.125, 0.012, 0.018], [0, s * 0.3, 0]))
    g.add(part(GEO.box, DARK, [s * 0.185, -0.012, 0.03], [0.04, 0.026, 0.04]))
    // Brake cable looping forward and down to the frame.
    g.add(
      tube(
        [
          [s * 0.205, 0.012, -0.02],
          [s * 0.15, 0.07, -0.12],
          [s * 0.05, 0.03, -0.045],
          [s * 0.022, -0.06, 0.06],
        ],
        0.004,
        DARK,
        14,
      ),
    )
  }
  // Bell.
  g.add(part(GEO.cyl8, DARK, [0.135, 0.022, 0.012], [0.02, 0.02, 0.02]))
  const bell = new THREE.Group()
  bell.position.set(0.135, 0.04, 0.012)
  bell.add(part(GEO.cyl8, '#ffd97a', [0, 0, 0], [0.05, 0.016, 0.05]))
  bell.add(part(GEO.ico, '#ffd97a', [0, 0.008, 0], [0.046, 0.026, 0.046]))
  const striker = part(GEO.box, DARK, [0.027, 0.006, 0], [0.016, 0.008, 0.012])
  bell.add(striker)
  bell.userData.striker = striker
  g.add(bell)

  // Quill stem and steel frame.
  g.add(part(GEO.cyl8, SILVER, [0, 0, 0], [0.036, 0.06, 0.036], [0, 0, Math.PI / 2]))
  g.add(part(GEO.box, SILVER, [0, 0.004, 0.055], [0.03, 0.03, 0.11]))
  g.add(part(GEO.cyl8, SILVER, [0, -0.02, 0.112], [0.034, 0.1, 0.034]))
  g.add(part(GEO.cyl8, DARK, [0, 0.032, 0.112], [0.02, 0.008, 0.02]))
  g.add(part(GEO.cyl8, SILVER, [0, -0.068, 0.114], [0.05, 0.014, 0.05]))
  g.add(part(GEO.cyl8, STEEL, [0, -0.15, 0.118], [0.046, 0.15, 0.046], [0.05, 0, 0]))
  g.add(part(GEO.box, CREAM, [0, -0.13, 0.094], [0.03, 0.05, 0.004]))
  g.add(tube([[0, -0.125, 0.13], [0, -0.17, 0.45], [0, -0.22, 0.85]], 0.017, STEEL, 6))
  frontWheel(g, 0.027)

  // Wicker basket with a rolled-up jacket in it.
  const WICKER = '#d9a86c'
  const WICKER_DARK = '#b98550'
  const [bx, by, bz] = [0, -0.085, -0.17]
  g.add(part(GEO.box, WICKER, [bx, by, bz], [0.36, 0.17, 0.2]))
  g.add(part(GEO.box, '#8a6240', [bx, by + 0.082, bz], [0.33, 0.01, 0.17]))
  for (const z of [-0.1, 0.1]) g.add(part(GEO.box, WICKER_DARK, [bx, by + 0.085, bz + z], [0.375, 0.022, 0.022]))
  for (const x of [-0.18, 0.18]) g.add(part(GEO.box, WICKER_DARK, [bx + x, by + 0.085, bz], [0.022, 0.022, 0.2]))
  for (let i = -3; i <= 3; i++) g.add(part(GEO.box, WICKER_DARK, [bx + i * 0.05, by, bz + 0.101], [0.01, 0.16, 0.006]))
  g.add(part(GEO.cyl8, '#f5a487', [bx - 0.02, by + 0.07, bz], [0.11, 0.25, 0.11], [0, 0.15, Math.PI / 2]))
  g.add(part(GEO.box, CREAM, [bx - 0.06, by + 0.07, bz - 0.01], [0.02, 0.118, 0.118], [0, 0.15, 0]))
  for (const s of [-1, 1]) g.add(part(GEO.box, '#8a5a4a', [s * 0.09, -0.01, -0.062], [0.02, 0.06, 0.012], [-0.5, 0, 0]))
  // Computer mount: a clamp round the bar, a short stalk, and a cradle under the computer.
  g.add(part(GEO.cyl8, DARK, [0, 0, 0], [0.044, 0.02, 0.044], [0, 0, Math.PI / 2]))
  g.add(part(GEO.box, DARK, [0, 0.026, -0.016], [0.018, 0.05, 0.014], [-0.55, 0, 0]))
  g.add(part(GEO.box, DARK, [0, 0.043, -0.031], [0.046, 0.008, 0.036], [0.7, 0, 0]))
  return { group: g, rest: GRIP, computer: [0, 0.052, -0.035], tilt: 0.7, bell }
}

/** Lightweight randonneur: drop bar, clip-on aero bars, big roll bag. */
function buildRandonneur(): Model {
  const g = new THREE.Group()
  dropBar(g, DARK, SILVER)
  g.add(part(GEO.cyl8, DARK, [0, 0, 0], [0.038, 0.13, 0.038], [0, 0, Math.PI / 2]))
  g.add(part(GEO.box, DARK, [0, 0, 0.055], [0.04, 0.042, 0.115]))
  g.add(part(GEO.cyl8, DARK, [0, 0.004, 0.112], [0.052, 0.05, 0.052]))
  g.add(part(GEO.cyl8, SILVER, [0, 0.031, 0.112], [0.03, 0.006, 0.03]))
  g.add(part(GEO.cyl8, SILVER, [0, -0.045, 0.114], [0.046, 0.05, 0.046]))
  g.add(part(GEO.cyl8, FRAME, [0, -0.14, 0.118], [0.058, 0.15, 0.058], [0.05, 0, 0]))
  g.add(tube([[0, -0.125, 0.13], [0, -0.16, 0.45], [0, -0.2, 0.85]], 0.024, FRAME, 6))
  frontWheel(g, 0.02)
  aeroBars(g, SILVER, '#6b6484')
  barBag(g, '#f5a487', '#e08a6e', CREAM)
  return { group: g, rest: HOOD, computer: [0, 0.082, -0.2], tilt: 0.85 }
}

/** Carbon bike: one-piece aero bar and stem, carbon extensions, deep rim, a slim bag. */
function buildCarbon(): Model {
  const g = new THREE.Group()
  dropBar(g, CARBON, CARBON)
  // Flat wing-shaped bar top flowing into the stem.
  g.add(part(GEO.box, CARBON, [0, 0, -0.002], [0.37, 0.016, 0.052]))
  for (const s of [-1, 1]) {
    g.add(part(GEO.box, CARBON, [s * 0.192, 0, -0.012], [0.04, 0.018, 0.05], [0, s * 0.5, 0]))
    g.add(part(GEO.box, RED, [s * 0.215, 0.05, -0.1415], [0.034, 0.012, 0.042], [-0.2, 0, 0]))
    g.add(part(GEO.box, RED, [s * 0.15, 0.0085, -0.002], [0.03, 0.002, 0.052]))
  }
  g.add(part(GEO.box, CARBON, [0, 0.002, 0.06], [0.056, 0.03, 0.13]))
  g.add(part(GEO.box, CARBON, [0, -0.012, 0.118], [0.062, 0.05, 0.07]))
  // Aero head tube and a broad, flat top tube with a red stripe.
  g.add(part(GEO.box, CARBON, [0, -0.13, 0.125], [0.05, 0.19, 0.095], [0.05, 0, 0]))
  g.add(part(GEO.box, RED, [0, -0.11, 0.0765], [0.03, 0.07, 0.004], [0.05, 0, 0]))
  g.add(part(GEO.box, CARBON, [0, -0.18, 0.5], [0.05, 0.036, 0.72], [0.105, 0, 0]))
  g.add(part(GEO.box, RED, [0, -0.161, 0.5], [0.012, 0.002, 0.6], [0.105, 0, 0]))
  frontWheel(g, 0.018, CARBON)
  aeroBars(g, CARBON, RED)
  barBag(g, '#6b6484', '#4a4468', RED, 0.78)
  return { group: g, rest: HOOD, computer: [0, 0.082, -0.2], tilt: 0.85 }
}

/**
 * Everything the rider sees of the bike: the handlebar and frame of whichever bike is being
 * ridden, plus the light, snack bags, computer and the rider's hands, which every bike has.
 */
export class Cockpit {
  /** Sways with the pedalling. */
  readonly rig = new THREE.Group()
  /** The rider's front light. Switched from the HUD. */
  lightOn = true
  /** Fired when the food reaches the mouth. */
  onBite?: (foodId: string) => void

  private bike = new THREE.Group()
  private hands: { hand: THREE.Group; arm: THREE.Mesh; upper: THREE.Mesh; elbow: THREE.Vector3; shoulder: THREE.Vector3 }[] = []
  private torso: THREE.Mesh[] = []
  private foods = new Map<string, THREE.Mesh>()
  private queue: string[] = []
  private eating: { id: string; t: number; bitten: boolean } | null = null
  private shot: { t: number } | null = null
  private compact = new THREE.Group()
  private screens: Record<BikeId, Screen>
  private lastReadout = ''
  private beam: THREE.SpotLight
  private lens: THREE.MeshLambertMaterial
  private phase = 0
  private models: Record<BikeId, Model>
  private model: Model
  private bikeId: BikeId = 'randonneur'
  private computer = new THREE.Group()
  private gloves: THREE.Group[] = []
  private bareHands: THREE.Group[] = []
  private watch = new THREE.Group()

  constructor(foodIds: string[]) {
    const bike = this.bike
    bike.position.set(...BAR)
    this.rig.add(bike)

    this.models = { hybrid: buildHybrid(), randonneur: buildRandonneur(), carbon: buildCarbon() }
    this.model = this.models.randonneur
    for (const m of Object.values(this.models)) bike.add(m.group)

    // --- cycling computer ---
    this.screens = {
      hybrid: buildScreen([0.07, 0.05], [0.06, 0.0384], [200, 128], '#3b3560'),
      randonneur: buildScreen([0.092, 0.135], [0.08, 0.12], [192, 288], DARK),
      carbon: buildScreen([0.104, 0.16], [0.094, 0.147], [256, 400], '#1c1a2a'),
    }
    for (const screen of Object.values(this.screens)) this.computer.add(screen.group)
    bike.add(this.computer)

    // --- bike light ---
    bike.add(part(GEO.cyl8, '#f3eefa', [-0.145, 0.05, -0.035], [0.042, 0.095, 0.042], [Math.PI / 2, 0, 0]))
    bike.add(part(GEO.cyl8, DARK, [-0.145, 0.05, -0.078], [0.05, 0.02, 0.05], [Math.PI / 2, 0, 0]))
    bike.add(part(GEO.box, DARK, [-0.145, 0.022, -0.02], [0.022, 0.03, 0.03]))
    this.lens = new THREE.MeshLambertMaterial({ color: '#fff6cf', emissive: '#fff0b0', emissiveIntensity: 0.2 })
    const led = new THREE.Mesh(GEO.box, this.lens)
    led.position.set(-0.145, 0.073, -0.02)
    led.scale.set(0.014, 0.006, 0.022)
    bike.add(led)
    this.led = led
    this.beam = new THREE.SpotLight('#fff1cc', 0, 90, 0.42, 0.9, 1.25)
    this.beam.position.set(-0.145, 0.05, -0.1)
    this.beam.target.position.set(0.5, -1.0, -26)
    bike.add(this.beam, this.beam.target)

    // --- snack bags, one each side of the stem ---
    const bag = (s: number, color: string) => {
      const g = new THREE.Group()
      g.position.set(s * 0.1, -0.075, 0.095)
      g.scale.setScalar(0.8)
      g.add(part(GEO.cyl8, color, [0, 0, 0], [0.108, 0.16, 0.108]))
      g.add(part(GEO.cyl8, CREAM, [0, 0.078, 0], [0.116, 0.014, 0.116]))
      g.add(part(GEO.cyl8, DARK, [0, 0.082, 0], [0.094, 0.012, 0.094]))
      // Velcro strap looped over the handlebar, and a second one round the stem.
      g.add(part(GEO.box, CREAM, [0, 0.096, -0.119], [0.036, 0.062, 0.062]))
      g.add(part(GEO.box, CREAM, [0, 0.09, -0.078], [0.036, 0.014, 0.085]))
      g.add(part(GEO.box, CREAM, [0, 0.04, -0.056], [0.036, 0.1, 0.012]))
      g.add(part(GEO.box, DARK, [-s * 0.075, 0.02, 0.0], [0.11, 0.026, 0.014]))
      bike.add(g)
      return g
    }
    const left = bag(-1, '#ffd97a')
    left.add(part(GEO.box, '#f0627e', [0.012, 0.094, -0.01], [0.045, 0.055, 0.016], [0.15, 0.5, 0.2]))
    left.add(part(GEO.ico1, '#f08aa0', [-0.016, 0.096, 0.018], [0.04, 0.036, 0.04]))
    const right = bag(1, '#7fd6c2')
    right.add(part(GEO.box, '#ffe27a', [-0.018, 0.1, -0.02], [0.026, 0.07, 0.026], [0.2, 0, 0.25]))
    right.add(part(GEO.box, '#6f86e8', [0.02, 0.095, 0.012], [0.04, 0.06, 0.018], [0.1, 0.4, -0.15]))
    right.add(part(GEO.box, '#f0627e', [0.0, 0.092, 0.03], [0.045, 0.05, 0.014], [-0.2, -0.3, 0.1]))

    // --- hands and arms ---
    for (const s of [-1, 1]) {
      // Both versions of the hand live in one holder; the bike decides which one shows.
      const hand = new THREE.Group()
      hand.scale.setScalar(1.2)
      const gloved = buildHand(s, true)
      const bare = buildHand(s, false)
      hand.add(gloved, bare)
      this.gloves.push(gloved)
      this.bareHands.push(bare)
      if (s < 0) {
        // Sports watch on the left wrist.
        this.watch.add(part(GEO.box, DARK, [0, 0, 0.022], [0.078, 0.054, 0.024]))
        // The face sits on the side of the wrist that is turned up when holding the hoods.
        for (const [x, y] of [[0.04, 0]] as const) {
          const flat = x ? 1 : 0
          this.watch.add(part(GEO.box, '#2b2838', [x, y, 0.022], flat ? [0.012, 0.05, 0.044] : [0.05, 0.012, 0.044]))
          this.watch.add(part(GEO.box, '#bfe38f', [x * 1.17, y * 1.24, 0.022], flat ? [0.002, 0.038, 0.032] : [0.038, 0.002, 0.032], [0, 0, 0], '#8fbf5f'))
        }
        hand.add(this.watch)
      }
      hand.position.set(s * HOOD.pos[0], HOOD.pos[1], HOOD.pos[2])
      hand.rotation.set(HOOD.rot[0], s * HOOD.rot[1], s * HOOD.rot[2])
      const arm = new THREE.Mesh(GEO.taper, flat(SLEEVE))
      // The upper arm and shoulder are out of sight when looking ahead, and there when the head turns.
      const upper = new THREE.Mesh(GEO.cyl, flat(SLEEVE))
      const shoulder = new THREE.Vector3(s * 0.23, EYE - 0.24 - BAR[1], 0.16 - BAR[2])
      const cap = part(GEO.ico1, SLEEVE, [shoulder.x, shoulder.y, shoulder.z], [0.17, 0.17, 0.17])
      bike.add(hand, arm, upper, cap)
      this.torso.push(upper, cap)
      this.hands.push({ hand, arm, upper, elbow: new THREE.Vector3(s * 0.5, 0.0, 0.38), shoulder })
    }
    const chest = part(GEO.box, SLEEVE, [0, EYE - 0.56 - BAR[1], 0.2 - BAR[2]], [0.46, 0.62, 0.26])
    bike.add(chest)
    this.torso.push(chest)
    // A little compact camera that appears in the left hand for snapshots.
    this.compact.add(part(GEO.box, '#3b3560', [0, 0, 0], [0.1, 0.062, 0.034]))
    this.compact.add(part(GEO.cyl8, '#8f8aa8', [0.015, 0, -0.024], [0.044, 0.02, 0.044], [Math.PI / 2, 0, 0]))
    this.compact.add(part(GEO.box, '#f0627e', [-0.03, 0.035, 0], [0.02, 0.01, 0.016]))
    this.compact.position.set(0, -0.05, -0.085)
    this.compact.rotation.set(1.2, 0, 0)
    this.compact.visible = false
    this.hands[0].hand.add(this.compact)
    const eater = this.hands[1].hand
    for (const id of foodIds) {
      const food = buildFood(id)
      food.position.set(0, -0.05, -0.085)
      food.rotation.set(1.2, 0, 0)
      eater.add(food)
      this.foods.set(id, food)
    }

    this.rig.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = false
    })
    this.bikeId = 'hybrid'
    this.setBike('randonneur')
    this.setReadout(0, '0.00', 0)
  }

  /** Swaps the handlebar, frame and bag for the given bike and moves the hands to its grips. */
  setBike(id: BikeId) {
    if (id === this.bikeId || !this.models[id]) return
    this.bikeId = id
    this.model = this.models[id]
    for (const m of Object.values(this.models)) m.group.visible = m === this.model
    this.computer.position.set(...this.model.computer)
    this.computer.rotation.x = this.model.tilt
    for (const [bike, screen] of Object.entries(this.screens)) screen.group.visible = bike === id
    // Bare hands on the hybrid, gloves on the road bikes, and a sports watch for the carbon bike.
    for (const g of this.gloves) g.visible = id !== 'hybrid'
    for (const h of this.bareHands) h.visible = id === 'hybrid'
    this.watch.visible = id === 'carbon'
    // A black jersey goes with the carbon bike.
    for (const { arm } of this.hands) arm.material = flat(id === 'carbon' ? '#2b2838' : SLEEVE)
    for (const m of this.torso) m.material = flat(id === 'carbon' ? '#2b2838' : SLEEVE)
    const rest = this.model.rest
    this.hands.forEach(({ hand }, i) => {
      // The right hand finds its own way back if it is busy eating.
      if (i === 1 && this.eating) return
      const s = i ? 1 : -1
      hand.position.set(s * rest.pos[0], rest.pos[1], rest.pos[2])
      hand.rotation.set(rest.rot[0], s * rest.rot[1], s * rest.rot[2])
    })
    this.poseArms()
  }

  /** The left hand whips the camera up, takes the picture and goes back to the bar. */
  snap() {
    if (!this.shot) this.shot = { t: 0 }
  }

  /** Starts (or queues) the hand-to-snack-bag-to-mouth animation. */
  eat(foodId: string) {
    if (this.queue.length < 2) this.queue.push(foodId)
  }

  /** Updates the cycling computer. Each bike's computer shows what it can: `distance` as text, `km` for the map. */
  setReadout(speed: number, distance: string, km: number) {
    // Power and cadence are for show: worked out from the speed, with a little life in them.
    const flicker = Math.floor(this.phase * 0.35)
    const v = speed / 3.6
    const watts = Math.max(0, Math.round(0.18 * v ** 3 + 3.3 * v + hash2(flicker, 3) * 6))
    const cadence = Math.round(Math.min(96, 52 + speed * 1.1) + hash2(flicker, 11) * 2)
    const pro = this.bikeId === 'carbon'
    const key = `${this.bikeId}|${speed.toFixed(1)}|${this.bikeId === 'hybrid' ? '' : distance}|${pro ? `${watts}|${cadence}|${km.toFixed(3)}` : ''}`
    if (key === this.lastReadout) return
    this.lastReadout = key
    const screen = this.screens[this.bikeId]
    const c = screen.canvas.getContext('2d')!
    if (this.bikeId === 'hybrid') drawBasic(c, speed)
    else if (pro) drawPro(c, speed, distance, km, watts, cadence)
    else drawColour(c, speed, distance)
    screen.texture.needsUpdate = true
  }

  private poseArms() {
    const up = new THREE.Vector3(0, 1, 0)
    const dir = new THREE.Vector3()
    for (const { hand, arm, upper, elbow, shoulder } of this.hands) {
      dir.copy(hand.position).sub(elbow)
      const len = dir.length() - 0.03
      arm.quaternion.setFromUnitVectors(up, dir.normalize())
      arm.position.copy(elbow).addScaledVector(dir, len / 2)
      arm.scale.set(0.125, len, 0.125)
      dir.copy(elbow).sub(shoulder)
      const reach = dir.length()
      upper.quaternion.setFromUnitVectors(up, dir.normalize())
      upper.position.copy(shoulder).addScaledVector(dir, reach / 2)
      upper.scale.set(0.135, reach + 0.04, 0.135)
    }
  }

  /** `speed` in m/s, `effort` 0..1 (how hard the rider is pedalling), `night` 0..1. */
  /** Seconds since the bell was last rung. */
  private rung = 9

  private led!: THREE.Mesh

  /** True when a ray from the eye passes over the bell of the bike being ridden. */
  bellUnder(ray: THREE.Ray): boolean {
    const bell = this.model.bell
    if (!bell) return false
    return ray.distanceToPoint(bell.getWorldPosition(BELL_AT)) < 0.04
  }

  /** True when a ray from the eye passes over the front light and its switch. */
  lightUnder(ray: THREE.Ray): boolean {
    return ray.distanceToPoint(this.led.getWorldPosition(BELL_AT)) < 0.045
  }

  ringBell() {
    this.rung = 0
  }

  update(dt: number, speed: number, effort: number, night: number) {
    const bell = this.model.bell
    if (bell && this.rung < 1.2) {
      // The striker flicks twice and the dome shivers as it rings out.
      this.rung += dt
      const flick = Math.max(0, 1 - this.rung / 0.09) + Math.max(0, 1 - Math.abs(this.rung - 0.2) / 0.09)
      ;(bell.userData.striker as THREE.Mesh).position.x = 0.027 + Math.min(1, flick) * 0.012
      const shiver = Math.max(0, 1 - this.rung / 1.2)
      bell.rotation.set(Math.sin(this.rung * 95) * 0.12 * shiver, 0, Math.cos(this.rung * 83) * 0.12 * shiver)
      bell.scale.setScalar(1 + shiver * 0.12)
    }
    // Pedalling sway and a little road buzz.
    this.phase += dt * (2.2 + speed * 0.55)
    this.rig.rotation.z = Math.sin(this.phase) * (0.006 + 0.012 * effort)
    this.rig.position.x = Math.sin(this.phase) * 0.006
    this.rig.position.y = Math.abs(Math.sin(this.phase)) * 0.006 + Math.sin(this.phase * 7.3) * 0.0012 * Math.min(1, speed / 6)
    this.bike.rotation.y = Math.sin(this.phase * 0.5 + 1) * 0.012

    // The beam is always on when switched on, but in daylight it barely shows.
    this.beam.intensity = this.lightOn ? (0.1 + 0.9 * night) * 170 : 0
    // Kept just under the flare threshold: the lamp right in front of the eyes glows softly but throws no flare.
    this.lens.emissiveIntensity = this.lightOn ? 0.35 + night * 0.2 : 0

    if (!this.eating && this.queue.length) this.eating = { id: this.queue.shift()!, t: 0, bitten: false }
    const e = this.eating
    const right = this.hands[1].hand
    if (e) {
      e.t += dt * (this.queue.length ? 1.7 : 1.15)
      const rest = this.model.rest
      let from = rest
      let start = 0
      for (const [end, step] of EAT) {
        const pose = step === HOOD ? rest : step
        if (e.t <= end) {
          lerpPose(from, pose, (e.t - start) / (end - start), right.position, right.rotation)
          break
        }
        from = pose
        start = end
      }
      const food = this.foods.get(e.id)
      if (food) food.visible = e.t > EAT_GRAB && e.t < EAT_BITE + 0.08
      if (!e.bitten && e.t >= EAT_BITE) {
        e.bitten = true
        this.onBite?.(e.id)
      }
      if (e.t >= EAT[EAT.length - 1][0]) {
        this.eating = null
        right.position.set(...rest.pos)
        right.rotation.set(...rest.rot)
      }
    }
    const shot = this.shot
    if (shot) {
      shot.t += dt * 1.5
      const rest = this.model.rest
      const bar: Pose = { pos: [-rest.pos[0], rest.pos[1], rest.pos[2]], rot: [rest.rot[0], -rest.rot[1], -rest.rot[2]] }
      const left = this.hands[0].hand
      const up = shot.t < 0.25 ? shot.t / 0.25 : shot.t < 0.7 ? 1 : Math.max(0, 1 - (shot.t - 0.7) / 0.3)
      lerpPose(bar, AIM, up, left.position, left.rotation)
      this.compact.visible = shot.t > 0.08 && shot.t < 0.93
      if (shot.t >= 1) {
        this.shot = null
        this.compact.visible = false
      }
    }
    this.poseArms()
  }
}

/** The front end of a bike as the rider sees it, for showing the whole bike elsewhere. */
export function bikeFront(id: BikeId): { group: THREE.Group; computer: V3; tilt: number } {
  const { group, computer, tilt } = id === 'hybrid' ? buildHybrid() : id === 'carbon' ? buildCarbon() : buildRandonneur()
  return { group, computer, tilt }
}

/** The model of a food as it looks in the rider's hand. */
export function foodModel(id: string): THREE.Mesh {
  const mesh = buildFood(id)
  mesh.visible = true
  return mesh
}
