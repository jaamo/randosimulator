import * as THREE from 'three'
import { Atmosphere } from './atmosphere'
import { Cockpit } from './cockpit'
import { Road } from './road'
import { Wildlife } from './wildlife'

/** Scenery slides by a little faster than real life, so the ride feels lively. */
const SPEED_FEEL = 1.3

/** Layer the bike and the rider's hands are drawn on, so they can be left out of the motion blur. */
const COCKPIT_LAYER = 1
/** Motion blur starts at this speed and is at full strength 15 km/h above it. */
const BLUR_FROM = 30
/** How far the head turns when peeking to the side, radians. */
const PEEK_ANGLE = 1.25

/** Smears the picture outwards from the point the road disappears to, more towards the edges. */
const blurMaterial = new THREE.ShaderMaterial({
  uniforms: { map: { value: null }, centre: { value: new THREE.Vector2(0.5, 0.6) }, strength: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `
    uniform sampler2D map;
    uniform vec2 centre;
    uniform float strength;
    varying vec2 vUv;
    void main() {
      vec2 away = vUv - centre;
      // Nothing near the vanishing point, where things barely move across the screen.
      float amount = strength * smoothstep(0.08, 0.75, length(away));
      vec4 sum = vec4(0.0);
      for (int i = 0; i < 14; i++) sum += texture2D(map, vUv - away * amount * (float(i) / 13.0));
      gl_FragColor = sum / 14.0;
      #include <colorspace_fragment>
    }`,
  depthTest: false,
  depthWrite: false,
})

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
  /** Whether the bike being ridden blurs the scenery at speed. Set by the game. */
  motionBlur = false
  private picker = new THREE.Raycaster()
  private pick = new THREE.Vector2()
  /** Where the rider is looking: -1 is over the right shoulder, 1 over the left, 0 straight ahead. */
  peek = 0
  private look = 0
  private blur = 0
  private target = new THREE.WebGLRenderTarget(1, 1, { samples: 4 })
  private blurScene = new THREE.Scene()
  private blurCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

  constructor(canvas: HTMLCanvasElement, foodIds: string[]) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap

    this.cockpit = new Cockpit(foodIds)
    this.wildlife.biomeAt = (z) => this.road.biomeAt(z)
    this.wildlife.groundAt = (x, z) => this.road.groundAt(x, z)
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
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blurMaterial)
    quad.frustumCulled = false
    this.blurScene.add(quad)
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
    this.target.setSize(size.x, size.y)
    // The road vanishes straight ahead, which is above the middle of the screen as the camera looks down.
    const lift = Math.tan(-this.camera.rotation.x) / (2 * Math.tan((this.camera.fov * Math.PI) / 360))
    blurMaterial.uniforms.centre.value.set(0.5, 0.5 + lift)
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
    // Looking sideways, the eyes come up off the bars a little.
    this.camera.rotation.x = -0.25 + Math.abs(this.look) * 0.13
    // A plane passing low overhead shakes everything.
    const shake = Math.max(0, this.wildlife.rumble) ** 2
    this.camera.position.set(Math.sin(this.time * 61) * 0.012 * shake, 1.3 + Math.sin(this.time * 47) * 0.012 * shake, 0)

    // The blur streams away from straight ahead, which is not where a turned head is looking.
    const wanted = this.motionBlur && Math.abs(this.look) < 0.05 ? Math.min(1, Math.max(0, (speedKmh - BLUR_FROM) / 15)) : 0
    this.blur += (wanted - this.blur) * Math.min(1, dt * 2)
    if (this.blur < 0.01) {
      this.renderer.render(this.scene, this.camera)
      return
    }
    // The scenery on its own, blurred, then the bike and hands sharp on top of it.
    const r = this.renderer
    this.camera.layers.set(0)
    r.setRenderTarget(this.target)
    r.render(this.scene, this.camera)
    r.setRenderTarget(null)
    blurMaterial.uniforms.map.value = this.target.texture
    blurMaterial.uniforms.strength.value = this.blur * 0.085
    r.render(this.blurScene, this.blurCamera)
    this.camera.layers.set(COCKPIT_LAYER)
    r.autoClear = false
    r.shadowMap.autoUpdate = false
    r.clearDepth()
    r.render(this.scene, this.camera)
    r.autoClear = true
    r.shadowMap.autoUpdate = true
    this.camera.layers.set(0)
    this.camera.layers.enable(COCKPIT_LAYER)
  }
}
