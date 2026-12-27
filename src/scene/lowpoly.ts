import * as THREE from 'three'
import { addFlare, type Flare } from './post'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Small seeded random generator, so a chunk of scenery is the same each time it is built. */
export function seeded(seed: number) {
  let a = (seed * 2654435761) >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    range: (min: number, max: number) => min + next() * (max - min),
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)],
    chance: (p: number) => next() < p,
  }
}
export type Rng = ReturnType<typeof seeded>

/** Deterministic value in [-1, 1] for a grid point. */
export function hash2(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return (((h ^ (h >>> 16)) >>> 0) / 4294967296) * 2 - 1
}

const proto = (g: THREE.BufferGeometry) => {
  const out = g.index ? g.toNonIndexed() : g
  out.deleteAttribute('uv')
  return out
}

/** Unit-sized building blocks. Everything in the world is made of these. */
export const GEO = {
  box: proto(new THREE.BoxGeometry(1, 1, 1)),
  cone: proto(new THREE.ConeGeometry(0.5, 1, 6)),
  cone4: proto(new THREE.ConeGeometry(0.5, 1, 4)),
  cyl: proto(new THREE.CylinderGeometry(0.5, 0.5, 1, 6)),
  cyl8: proto(new THREE.CylinderGeometry(0.5, 0.5, 1, 10)),
  taper: proto(new THREE.CylinderGeometry(0.3, 0.5, 1, 6)),
  prism: proto(new THREE.CylinderGeometry(0.5, 0.5, 1, 3)),
  ico: proto(new THREE.IcosahedronGeometry(0.5, 0)),
  ico1: proto(new THREE.IcosahedronGeometry(0.5, 1)),
  dodeca: proto(new THREE.DodecahedronGeometry(0.5, 0)),
  octa: proto(new THREE.OctahedronGeometry(0.5, 0)),
}

/** One shared material for all merged, vertex-coloured scenery. */
export const sceneryMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })

/** The colour of lamps and lit windows in the scenery. Painted with no jitter, so the shader can pick it out. */
export const LAMP = '#fff6cf'
/** How brightly lamps and lit windows glow: 0 by day, up at night. Set by the world. */
export const sceneryGlow = { value: 0 }
sceneryMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.lampGlow = sceneryGlow
  shader.uniforms.lampColor = { value: new THREE.Color(LAMP) }
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float lampGlow;\nuniform vec3 lampColor;')
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      #ifdef USE_COLOR
        if (lampGlow > 0.0 && distance(vColor.rgb, lampColor) < 0.004) totalEmissiveRadiance += lampColor * lampGlow;
      #endif`,
    )
}

const materials = new Map<string, THREE.MeshLambertMaterial>()
/** Flat-shaded single-colour material, cached per colour. */
export function flat(color: string, emissive?: string): THREE.MeshLambertMaterial {
  const key = color + (emissive || '')
  let m = materials.get(key)
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, flatShading: true })
    if (emissive) m.emissive.set(emissive)
    materials.set(key, m)
  }
  return m
}

const tmpColor = new THREE.Color()
const tmpPos = new THREE.Vector3()
const tmpScale = new THREE.Vector3()
const tmpQuat = new THREE.Quaternion()
const tmpEuler = new THREE.Euler()

/**
 * Collects coloured primitives and merges them into one mesh, so a whole chunk
 * of scenery (or a whole prop) is a single draw call.
 */
export class Builder {
  private parts: THREE.BufferGeometry[] = []
  private base = new THREE.Matrix4()
  private stack: THREE.Matrix4[] = []
  private local = new THREE.Matrix4()
  private lights: { at: THREE.Vector3; flare: Flare }[] = []

  /** A light that throws a lens flare, at this spot. It rides along with the built mesh. */
  light(pos: [number, number, number], flare: Flare) {
    this.lights.push({ at: new THREE.Vector3(...pos).applyMatrix4(this.base), flare })
  }

  /** Everything added until the matching pop() is placed relative to this spot. */
  push(x: number, y: number, z: number, yaw = 0, scale = 1) {
    this.stack.push(this.base.clone())
    this.local.compose(
      tmpPos.set(x, y, z),
      tmpQuat.setFromEuler(tmpEuler.set(0, yaw, 0)),
      tmpScale.set(scale, scale, scale),
    )
    this.base.multiply(this.local)
  }

  pop() {
    this.base.copy(this.stack.pop()!)
  }

  add(
    geo: THREE.BufferGeometry,
    color: THREE.ColorRepresentation,
    pos: [number, number, number],
    scale: [number, number, number],
    rot: [number, number, number] = [0, 0, 0],
    jitter = 0.05,
  ) {
    const g = geo.clone()
    this.local.compose(
      tmpPos.set(pos[0], pos[1], pos[2]),
      tmpQuat.setFromEuler(tmpEuler.set(rot[0], rot[1], rot[2])),
      tmpScale.set(scale[0], scale[1], scale[2]),
    )
    g.applyMatrix4(this.local.premultiply(this.base))
    this.paint(g, color, jitter)
    this.parts.push(g)
  }

  /** Adds an already positioned geometry, e.g. a hand-built ground grid. */
  addRaw(g: THREE.BufferGeometry) {
    this.parts.push(g)
  }

  /** Gives each triangle a slightly different shade, which is what makes low-poly look faceted. */
  paint(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, jitter: number) {
    const count = g.attributes.position.count
    const colors = new Float32Array(count * 3)
    tmpColor.set(color)
    for (let i = 0; i < count; i += 3) {
      const f = 1 + (Math.random() - 0.5) * 2 * jitter
      for (let k = 0; k < 3; k++) {
        colors[(i + k) * 3] = tmpColor.r * f
        colors[(i + k) * 3 + 1] = tmpColor.g * f
        colors[(i + k) * 3 + 2] = tmpColor.b * f
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  }

  get empty() {
    return this.parts.length === 0
  }

  build(material: THREE.Material = sceneryMaterial): THREE.Mesh {
    const merged = mergeGeometries(this.parts, false)!
    for (const p of this.parts) p.dispose()
    this.parts = []
    const mesh = new THREE.Mesh(merged, material)
    for (const l of this.lights) addFlare(mesh, l.at, l.flare)
    this.lights = []
    return mesh
  }
}

/** A mesh made of one primitive, for things that move on their own. */
export function part(
  geo: THREE.BufferGeometry,
  color: string,
  pos: [number, number, number],
  scale: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
  emissive?: string,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, flat(color, emissive))
  mesh.position.set(...pos)
  mesh.scale.set(...scale)
  mesh.rotation.set(...rot)
  return mesh
}
