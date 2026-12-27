import * as THREE from 'three'

/** How many times the bloom halves the picture. More levels spread the glow wider. */
const LEVELS = 5
/** Anything brighter than this starts to glow a little. Lights, which go past 1, glow properly. */
const BLOOM_THRESHOLD = 0.82
/** How strongly the glow is added back: kept low, so daylight scenery only softens a touch. */
const BLOOM_STRENGTH = 0.32
/** How many lights can throw flares at once; the strongest win. */
const MAX_FLARES = 24
/** Overall strength of the lens flares. */
const FLARE_STRENGTH = 1

/** A light that throws a lens flare. Put it on an object's `userData.flare`; the object's position is the light. */
export interface Flare {
  color: THREE.Color
  /** How strong the flare is, 0..1. Can be changed every frame. */
  strength: number
  /** Distance in metres at which the flare has faded to half; 0 for no fading (the sun). */
  range: number
  /** Only flares at night, as the dark comes on. */
  night?: boolean
  /** The way the light shines, in the object's own space: it flares only when pointing at the eye. */
  facing?: THREE.Vector3
}

/** Adds a flaring light to `parent`, at `position` in the parent's own space. */
export function addFlare(parent: THREE.Object3D, position: THREE.Vector3Like, flare: Flare): THREE.Object3D {
  const o = new THREE.Object3D()
  o.position.set(position.x, position.y, position.z)
  o.userData.flare = flare
  parent.add(o)
  return o
}

const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'

const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NoBlending) =>
  new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending })

/** Smears the picture outwards from the point the road disappears to, more towards the edges. */
const radialBlur = pass(
  `uniform sampler2D map;
  uniform vec2 centre;
  uniform float strength;
  varying vec2 vUv;
  void main() {
    if (strength < 0.0005) { gl_FragColor = texture2D(map, vUv); return; }
    vec2 away = vUv - centre;
    // Nothing near the vanishing point, where things barely move across the screen.
    float amount = strength * smoothstep(0.08, 0.75, length(away));
    vec4 sum = vec4(0.0);
    for (int i = 0; i < 14; i++) sum += texture2D(map, vUv - away * amount * (float(i) / 13.0));
    gl_FragColor = sum / 14.0;
  }`,
  { map: { value: null }, centre: { value: new THREE.Vector2(0.5, 0.6) }, strength: { value: 0 } },
)

/** Keeps only the bright parts, at a quarter of the pixels, softly so there is no hard edge where glow begins. */
const brightPass = pass(
  `uniform sampler2D map;
  uniform vec2 texel;
  uniform float threshold;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(map, vUv + texel * vec2(-0.5, -0.5)).rgb + texture2D(map, vUv + texel * vec2(0.5, -0.5)).rgb
           + texture2D(map, vUv + texel * vec2(-0.5, 0.5)).rgb + texture2D(map, vUv + texel * vec2(0.5, 0.5)).rgb;
    c = min(c * 0.25, vec3(6.0));
    float bright = max(c.r, max(c.g, c.b));
    float knee = threshold * 0.5;
    float soft = clamp(bright - threshold + knee, 0.0, 2.0 * knee);
    soft = soft * soft / (4.0 * knee + 1e-4);
    float keep = max(soft, bright - threshold) / max(bright, 1e-4);
    gl_FragColor = vec4(c * keep, 1.0);
  }`,
  { map: { value: null }, texel: { value: new THREE.Vector2() }, threshold: { value: BLOOM_THRESHOLD } },
)

/** Halves the picture, averaging a little wider than the pixels it replaces. */
const downsample = pass(
  `uniform sampler2D map;
  uniform vec2 texel;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(map, vUv).rgb * 4.0;
    c += texture2D(map, vUv + texel * vec2(-1.0, -1.0)).rgb;
    c += texture2D(map, vUv + texel * vec2(1.0, -1.0)).rgb;
    c += texture2D(map, vUv + texel * vec2(-1.0, 1.0)).rgb;
    c += texture2D(map, vUv + texel * vec2(1.0, 1.0)).rgb;
    gl_FragColor = vec4(c / 8.0, 1.0);
  }`,
  { map: { value: null }, texel: { value: new THREE.Vector2() } },
)

/** Spreads a smaller level back over the bigger one, adding to it. */
const upsample = pass(
  `uniform sampler2D map;
  uniform vec2 texel;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(map, vUv + texel * vec2(-1.0, 0.0)).rgb * 2.0;
    c += texture2D(map, vUv + texel * vec2(1.0, 0.0)).rgb * 2.0;
    c += texture2D(map, vUv + texel * vec2(0.0, -1.0)).rgb * 2.0;
    c += texture2D(map, vUv + texel * vec2(0.0, 1.0)).rgb * 2.0;
    c += texture2D(map, vUv + texel * vec2(-1.0, -1.0)).rgb;
    c += texture2D(map, vUv + texel * vec2(1.0, -1.0)).rgb;
    c += texture2D(map, vUv + texel * vec2(-1.0, 1.0)).rgb;
    c += texture2D(map, vUv + texel * vec2(1.0, 1.0)).rgb;
    gl_FragColor = vec4(c / 12.0, 1.0);
  }`,
  { map: { value: null }, texel: { value: new THREE.Vector2() } },
  THREE.AdditiveBlending,
)

const flareUniforms = () => ({
  count: { value: 0 },
  lights: { value: Array.from({ length: MAX_FLARES }, () => new THREE.Vector3()) },
  colors: { value: Array.from({ length: MAX_FLARES }, () => new THREE.Color()) },
})

/**
 * How much of each light can be seen: one pixel per light, looking at the scenery where the light
 * should be. Something in front of it (a tree, a building, a truck) is darker, and hides the flare.
 */
const visibility = pass(
  `uniform sampler2D map;
  uniform vec2 texel;
  uniform int count;
  uniform vec3 lights[${MAX_FLARES}];
  varying vec2 vUv;
  float lit(vec2 uv) {
    vec3 c = texture2D(map, uv).rgb;
    return smoothstep(0.6, 0.95, max(c.r, max(c.g, c.b)));
  }
  void main() {
    int i = int(gl_FragCoord.x);
    if (i >= count) { gl_FragColor = vec4(0.0); return; }
    vec2 at = lights[i].xy;
    float seen = lit(at) * 2.0;
    seen += lit(at + texel * vec2(1.5, 0.0)) + lit(at - texel * vec2(1.5, 0.0));
    seen += lit(at + texel * vec2(0.0, 1.5)) + lit(at - texel * vec2(0.0, 1.5));
    gl_FragColor = vec4(min(1.0, seen / 3.0));
  }`,
  { map: { value: null }, texel: { value: new THREE.Vector2() }, ...flareUniforms() },
)

/**
 * Lens flares, drawn at half size: round each light a soft glare and a horizontal streak, and a string
 * of tinted ghosts mirrored through the middle of the picture, like light bouncing inside glasses.
 */
const flares = pass(
  `uniform sampler2D seen;
  uniform int count;
  uniform vec3 lights[${MAX_FLARES}];
  uniform vec3 colors[${MAX_FLARES}];
  uniform float aspect;
  uniform float strength;
  varying vec2 vUv;
  float disc(vec2 p, vec2 at, float r, float soft) {
    vec2 d = (p - at) * vec2(aspect, 1.0);
    return smoothstep(r, r * soft, length(d));
  }
  void main() {
    const float place[5] = float[5](-0.35, -0.75, -1.2, 0.45, 1.6);
    const float size[5] = float[5](0.03, 0.05, 0.035, 0.018, 0.07);
    const vec3 tint[5] = vec3[5](vec3(1.0, 0.6, 0.35), vec3(0.4, 0.75, 1.0), vec3(0.7, 1.0, 0.55), vec3(1.0, 0.55, 0.9), vec3(0.55, 0.6, 1.0));
    vec3 sum = vec3(0.0);
    for (int i = 0; i < ${MAX_FLARES}; i++) {
      if (i >= count) break;
      float s = lights[i].z * texelFetch(seen, ivec2(i, 0), 0).r;
      if (s < 0.002) continue;
      vec2 at = lights[i].xy;
      vec3 col = colors[i];
      vec2 d = (vUv - at) * vec2(aspect, 1.0);
      // Glare: a tight bright core in a wide faint one.
      float glare = exp(-dot(d, d) * 900.0) * 0.9 + exp(-length(d) * 30.0) * 0.08;
      // Streak: long and thin, sideways through the light.
      float streak = exp(-abs(d.y) * 260.0) * exp(-abs(d.x) * 6.0) * 0.25;
      vec3 light = col * (glare + streak);
      // Ghosts along the line from the light through the middle of the picture.
      vec2 axis = at - vec2(0.5);
      for (int k = 0; k < 5; k++) {
        vec2 g = vec2(0.5) + axis * place[k];
        light += mix(col, tint[k], 0.7) * disc(vUv, g, size[k], 0.55) * 0.07;
      }
      sum += light * s;
    }
    gl_FragColor = vec4(sum * strength, 1.0);
  }`,
  { seen: { value: null }, aspect: { value: 1 }, strength: { value: FLARE_STRENGTH }, ...flareUniforms() },
)

/** The picture as the eye gets it: the frame, its glow, and the flares. */
const finish = pass(
  `uniform sampler2D map;
  uniform sampler2D bloom;
  uniform sampler2D flare;
  uniform float bloomStrength;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(map, vUv).rgb;
    c += texture2D(bloom, vUv).rgb * bloomStrength;
    c += texture2D(flare, vUv).rgb;
    gl_FragColor = vec4(min(c, vec3(1.0)), 1.0);
    #include <colorspace_fragment>
  }`,
  { map: { value: null }, bloom: { value: null }, flare: { value: null }, bloomStrength: { value: BLOOM_STRENGTH } },
)

const target = (samples = 0) =>
  new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples, depthBuffer: samples > 0 })

interface Candidate {
  x: number
  y: number
  strength: number
  color: THREE.Color
}

/**
 * Draws the world in high range, then: motion blur on the scenery, the cockpit sharp on top,
 * a soft glow round anything bright, and lens flares from the lights.
 */
export class PostFX {
  /** The scenery on its own, before it is blurred and the cockpit drawn over it. */
  private scenery = target(4)
  /** The whole frame, before glow and flares. */
  private frame = target(4)
  private levels = Array.from({ length: LEVELS }, () => target())
  private seen = target()
  private flare = target()
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), finish)
  private scene = new THREE.Scene()
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private candidates: Candidate[] = []
  private worldPos = new THREE.Vector3()
  private toEye = new THREE.Vector3()
  private aim = new THREE.Vector3()
  private eye = new THREE.Vector3()
  private quat = new THREE.Quaternion()

  constructor(private renderer: THREE.WebGLRenderer) {
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
    this.seen.setSize(MAX_FLARES, 1)
  }

  setSize(width: number, height: number, blurCentre: THREE.Vector2) {
    this.scenery.setSize(width, height)
    this.frame.setSize(width, height)
    let w = width
    let h = height
    for (const level of this.levels) {
      w = Math.max(1, Math.floor(w / 2))
      h = Math.max(1, Math.floor(h / 2))
      level.setSize(w, h)
    }
    this.flare.setSize(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2)))
    radialBlur.uniforms.centre.value.copy(blurCentre)
    flares.uniforms.aspect.value = width / height
  }

  private draw(material: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = material
    this.renderer.setRenderTarget(to)
    this.renderer.render(this.scene, this.camera)
  }

  /** Finds the lights in view and how strongly each should flare. */
  private gatherFlares(scene: THREE.Scene, camera: THREE.Camera, night: number) {
    const list = this.candidates
    list.length = 0
    camera.getWorldPosition(this.eye)
    scene.traverseVisible((o) => {
      const f = o.userData.flare as Flare | undefined
      if (!f) return
      let s = f.strength * (f.night ? night : 1)
      if (s < 0.005) return
      const p = o.getWorldPosition(this.worldPos)
      const distance = p.distanceTo(this.eye)
      if (f.range > 0) s /= 1 + (distance / f.range) ** 2
      if (f.facing) {
        const aim = this.aim.copy(f.facing).applyQuaternion(o.getWorldQuaternion(this.quat))
        const toward = aim.dot(this.toEye.copy(this.eye).sub(p).divideScalar(Math.max(distance, 1e-3)))
        s *= Math.max(0, toward) ** 2
      }
      if (s < 0.005) return
      p.project(camera)
      if (p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) return
      list.push({ x: p.x * 0.5 + 0.5, y: p.y * 0.5 + 0.5, strength: s, color: f.color })
    })
    list.sort((a, b) => b.strength - a.strength)
    const count = Math.min(MAX_FLARES, list.length)
    for (const u of [visibility.uniforms, flares.uniforms]) {
      u.count.value = count
      for (let i = 0; i < count; i++) {
        u.lights.value[i].set(list[i].x, list[i].y, list[i].strength)
        u.colors.value[i].copy(list[i].color)
      }
    }
    return count
  }

  /**
   * `blur` is 0..1. Things on `sharpLayer` are kept out of the blur and drawn over it.
   * `night` is 0..1, for lights that only flare in the dark. The camera's layers are left as they were found.
   */
  render(scene: THREE.Scene, camera: THREE.Camera, blur: number, sharpLayer: number, night: number) {
    const r = this.renderer
    const layers = camera.layers.mask
    // The scenery on its own, blurred, then the bike and hands sharp on top of it.
    camera.layers.set(0)
    r.setRenderTarget(this.scenery)
    r.render(scene, camera)
    radialBlur.uniforms.map.value = this.scenery.texture
    radialBlur.uniforms.strength.value = blur * 0.085
    this.draw(radialBlur, this.frame)
    camera.layers.set(sharpLayer)
    r.setRenderTarget(this.frame)
    r.autoClear = false
    r.shadowMap.autoUpdate = false
    r.clearDepth()
    r.render(scene, camera)
    r.autoClear = true
    r.shadowMap.autoUpdate = true
    camera.layers.mask = layers

    const texel = (t: THREE.WebGLRenderTarget, v: THREE.Vector2) => v.set(1 / t.width, 1 / t.height)

    // Flares come from the lights in the scenery, not the rider's own lamp right in front of the eyes.
    const count = this.gatherFlares(scene, camera, night)
    if (count > 0) {
      visibility.uniforms.map.value = this.scenery.texture
      texel(this.scenery, visibility.uniforms.texel.value)
      this.draw(visibility, this.seen)
    }
    flares.uniforms.seen.value = this.seen.texture
    this.draw(flares, this.flare)

    // Glow: the bright parts, halved again and again, then added back up from the smallest.
    brightPass.uniforms.map.value = this.frame.texture
    texel(this.frame, brightPass.uniforms.texel.value)
    this.draw(brightPass, this.levels[0])
    for (let i = 1; i < LEVELS; i++) {
      downsample.uniforms.map.value = this.levels[i - 1].texture
      texel(this.levels[i - 1], downsample.uniforms.texel.value)
      this.draw(downsample, this.levels[i])
    }
    r.autoClear = false
    for (let i = LEVELS - 1; i > 0; i--) {
      upsample.uniforms.map.value = this.levels[i].texture
      texel(this.levels[i], upsample.uniforms.texel.value)
      this.draw(upsample, this.levels[i - 1])
    }
    r.autoClear = true

    finish.uniforms.map.value = this.frame.texture
    finish.uniforms.bloom.value = this.levels[0].texture
    finish.uniforms.flare.value = this.flare.texture
    this.draw(finish, null)
  }
}
