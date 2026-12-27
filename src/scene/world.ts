import * as THREE from 'three'
import { Atmosphere } from './atmosphere'
import { Cockpit } from './cockpit'
import { sceneryGlow } from './lowpoly'
import { PostFX } from './post'
import { Road } from './road'
import { Wildlife } from './wildlife'

/** Scenery slides by a little faster than real life, so the ride feels lively. */
const SPEED_FEEL = 1.3

/** Layer the bike and the rider's hands are drawn on, so they can be left out of the motion blur. */
const COCKPIT_LAYER = 1
/** Motion blur is at full strength at this speed; slower, it is gentler, but always there. */
const BLUR_FULL = 42
/** How far the head turns when peeking to the side, radians. */
const PEEK_ANGLE = 1.25
/** How far the head tips back when looking up, radians: high enough to see a plane straight overhead. */
const UP_ANGLE = 1.1

/** The whole 3D scene. Give it a speed each frame and it does the rest. */
export class World {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(66, 1, 0.05, 1500)
  readonly road = new Road()
  readonly atmosphere = new Atmosphere()
  readonly wildlife = new Wildlife()
  readonly cockpit: Cockpit
  private time = 0
  private picker = new THREE.Raycaster()
  private pick = new THREE.Vector2()
  /** Where the rider is looking: -1 is over the right shoulder, 1 over the left, 0 straight ahead. */
  peek = 0
  /** How far the rider is looking up: 0 ahead, 1 as far up as the neck goes. */
  peekUp = 0
  private look = 0
  private lookUp = 0
  private blur = 0
  private post: PostFX

  constructor(canvas: HTMLCanvasElement, foodIds: string[]) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap

    this.cockpit = new Cockpit(foodIds)
    this.wildlife.biomeAt = (z) => this.road.biomeAt(z)
    this.wildlife.groundAt = (x, z) => this.road.groundAt(x, z)
    this.wildlife.shoreAt = (z) => this.road.shoreAt(z)
    this.scene.fog = this.atmosphere.fog
    this.scene.add(this.road.group, this.atmosphere.group, this.wildlife.group, this.cockpit.rig)
    this.cockpit.rig.add(this.camera)
    this.cockpit.rig.traverse((o) => {
      if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite) o.layers.set(COCKPIT_LAYER)
    })
    this.camera.layers.enable(COCKPIT_LAYER)
    // Lights only reach what shares a layer with the camera, so they need to be on both.
    this.scene.traverse((o) => {
      if ((o as THREE.Light).isLight) o.layers.enable(COCKPIT_LAYER)
    })
    this.post = new PostFX(this.renderer)
    this.camera.position.set(0, 1.3, 0)
    // Turn first, then tilt, so looking to the side keeps the horizon level.
    this.camera.rotation.order = 'YXZ'
    this.camera.rotation.x = -0.25

    this.resize()
    window.addEventListener('resize', () => this.resize())
  }

  resize() {
    const w = window.innerWidth
    const h = window.innerHeight
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    // On tall screens widen the lens so the whole handlebar stays in view.
    const horizontal = 60 * (Math.PI / 180)
    const vertical = (2 * Math.atan(Math.tan(horizontal / 2) / this.camera.aspect) * 180) / Math.PI
    this.camera.fov = Math.min(100, Math.max(64, vertical))
    this.camera.updateProjectionMatrix()
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2())
    // The road vanishes straight ahead, which is above the middle of the screen as the camera looks down.
    const lift = Math.tan(-this.camera.rotation.x) / (2 * Math.tan((this.camera.fov * Math.PI) / 360))
    this.post.setSize(size.x, size.y, new THREE.Vector2(0.5, 0.5 + lift))
  }

  /** Which thing on the handlebar is under this point of the view (x and y from -1 to 1), if any. */
  touchAt(x: number, y: number): 'bell' | 'light' | null {
    this.picker.setFromCamera(this.pick.set(x, y), this.camera)
    if (this.cockpit.bellUnder(this.picker.ray)) return 'bell'
    return this.cockpit.lightUnder(this.picker.ray) ? 'light' : null
  }

  /** `speedKmh` is the rider's speed; `effort` is 0..1, how fresh the rider is. */
  update(dt: number, speedKmh: number, effort: number) {
    this.time += dt
    const speed = (speedKmh / 3.6) * SPEED_FEEL
    const scroll = speed * dt
    this.road.update(scroll, dt)
    const biome = this.road.biome
    this.atmosphere.snowing = biome === 'snow'
    this.atmosphere.mood = biome === 'moon' ? 'space' : biome === 'swamp' ? 'swamp' : biome === 'wasteland' ? 'wasteland' : 'normal'
    this.wildlife.runwaySide = this.road.side
    this.wildlife.runwayClear = this.road.biomeAt(-260) === 'airport'
    this.wildlife.wet = this.atmosphere.wet
    this.atmosphere.eclipse += (this.wildlife.darken - this.atmosphere.eclipse) * Math.min(1, dt * 3)
    this.atmosphere.update(dt, speed)
    this.wildlife.update(dt, scroll, speed, this.road.biome, this.atmosphere.night)
    this.cockpit.update(dt, speed, effort, this.atmosphere.night)
    this.camera.rotation.z = Math.sin(this.time * 0.9) * 0.004
    this.look += (Math.max(-1, Math.min(1, this.peek)) - this.look) * Math.min(1, dt * 9)
    this.camera.rotation.y = this.look * PEEK_ANGLE
    this.lookUp += (Math.max(0, Math.min(1, this.peekUp)) - this.lookUp) * Math.min(1, dt * 7)
    // Looking sideways, the eyes come up off the bars a little; looking up, the head tips right back.
    this.camera.rotation.x = -0.25 + Math.abs(this.look) * 0.13 + this.lookUp * UP_ANGLE
    // A plane passing low overhead shakes everything.
    const shake = Math.max(0, this.wildlife.rumble) ** 2
    this.camera.position.set(Math.sin(this.time * 61) * 0.012 * shake, 1.3 + Math.sin(this.time * 47) * 0.012 * shake, 0)

    // Lit windows and street lamps come on as it gets dark.
    sceneryGlow.value = this.atmosphere.night * 2.2

    // The blur streams away from straight ahead, which is not where a turned head is looking.
    const wanted = Math.abs(this.look) < 0.05 && this.lookUp < 0.05 ? Math.min(1, Math.max(0, speedKmh / BLUR_FULL)) : 0
    this.blur += (wanted - this.blur) * Math.min(1, dt * 2)
    this.post.render(this.scene, this.camera, this.blur, COCKPIT_LAYER, this.atmosphere.night)
  }
}
