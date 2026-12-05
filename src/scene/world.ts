import * as THREE from 'three'
import { Atmosphere } from './atmosphere'
import { Cockpit } from './cockpit'
import { Road } from './road'
import { Wildlife } from './wildlife'

/** Scenery slides by a little faster than real life, so the ride feels lively. */
const SPEED_FEEL = 1.3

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

  constructor(canvas: HTMLCanvasElement, foodIds: string[]) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap

    this.cockpit = new Cockpit(foodIds)
    this.scene.fog = this.atmosphere.fog
    this.scene.add(this.road.group, this.atmosphere.group, this.wildlife.group, this.cockpit.rig)
    this.cockpit.rig.add(this.camera)
    this.camera.position.set(0, 1.3, 0)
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
  }

  /** `speedKmh` is the rider's speed; `effort` is 0..1, how fresh the rider is. */
  update(dt: number, speedKmh: number, effort: number) {
    this.time += dt
    const speed = (speedKmh / 3.6) * SPEED_FEEL
    const scroll = speed * dt
    this.road.update(scroll, dt)
    this.atmosphere.snowing = this.road.biome === 'snow'
    this.atmosphere.update(dt, speed)
    this.wildlife.update(dt, scroll, speed, this.road.biome, this.atmosphere.night)
    this.cockpit.update(dt, speed, effort, this.atmosphere.night)
    this.camera.rotation.z = Math.sin(this.time * 0.9) * 0.004
    this.renderer.render(this.scene, this.camera)
  }
}
