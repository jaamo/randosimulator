import * as THREE from 'three'
import { Builder, GEO, seeded } from './lowpoly'
import type { Flare } from './post'

export type WeatherKind = 'sunny' | 'halfcloudy' | 'cloudy' | 'fog' | 'rain' | 'snowstorm'

interface WeatherSpec {
  label: string
  icon: string
  /** Share of the sky covered by cloud, 0..1. */
  cloud: number
  /** How far you can see, metres. */
  visibility: number
  rain: number
  /** How much the light is greyed out, 0..1. */
  dim: number
  weight: number
}

export const WEATHER: Record<WeatherKind, WeatherSpec> = {
  sunny: { label: 'Sunny', icon: '☀️', cloud: 0.1, visibility: 430, rain: 0, dim: 0, weight: 30 },
  halfcloudy: { label: 'Half cloudy', icon: '⛅', cloud: 0.5, visibility: 430, rain: 0, dim: 0.12, weight: 25 },
  cloudy: { label: 'Cloudy', icon: '☁️', cloud: 1, visibility: 360, rain: 0, dim: 0.9, weight: 18 },
  fog: { label: 'Fog', icon: '🌫️', cloud: 0.7, visibility: 20, rain: 0, dim: 0.5, weight: 12 },
  rain: { label: 'Rain', icon: '🌧️', cloud: 1, visibility: 230, rain: 1, dim: 1, weight: 15 },
  // Never drawn by chance: it only blows up in snowy country (see `snowing`).
  snowstorm: { label: 'Snowstorm', icon: '🌨️', cloud: 1, visibility: 42, rain: 0, dim: 0.75, weight: 0 },
}

interface Light {
  /** Hour of the day, 0..24. */
  at: number
  top: string
  horizon: string
  sun: string
  sunPower: number
  ambient: number
  night: number
}

const NIGHT = { top: '#04050d', horizon: '#0a0a1a', sun: '#8f9ce8', sunPower: 0.05, ambient: 0.07, night: 1 }
const TWILIGHT = { top: '#3d3a7a', horizon: '#b97fa8', sun: '#c99ad0', sunPower: 0.4, ambient: 0.48, night: 0.8 }
const GOLDEN = { top: '#8d8ee0', horizon: '#ffc0ad', sun: '#ffb590', sunPower: 1.5, ambient: 0.85, night: 0.15 }
const NOON = { top: '#9bb4f7', horizon: '#fde6ee', sun: '#fff0d8', sunPower: 2.3, ambient: 1.0, night: 0 }

/** Sky and light by the clock. The scene follows the player's real local time. */
const DAY: Light[] = [
  { at: 0, ...NIGHT },
  { at: 4.5, ...NIGHT },
  { at: 6, ...TWILIGHT },
  { at: 7, ...GOLDEN },
  { at: 8.5, ...NOON },
  { at: 17.5, ...NOON },
  { at: 19.5, ...GOLDEN },
  { at: 21, ...TWILIGHT },
  { at: 22.5, ...NIGHT },
  { at: 24, ...NIGHT },
]
const SUNRISE = 6
const SUNSET = 21

/** How far away the sun and moon hang: past the hills, so they sink behind them. */
const SUN_DISTANCE = 490
/** How far right of straight ahead the sun comes up, radians. It sets straight ahead. */
const SUNRISE_BEARING = 2.6
/** The sunlight never comes lower than this, radians, or the shadows would stretch off the map. */
const LIGHT_MIN_ELEVATION = 0.22

const RAIN_DROPS = 1400

const FLAKES = 700

/** Some places have air of their own, whatever the weather: haze colours and how far you can see. */
export type Mood = 'normal' | 'swamp' | 'wasteland' | 'space'
const MOODS: Record<Exclude<Mood, 'normal'>, { top: string; horizon: string; strength: number; visibility: number }> = {
  swamp: { top: '#8fa890', horizon: '#bccba6', strength: 0.62, visibility: 170 },
  wasteland: { top: '#c08060', horizon: '#e6ae7c', strength: 0.78, visibility: 210 },
  space: { top: '#000003', horizon: '#000003', strength: 1, visibility: 460 },
}

/** Sky, sun, clouds, fog, rain and the day/night cycle. */
export class Atmosphere {
  readonly group = new THREE.Group()
  readonly fog = new THREE.Fog('#fde6ee', 30, 430)
  readonly sunLight = new THREE.DirectionalLight('#fff0d8', 2.2)
  readonly ambient = new THREE.HemisphereLight('#c9d4ff', '#ffc9c0', 1.5)

  weather: WeatherKind = 'sunny'
  /** 0 by day, 1 in the dark. The bike light and car headlights follow it. */
  night = 0
  /** Current rain strength 0..1. */
  rain = 0
  /** Rain actually falling on the rider, 0..1: none where it snows, or on the Moon. */
  wet = 0
  onWeatherChange?: (kind: WeatherKind) => void

  private heldHour: number | null = null
  private nextChange = 50 + Math.random() * 60
  private held = false
  private cloud = 0.1
  private visibility = 430
  private dim = 0

  private sky: THREE.Mesh
  private skyUniforms = { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() } }
  private sun: THREE.Mesh
  private sunGlow: THREE.Sprite
  private sunFlare: Flare = { color: new THREE.Color(), strength: 0, range: 0 }
  private sunDir = new THREE.Vector3()
  private stars: THREE.Points
  private hills: THREE.Mesh[] = []
  private clouds: { mesh: THREE.Mesh; threshold: number; speed: number; size: number; shown: number }[] = []
  private cloudMaterial = new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true, emissive: '#6d6a90' })
  private drops: THREE.LineSegments
  /** Set while riding through snowy country: flakes fall whatever the weather. */
  snowing = false
  /** The air of the place being ridden through. Set by the world from the biome. */
  mood: Mood = 'normal'
  private moodAmount = 0
  private moodTop = new THREE.Color()
  private moodHorizon = new THREE.Color()
  private moodVisibility = 400
  /** 0..1: out in space, on the Moon. No weather, no clouds, black sky, hard sunlight. */
  private space = 0
  private earth: THREE.Mesh
  private snow = 0
  /** 0..1: the sun is being covered. Set by the world. */
  eclipse = 0
  /** 0..1: a snowstorm blowing straight into the rider's face. */
  storm = 0
  private wasSnowing = false
  /** Fired when lightning flashes in the distant thundercloud; the thunder follows. */
  onLightning?: () => void
  private thunderhead: THREE.Mesh
  private bolt: THREE.Mesh
  private thunder = { shown: 0, wanted: false, next: 5, flash: 0, side: 1 }
  private flakes: THREE.Points
  private flakePos = new Float32Array(FLAKES * 3)
  private flakeTime = 0
  private dropPos: Float32Array

  private top = new THREE.Color()
  private horizon = new THREE.Color()
  private sunColor = new THREE.Color()
  private tmp = new THREE.Color()
  private grey = new THREE.Color()

  constructor() {
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(520, 24, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.skyUniforms,
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 horizon; varying vec3 vDir;
          void main(){
            float h = pow(clamp(vDir.y * 1.25, 0.0, 1.0), 0.55);
            gl_FragColor = vec4(mix(horizon, top, h), 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    )
    this.sky.renderOrder = -10
    this.group.add(this.sky)

    this.sun = new THREE.Mesh(
      new THREE.CircleGeometry(24, 28),
      new THREE.MeshBasicMaterial({ color: '#fff6dc', fog: false, transparent: true, depthWrite: false }),
    )
    this.sun.renderOrder = -9
    this.sun.userData.flare = this.sunFlare
    this.group.add(this.sun)

    // A wide soft haze round the sun, strongest when it is low and shining through more air.
    const glowCanvas = document.createElement('canvas')
    glowCanvas.width = glowCanvas.height = 128
    const g = glowCanvas.getContext('2d')!
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.15, 'rgba(255,255,255,0.45)')
    grad.addColorStop(0.45, 'rgba(255,255,255,0.12)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
    this.sunGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(glowCanvas),
        blending: THREE.AdditiveBlending,
        fog: false,
        transparent: true,
        depthWrite: false,
      }),
    )
    this.sunGlow.renderOrder = -9.5
    this.group.add(this.sunGlow)

    const rs = seeded(7)
    const starPos: number[] = []
    for (let i = 0; i < 350; i++) {
      const a = rs.range(0, Math.PI * 2)
      const e = rs.range(0.08, 1.4)
      starPos.push(Math.cos(a) * Math.cos(e) * 480, Math.sin(e) * 480, Math.sin(a) * Math.cos(e) * 480)
    }
    const starGeo = new THREE.BufferGeometry()
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3))
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: '#fff7e0', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false }),
    )
    this.stars.renderOrder = -9
    this.group.add(this.stars)

    // Two rings of distant hills, painted as flat silhouettes.
    for (let ring = 0; ring < 2; ring++) {
      const b = new Builder()
      const count = 46
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + rs.range(-0.05, 0.05)
        const radius = 400 + ring * 60 + rs.range(-15, 15)
        // Low straight ahead, where the road runs, so the sun sets on an open horizon.
        const ahead = Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2)))
        const h = rs.range(22, 55) * (1 + ring * 0.7) * (0.18 + 0.82 * Math.min(1, Math.max(0, (ahead - 0.12) / 0.3)))
        const w = rs.range(90, 170)
        b.add(GEO.cone, '#ffffff', [Math.cos(a) * radius, h / 2 - 4, Math.sin(a) * radius], [w, h, w], [0, rs.range(0, 3), 0], 0)
      }
      const mesh = b.build(new THREE.MeshBasicMaterial({ fog: false }))
      mesh.renderOrder = -8 + ring * -0.5
      this.hills.push(mesh)
      this.group.add(mesh)
    }

    for (let i = 0; i < 30; i++) {
      const b = new Builder()
      const puffs = 4 + Math.floor(rs.next() * 4)
      for (let p = 0; p < puffs; p++) {
        const s = rs.range(14, 30)
        b.add(GEO.ico, '#ffffff', [(p - puffs / 2) * 13 + rs.range(-4, 4), rs.range(-3, 5), rs.range(-8, 8)], [s * 1.3, s * 0.7, s], [rs.range(0, 3), rs.range(0, 3), 0], 0.03)
      }
      const mesh = b.build(this.cloudMaterial)
      // Clouds are painted before the scenery and leave no depth, so the thunderstorm can be drawn over them.
      mesh.renderOrder = -6.5
      mesh.position.set(rs.range(-420, 420), rs.range(70, 130), rs.range(-430, 60))
      const size = rs.range(0.8, 1.7)
      this.clouds.push({ mesh, threshold: (i + 0.5) / 30, speed: rs.range(1.5, 4), size, shown: 0 })
      this.group.add(mesh)
    }

    this.dropPos = new Float32Array(RAIN_DROPS * 6)
    for (let i = 0; i < RAIN_DROPS; i++) this.resetDrop(i, true)
    const dropGeo = new THREE.BufferGeometry()
    dropGeo.setAttribute('position', new THREE.BufferAttribute(this.dropPos, 3))
    this.drops = new THREE.LineSegments(
      dropGeo,
      new THREE.LineBasicMaterial({ color: '#e6ecff', transparent: true, opacity: 0, depthWrite: false }),
    )
    this.drops.frustumCulled = false
    this.group.add(this.drops)

    // A thundercloud far off on the horizon, with a bolt of lightning under it.
    const storm = new Builder()
    const rt = seeded(77)
    for (let i = 0; i < 16; i++) {
      const w = rt.range(50, 95)
      storm.add(GEO.ico1, '#ffffff', [rt.range(-110, 110), rt.range(0, 45) + (i < 5 ? 40 : 0), rt.range(-25, 25)], [w, w * rt.range(0.5, 0.8), w * 0.7], [rt.range(0, 3), rt.range(0, 3), 0], 0.06)
    }
    storm.add(GEO.box, '#ffffff', [0, -12, 0], [230, 14, 50], [0, 0, 0], 0.04)
    this.cloudMaterial.depthWrite = false
    this.thunderhead = storm.build(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false, depthTest: false }))
    this.thunderhead.renderOrder = -6
    this.thunderhead.visible = false
    const zig = new Builder()
    let bx = 0
    for (let k = 0; k < 6; k++) {
      const nx = bx + rt.range(-14, 14)
      zig.add(GEO.box, '#ffffff', [(bx + nx) / 2, -18 - k * 14, 0], [2.2, Math.hypot(14, nx - bx), 2.2], [0, 0, Math.atan2(nx - bx, 14)], 0)
      bx = nx
    }
    this.bolt = zig.build(new THREE.MeshBasicMaterial({ color: '#fffbe0', fog: false, depthWrite: false, depthTest: false }))
    this.bolt.renderOrder = -5.9
    this.bolt.visible = false
    this.thunderhead.add(this.bolt)
    this.group.add(this.thunderhead)

    // The Earth, hanging in the Moon's black sky.
    const globe = new Builder()
    globe.add(GEO.ico1, '#5f9df0', [0, 0, 0], [60, 60, 60], [0, 0, 0], 0.04)
    const patches: [string, number, number, number][] = [
      ['#8fd08a', 0.3, 0.5, 26], ['#8fd08a', -0.5, -0.2, 20], ['#a9d98f', 0.9, -0.4, 16],
      ['#ffffff', -0.2, 0.9, 22], ['#ffffff', 0.6, -0.9, 18], ['#ffffff', -1.0, 0.2, 14], ['#ffffff', 0.1, -0.1, 12],
    ]
    for (const [color, lon, lat, size] of patches) {
      const x = Math.sin(lon) * Math.cos(lat) * 27.5, y = Math.sin(lat) * 27.5, z = Math.cos(lon) * Math.cos(lat) * 27.5
      globe.add(GEO.ico, color, [x, y, z], [size, size, size * 0.3], [-lat, lon, 0], 0.03)
    }
    this.earth = globe.build(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }))
    this.earth.position.set(-190, 210, -420)
    this.earth.lookAt(0, 0, 0)
    this.earth.rotateY(Math.PI)
    this.earth.visible = false
    this.group.add(this.earth)

    for (let i = 0; i < FLAKES; i++) this.flakePos.set([(Math.random() - 0.5) * 30, Math.random() * 10, 6 - Math.random() * 36], i * 3)
    const flakeGeo = new THREE.BufferGeometry()
    flakeGeo.setAttribute('position', new THREE.BufferAttribute(this.flakePos, 3))
    this.flakes = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.085, transparent: true, opacity: 0, depthWrite: false }))
    this.flakes.frustumCulled = false
    this.flakes.visible = false
    this.group.add(this.flakes)

    this.sunLight.castShadow = true
    this.sunLight.shadow.mapSize.set(2048, 2048)
    const cam = this.sunLight.shadow.camera
    cam.left = -70
    cam.right = 70
    cam.top = 70
    cam.bottom = -70
    cam.near = 1
    cam.far = 220
    this.sunLight.shadow.bias = -0.0006
    this.sunLight.shadow.normalBias = 0.06
    this.sunLight.target.position.set(0, 0, -45)
    this.group.add(this.sunLight, this.sunLight.target, this.ambient)

    this.update(0, 0)
  }

  private resetDrop(i: number, anywhere: boolean) {
    const x = (Math.random() - 0.5) * 34
    const y = anywhere ? Math.random() * 14 : 14
    const z = 5 - Math.random() * 42
    this.dropPos.set([x, y, z, x, y - 0.55, z - 0.1], i * 6)
  }

  setWeather(kind: WeatherKind) {
    if (kind === this.weather) return
    // Heavy weather sometimes brings a thunderstorm to the horizon.
    this.thunder.wanted = (kind === 'rain' && Math.random() < 0.6) || (kind === 'cloudy' && Math.random() < 0.35)
    if (this.thunder.wanted && this.thunder.shown < 0.05) this.thunder.side = Math.random() < 0.5 ? -1 : 1
    this.weather = kind
    this.onWeatherChange?.(kind)
  }

  /** Pins the weather to one kind, or hands it back to chance with `null`. */
  holdWeather(kind: WeatherKind | null) {
    this.held = kind !== null
    if (kind) this.setWeather(kind)
  }

  /** Hour of the day the scene shows, 0..24: the real local time unless pinned. */
  get hour(): number {
    if (this.heldHour !== null) return this.heldHour
    const now = new Date()
    return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600
  }

  /** Pins the time of day to an hour, or follows the clock again with `null`. */
  holdTime(hour: number | null) {
    this.heldHour = hour === null ? null : ((hour % 24) + 24) % 24
  }

  private pickWeather() {
    const kinds = (Object.keys(WEATHER) as WeatherKind[]).filter((k) => k !== this.weather)
    let roll = Math.random() * kinds.reduce((sum, k) => sum + WEATHER[k].weight, 0)
    for (const k of kinds) {
      roll -= WEATHER[k].weight
      if (roll <= 0) return this.setWeather(k)
    }
  }

  /** `speed` is the rider's speed in m/s; rain streaks slant with it. */
  update(dt: number, speed: number) {
    // Riding into snowy country may mean riding into a snowstorm; it never follows the rider out.
    if (this.snowing !== this.wasSnowing && !this.held) {
      if (this.snowing && Math.random() < 0.4) this.setWeather('snowstorm')
      else if (!this.snowing && this.weather === 'snowstorm') this.pickWeather()
    }
    this.wasSnowing = this.snowing
    if (!this.held) this.nextChange -= dt
    if (this.nextChange <= 0) {
      this.nextChange = 70 + Math.random() * 110
      this.pickWeather()
    }

    // Ease the weather towards its target.
    const spec = WEATHER[this.weather]
    const ease = 1 - Math.exp(-dt / 7)
    this.cloud += (spec.cloud - this.cloud) * ease
    this.visibility += (spec.visibility - this.visibility) * ease
    this.dim += (spec.dim - this.dim) * ease
    this.rain += (spec.rain - this.rain) * ease

    // Time of day.
    const t = this.hour
    let k = 0
    while (k < DAY.length - 2 && DAY[k + 1].at <= t) k++
    const a = DAY[k]
    const b = DAY[k + 1]
    const f = (t - a.at) / (b.at - a.at)
    this.top.set(a.top).lerp(this.tmp.set(b.top), f)
    this.horizon.set(a.horizon).lerp(this.tmp.set(b.horizon), f)
    this.sunColor.set(a.sun).lerp(this.tmp.set(b.sun), f)
    const sunPower = a.sunPower + (b.sunPower - a.sunPower) * f
    const ambient = a.ambient + (b.ambient - a.ambient) * f
    this.night = a.night + (b.night - a.night) * f

    // Overcast weather pulls the sky towards a soft lilac grey of the same brightness.
    const luma = this.horizon.r * 0.3 + this.horizon.g * 0.5 + this.horizon.b * 0.2
    this.grey.set('#b4b6d0').multiplyScalar(0.2 + luma * 0.8)
    this.top.lerp(this.grey, this.dim * 0.97)
    this.horizon.lerp(this.grey, this.dim * 0.92)
    // A full cloud deck takes the light down; rain makes it properly gloomy.
    const gloom = 1 - Math.max(this.rain * 0.5, this.dim * 0.3)
    this.top.multiplyScalar(gloom)
    this.horizon.multiplyScalar(gloom)

    // In fog the sky disappears into the same white as everything else.
    const fogginess = Math.min(1, Math.max(0, (150 - this.visibility) / 110))
    this.grey.set('#f6f6fa').multiplyScalar(Math.min(1, 0.12 + luma * 0.95))
    this.top.lerp(this.grey, fogginess)
    this.horizon.lerp(this.grey, fogginess)

    // The place's own air, eased in and out as the road enters and leaves it.
    const slow = Math.min(1, dt * 0.35)
    if (this.mood !== 'normal') {
      const m = MOODS[this.mood]
      const fresh = this.moodAmount < 0.02 ? 1 : slow
      this.moodTop.lerp(this.tmp.set(m.top), fresh)
      this.moodHorizon.lerp(this.tmp.set(m.horizon), fresh)
      this.moodVisibility += (m.visibility - this.moodVisibility) * fresh
      this.moodAmount += (m.strength - this.moodAmount) * slow
    } else {
      this.moodAmount += (0 - this.moodAmount) * slow
    }
    this.space += ((this.mood === 'space' ? 1 : 0) - this.space) * slow
    // Haze is lit by the day: at night it goes dark with everything else.
    const lit = Math.min(1, 0.12 + luma)
    this.top.lerp(this.tmp.copy(this.moodTop).multiplyScalar(lit), this.moodAmount)
    this.horizon.lerp(this.tmp.copy(this.moodHorizon).multiplyScalar(lit), this.moodAmount)
    const visibility = this.visibility + ((this.space > 0.5 ? this.moodVisibility : Math.min(this.visibility, this.moodVisibility)) - this.visibility) * this.moodAmount

    this.skyUniforms.top.value.copy(this.top)
    this.skyUniforms.horizon.value.copy(this.horizon)
    this.fog.color.copy(this.horizon)
    this.fog.far = visibility
    this.fog.near = visibility < 150 ? 0.5 : visibility * 0.12

    this.sunLight.color.copy(this.sunColor)
    this.sunLight.intensity = sunPower * (1 - this.dim * 0.8) * gloom
    this.ambient.intensity = ambient * 1.55 * (1 - this.dim * 0.3) * (1 - this.rain * 0.3)
    this.sunLight.intensity *= 1 - this.eclipse * 0.92
    this.ambient.intensity *= 1 - this.eclipse * 0.7
    this.ambient.color.copy(this.top).lerp(this.tmp.set('#ffffff'), 0.45)
    this.ambient.groundColor.copy(this.horizon).lerp(this.tmp.set('#ffb9c4'), 0.4)
    if (this.space > 0.01) {
      // No air on the Moon: the sun is white and hard, the shadows deep, at any hour.
      this.sunLight.color.lerp(this.tmp.set('#ffffff'), this.space)
      this.sunLight.intensity += (1.9 - this.sunLight.intensity) * this.space
      this.ambient.intensity += (0.42 - this.ambient.intensity) * this.space
      this.ambient.color.lerp(this.tmp.set('#c9cde6'), this.space)
      this.ambient.groundColor.lerp(this.tmp.set('#8f8fa6'), this.space)
    }
    this.earth.visible = this.space > 0.3

    // Distant thunderstorm: the cloud gathers in the sky, flickers from inside, and now and then throws a bolt.
    const th = this.thunder
    const wanted = th.wanted && this.space < 0.1 && fogginess < 0.3
    th.shown += ((wanted ? 1 : 0) - th.shown) * Math.min(1, dt * 0.12)
    this.thunderhead.visible = th.shown > 0.02
    if (this.thunderhead.visible) {
      // It gathers where it hangs: the cloud swells in the sky rather than climbing out of the ground.
      this.thunderhead.position.set(th.side * 300, 70, -520)
      this.thunderhead.rotation.y = -th.side * 0.5
      const grown = 0.05 + 0.95 * th.shown * th.shown * (3 - 2 * th.shown)
      this.thunderhead.scale.set(1.5 * grown, 0.8 * grown, grown)
      th.flash = Math.max(0, th.flash - dt * 5)
      th.next -= dt
      if (th.next <= 0 && th.shown > 0.6) {
        th.next = 3 + Math.random() * 11
        th.flash = 1
        this.bolt.visible = Math.random() < 0.55
        this.bolt.position.x = (Math.random() - 0.5) * 150
        this.onLightning?.()
      }
      // Two quick flickers per flash.
      const glow = th.flash > 0 ? (Math.sin(th.flash * 14) > -0.2 ? th.flash : th.flash * 0.3) : 0
      if (th.flash < 0.55) this.bolt.visible = false
      const mat = this.thunderhead.material as THREE.MeshBasicMaterial
      mat.color.set('#4a4868').multiplyScalar(0.35 + ambient * 0.65).lerp(this.tmp.set('#f4f0ff'), glow * 0.85)
    }

    // The sun comes up over the right shoulder, swings across, and sets dead ahead, so the evening
    // ride heads into the sunset. At night the moon takes the same path.
    const isDay = t >= SUNRISE && t < SUNSET
    const dayPart = isDay ? (t - SUNRISE) / (SUNSET - SUNRISE) : ((t - SUNSET + 24) % 24) / (24 - SUNSET + SUNRISE)
    const bearing = (1 - dayPart) * SUNRISE_BEARING
    // Its highest a little after midday, and just under the horizon at the end.
    const elevation = Math.sin(Math.PI * dayPart) * 1.0 - 0.07
    const d = this.sunDir.set(Math.sin(bearing) * Math.cos(elevation), Math.sin(elevation), -Math.cos(bearing) * Math.cos(elevation))
    this.sun.position.copy(d).multiplyScalar(SUN_DISTANCE)
    this.sun.lookAt(0, 0, 0)
    const sunMat = this.sun.material as THREE.MeshBasicMaterial
    sunMat.color.copy(this.sunColor).lerp(this.tmp.set('#ffffff'), 0.5)
    if (!isDay) sunMat.color.set('#e4e8ff')
    // Brighter than white, so it glows and throws a flare; the moon only a little.
    sunMat.color.multiplyScalar(isDay ? 3.2 : 1.35)
    const clear = Math.max(0, 1 - this.cloud * 1.15) * (1 - fogginess) * (1 - this.space)
    sunMat.opacity = clear
    this.sun.scale.setScalar(isDay ? 1 : 0.6)
    this.sun.visible = clear > 0.01
    this.sunFlare.strength = clear * (isDay ? 1 : 0.2)
    this.sunFlare.color.copy(this.sunColor).lerp(this.tmp.set('#ffffff'), 0.4)

    // Low in the sky the haze round the sun spreads wide and warm.
    const low = 1 - Math.min(1, Math.max(0, elevation / 0.45))
    const glowMat = this.sunGlow.material as THREE.SpriteMaterial
    this.sunGlow.position.copy(d).multiplyScalar(SUN_DISTANCE + 5)
    this.sunGlow.scale.setScalar((isDay ? 210 + low * 260 : 110))
    glowMat.color.copy(this.sunColor).lerp(this.tmp.set('#ff9a6a'), isDay ? low * 0.5 : 0)
    glowMat.opacity = clear * (isDay ? 0.35 + low * 0.45 : 0.18)
    this.sunGlow.visible = glowMat.opacity > 0.01

    // The light comes from where the sun is; by night from the moon. Never too low, for the shadows' sake.
    const lightElevation = Math.max(LIGHT_MIN_ELEVATION, elevation)
    this.sunLight.position
      .set(Math.sin(bearing) * Math.cos(lightElevation), Math.sin(lightElevation), -Math.cos(bearing) * Math.cos(lightElevation))
      .multiplyScalar(100)
      .add(this.sunLight.target.position)

    ;(this.stars.material as THREE.PointsMaterial).opacity = Math.max(this.space, this.night * Math.max(0, 1 - this.cloud * 1.3) * (1 - fogginess))
    for (const hill of this.hills) hill.visible = this.space < 0.5

    const haze = Math.min(1, Math.max(0, (430 - this.visibility) / 250))
    this.hills.forEach((hill, i) => {
      const mat = hill.material as THREE.MeshBasicMaterial
      mat.color.copy(this.top).lerp(this.horizon, 0.45 + i * 0.25).lerp(this.horizon, haze)
    })

    this.cloudMaterial.color.set('#ffffff').lerp(this.tmp.set('#b9b6d0'), this.dim).multiplyScalar((0.55 + ambient * 0.45) * gloom)
    this.cloudMaterial.emissive.copy(this.horizon).multiplyScalar(0.32)
    for (const c of this.clouds) {
      c.mesh.position.x += c.speed * dt
      if (c.mesh.position.x > 440) c.mesh.position.x = -440
      const target = Math.min(1, Math.max(0, (this.cloud - c.threshold) * 6 + 0.5))
      c.shown += (target - c.shown) * Math.min(1, dt * 0.5)
      const next = c.shown
      // Under full cover the clouds swell and merge into one deck.
      c.mesh.scale.setScalar(Math.max(0.0001, next * c.size * (1 + Math.max(0, this.cloud - 0.6) * 3.2) * (1 - this.space)))
      c.mesh.visible = next > 0.01 && this.space < 0.97
    }

    const dropMat = this.drops.material as THREE.LineBasicMaterial
    const blowing = this.weather === 'snowstorm'
    this.storm += ((blowing ? 1 : 0) - this.storm) * Math.min(1, dt * 0.25)
    this.snow += ((this.snowing || blowing ? 1 : 0) - this.snow) * Math.min(1, dt * 0.4)
    // In the snow the rain falls as snow.
    dropMat.opacity = this.rain * 0.75 * (1 - this.snow) * (1 - this.space)
    this.drops.visible = dropMat.opacity > 0.02
    this.flakes.visible = this.snow > 0.02
    this.wet = this.rain * (1 - this.snow) * (1 - this.space)
    if (this.flakes.visible) {
      const flakeMat = this.flakes.material as THREE.PointsMaterial
      flakeMat.opacity = this.snow * 0.95
      flakeMat.size = 0.085 + this.storm * 0.06
      const p = this.flakePos
      const fall = (1.3 + this.rain * 1.2) * dt
      // In a storm the snow comes at the rider almost level, and from a little to one side.
      const drift = (speed + this.storm * 30) * dt
      const cross = this.storm * 5 * dt
      this.flakeTime += dt
      for (let i = 0; i < FLAKES; i++) {
        const o = i * 3
        p[o] += Math.sin(this.flakeTime * 1.3 + i) * 0.35 * dt + cross
        p[o + 1] -= fall * (0.7 + (i % 5) * 0.12)
        p[o + 2] += drift * (0.8 + (i % 7) * 0.06)
        if (p[o] > 15) p[o] -= 30
        if (p[o + 1] < 0) p[o + 1] += 10
        if (p[o + 2] > 6) p[o + 2] -= 36
      }
      this.flakes.geometry.attributes.position.needsUpdate = true
    }
    if (this.drops.visible) {
      const fall = 19 * dt
      const drift = speed * dt
      const p = this.dropPos
      for (let i = 0; i < RAIN_DROPS; i++) {
        const o = i * 6
        p[o + 1] -= fall
        p[o + 4] -= fall
        p[o + 2] += drift
        p[o + 5] += drift
        // Streaks lean back the faster you ride.
        p[o + 5] = p[o + 2] - 0.1 - speed * 0.028
        if (p[o + 1] < 0 || p[o + 2] > 6) this.resetDrop(i, p[o + 2] > 6)
      }
      this.drops.geometry.attributes.position.needsUpdate = true
    }
  }
}
