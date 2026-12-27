/** Almost all sound is synthesised with Web Audio; the few recorded samples live in public/sounds. */
const SAMPLES: Record<string, string> = { avalanche: '/sounds/avalanche.mp3', landing: '/sounds/landing.mp3', foghorn: '/sounds/foghorn.mp3', moo: '/sounds/moo.mp3', neigh: '/sounds/neigh.mp3', explosion: '/sounds/explosion.mp3', dragon: '/sounds/dragon.mp3', eagle: '/sounds/eagle.mp3', fireworks: '/sounds/fireworks.mp3', chainsaw: '/sounds/chainsaw.mp3', techno: '/sounds/techno.mp3', train: '/sounds/train.mp3', croak: '/sounds/croak.mp3', sword: '/sounds/sword.mp3', strike: '/sounds/strike.mp3', handsaw: '/sounds/handsaw.mp3', mariachi: '/sounds/mariachi.mp3', bigstep: '/sounds/bigstep.mp3' }
/**
 * Samples that run continuously while a sight keeps asking for them, at the volume and pan it last asked for.
 * Until one has loaded, a synthesised sound stands in every `every` seconds.
 */
const LOOPS: Record<string, { fallback: string; every: number }> = {
  chainsaw: { fallback: 'saw', every: 1.6 },
  techno: { fallback: 'kick', every: 60 / 124 },
  train: { fallback: 'clack', every: 0.45 },
  handsaw: { fallback: 'saw', every: 1.3 },
  mariachi: { fallback: 'brass', every: 0.9 },
}

export class Sound {
  muted = localStorage.getItem('rando.muted') === '1'

  private ctx?: AudioContext
  private master?: GainNode
  private wind?: { gain: GainNode; filter: BiquadFilterNode }
  private rain?: GainNode
  private car?: { gain: GainNode; filter: BiquadFilterNode }
  private nextTick = 0
  private nextChirp = 3
  private nextMoo = 3
  private nextNeigh = 6
  /** Out in space (on the Moon): no air, so nothing at all is heard. */
  private silent = false
  private samples: Record<string, AudioBuffer> = {}
  /** When each sample that is playing will end, in audio-clock seconds. */
  private playingUntil: Record<string, number> = {}
  private loops: Record<string, { gain: GainNode; panner: StereoPannerNode; src: AudioBufferSourceNode; heard: number }> = {}
  private nextLoopFallback: Record<string, number> = {}

  /** Browsers only allow audio after a click or key press, so call this from one. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    const Ctx = window.AudioContext || (window as any).webkitAudioContext
    if (!Ctx) return
    const ctx = (this.ctx = new Ctx())
    this.master = ctx.createGain()
    this.master.gain.value = this.muted || this.silent ? 0 : 0.8
    this.master.connect(ctx.destination)
    for (const [name, url] of Object.entries(SAMPLES)) {
      fetch(url)
        .then((r) => r.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => (this.samples[name] = buffer))
        .catch(() => {})
    }

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const loop = (type: BiquadFilterType, freq: number, q: number) => {
      const src = ctx.createBufferSource()
      src.buffer = noise
      src.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = type
      filter.frequency.value = freq
      filter.Q.value = q
      const gain = ctx.createGain()
      gain.gain.value = 0
      src.connect(filter).connect(gain).connect(this.master!)
      src.start()
      return { gain, filter }
    }
    this.wind = loop('bandpass', 500, 0.6)
    this.rain = loop('highpass', 3500, 0.3).gain
    this.car = loop('lowpass', 300, 0.8)
  }

  setMuted(muted: boolean) {
    this.muted = muted
    localStorage.setItem('rando.muted', muted ? '1' : '0')
    this.applyVolume(0.05)
  }

  /** Silence everything while in space; the sound fades back in on return to Earth. */
  setSilent(silent: boolean) {
    if (silent === this.silent) return
    this.silent = silent
    this.applyVolume(silent ? 0.15 : 0.6)
  }

  private applyVolume(fade: number) {
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted || this.silent ? 0 : 0.8, this.ctx.currentTime, fade)
  }

  /** Called every frame with what is going on in the world. */
  update(dt: number, speed: number, rain: number, carNearness: number, birdsong: boolean) {
    const ctx = this.ctx
    if (!ctx || !this.wind || !this.rain || !this.car) return
    const now = ctx.currentTime
    this.wind.gain.gain.setTargetAtTime(Math.min(0.22, 0.02 + speed * 0.012), now, 0.3)
    this.wind.filter.frequency.setTargetAtTime(350 + speed * 45, now, 0.3)
    this.rain.gain.setTargetAtTime(rain * 0.14, now, 0.5)
    this.car.gain.gain.setTargetAtTime(Math.pow(carNearness, 2.5) * 0.7, now, 0.08)
    this.car.filter.frequency.setTargetAtTime(180 + carNearness * 900, now, 0.08)

    // Loops nobody has asked for lately fade out and stop.
    for (const [name, l] of Object.entries(this.loops)) {
      if (now - l.heard < 0.3) continue
      l.gain.gain.setTargetAtTime(0, now, 0.3)
      l.src.stop(now + 1.5)
      delete this.loops[name]
    }

    // Freehub and chain: a soft tick that speeds up with the bike.
    this.nextTick -= dt
    if (this.nextTick <= 0 && speed > 0.5) {
      this.nextTick = 1.6 / speed
      this.tone(2400 + Math.random() * 300, 0.012, 0.015, 'square')
    }

    this.nextChirp -= dt
    if (this.nextChirp <= 0) {
      this.nextChirp = 4 + Math.random() * 9
      if (birdsong) this.chirp()
    }
  }

  private tone(freq: number, duration: number, volume: number, type: OscillatorType = 'sine', slideTo?: number, delay = 0) {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const t = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(gain).connect(this.master)
    osc.start(t)
    osc.stop(t + duration + 0.02)
  }

  private burst(duration: number, volume: number, freq: number, delay = 0) {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const t = ctx.currentTime + delay
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length)
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = freq
    const gain = ctx.createGain()
    gain.gain.value = volume
    src.connect(filter).connect(gain).connect(this.master)
    src.start(t)
  }

  private chirp() {
    const base = 2600 + Math.random() * 1600
    const notes = 2 + Math.floor(Math.random() * 4)
    for (let i = 0; i < notes; i++) this.tone(base * (1 + Math.random() * 0.3), 0.09, 0.03, 'sine', base * 0.8, i * 0.13)
  }

  /** Tap on a food button. */
  click() {
    this.tone(660, 0.07, 0.06, 'triangle', 880)
  }

  /** The bite itself: a gulp for drinks, a crunch for everything else. */
  eat(foodId: string) {
    if (foodId === 'energiajuoma') {
      // Can cracking open, then a long gulp.
      this.burst(0.25, 0.3, 5200)
      for (let i = 0; i < 3; i++) this.tone(500 - i * 20, 0.13, 0.13, 'sine', 230, 0.3 + i * 0.17)
    } else if (foodId === 'vesi' || foodId === 'vaniljakastike') {
      this.tone(520, 0.13, 0.14, 'sine', 240)
      this.tone(480, 0.13, 0.12, 'sine', 220, 0.17)
    } else {
      // Chewing with relish: "mums mums".
      this.mums(0)
      this.mums(0.34)
    }
  }

  /**
   * One cartoon "mums": a hummed voice whose mouth opens and shuts (m-u-m), ending on a little "s".
   * The voice is a buzzy low note; the mouth is a filter that lets more of it through while open.
   */
  private mums(delay: number) {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const t = ctx.currentTime + delay
    const pitch = 135 + Math.random() * 25
    const voice = ctx.createOscillator()
    voice.type = 'sawtooth'
    voice.frequency.setValueAtTime(pitch, t)
    voice.frequency.linearRampToValueAtTime(pitch * 1.18, t + 0.09)
    voice.frequency.linearRampToValueAtTime(pitch * 0.9, t + 0.24)
    const mouth = ctx.createBiquadFilter()
    mouth.type = 'lowpass'
    mouth.Q.value = 5
    mouth.frequency.setValueAtTime(260, t)
    mouth.frequency.linearRampToValueAtTime(260, t + 0.05)
    mouth.frequency.linearRampToValueAtTime(680, t + 0.11)
    mouth.frequency.linearRampToValueAtTime(250, t + 0.2)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.2, t + 0.03)
    gain.gain.setValueAtTime(0.2, t + 0.2)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26)
    voice.connect(mouth).connect(gain).connect(this.master)
    voice.start(t)
    voice.stop(t + 0.28)
    this.burst(0.07, 0.07, 6500, delay + 0.23)
  }

  /** An airliner passing right overhead: a rising whine over a long roar. */
  jet() {
    // The recording is trimmed so its loudest roar lands as the plane passes overhead, about 2.2 s in.
    if (this.sample('landing', 1)) return
    this.burst(7, 0.9, 260, 0.6)
    this.burst(6, 0.5, 900, 1.2)
    this.tone(700, 3.2, 0.05, 'sawtooth', 2400, 0.2)
    this.tone(2400, 3.5, 0.04, 'sawtooth', 500, 3.2)
  }

  /** Now and then a cow moos or a horse whinnies in a nearby pasture; each is 0..1 for the closest herd. */
  pasture(dt: number, cows: number, horses: number) {
    this.nextMoo -= dt
    if (this.nextMoo <= 0) {
      this.nextMoo = 4 + Math.random() * 8
      if (cows > 0.05) this.effect('moo', cows * (0.6 + Math.random() * 0.4))
    }
    // Horses are quieter company than cows.
    this.nextNeigh -= dt
    if (this.nextNeigh <= 0) {
      this.nextNeigh = 7 + Math.random() * 10
      if (horses > 0.05) this.effect('neigh', horses * (0.6 + Math.random() * 0.4))
    }
  }

  /**
   * Keeps a looping sample going at volume `v` and stereo position `pan`: call it every frame while
   * the source is in earshot. Both glide to each new value, and once the calls stop the sound fades out on its own.
   */
  private loop(name: string, v: number, pan: number): void {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const buffer = this.samples[name]
    if (!buffer) {
      // Not loaded yet: the synthesised stand-in, now and then.
      const { fallback, every } = LOOPS[name]
      if (ctx.currentTime < (this.nextLoopFallback[name] ?? 0)) return
      this.nextLoopFallback[name] = ctx.currentTime + every
      return this.effect(fallback, v)
    }
    let l = this.loops[name]
    if (!l) {
      const src = ctx.createBufferSource()
      src.buffer = buffer
      src.loop = true
      const gain = ctx.createGain()
      gain.gain.value = 0
      const panner = ctx.createStereoPanner()
      panner.pan.value = pan
      src.connect(gain).connect(panner).connect(this.master)
      // Start somewhere in the middle, so it does not always begin the same way.
      src.start(0, Math.random() * buffer.duration)
      l = this.loops[name] = { gain, panner, src, heard: 0 }
    }
    l.heard = ctx.currentTime
    l.gain.gain.setTargetAtTime(v, ctx.currentTime, 0.15)
    l.panner.pan.setTargetAtTime(pan, ctx.currentTime, 0.1)
  }

  /** Plays a recorded sample if it has loaded; false means fall back to the synthesised sound. */
  private sample(name: string, volume: number, delay = 0, pan = 0) {
    const ctx = this.ctx
    const buffer = this.samples[name]
    if (!ctx || !this.master || !buffer) return false
    const src = ctx.createBufferSource()
    src.buffer = buffer
    // Animals never say it the same way twice.
    if (name === 'moo' || name === 'neigh' || name === 'eagle' || name === 'sword' || name === 'bigstep') src.playbackRate.value = 0.88 + Math.random() * 0.24
    // A choir of frogs of every size: big ones low, small ones high.
    if (name === 'croak') src.playbackRate.value = 0.75 + Math.random() * 0.6
    const gain = ctx.createGain()
    gain.gain.value = volume
    const panner = ctx.createStereoPanner()
    panner.pan.value = pan
    src.connect(gain).connect(panner).connect(this.master)
    src.start(ctx.currentTime + delay)
    this.playingUntil[name] = ctx.currentTime + delay + buffer.duration / src.playbackRate.value
    return true
  }

  /** Sounds of the rarer sights along the road. `v` is how near it is, 0..1; `pan` is -1 left to 1 right. */
  effect(name: string, v = 1, pan = 0): void {
    if (v <= 0.01) return
    if (LOOPS[name]) return this.loop(name, v, pan)
    // The fireworks recording has bangs of its own; single synthesised ones would only clutter it.
    if (name === 'firework' && this.ctx && (this.playingUntil.fireworks ?? 0) > this.ctx.currentTime) return
    // A distant blast is seen before it is heard.
    if (this.sample(name, v, name === 'explosion' ? 1.2 : 0, pan)) return
    const n = (d: number, vol: number, f: number, delay = 0) => this.burst(d, vol * v, f, delay)
    const o = (f: number, d: number, vol: number, type: OscillatorType = 'sine', to?: number, delay = 0) => this.tone(f, d, vol * v, type, to, delay)
    switch (name) {
      case 'kick': o(150, 0.22, 0.3, 'sine', 42); break
      case 'hat': n(0.05, 0.12, 7000); break
      case 'synth': for (let i = 0; i < 4; i++) o([220, 262, 330, 262][i], 0.1, 0.05, 'sawtooth', undefined, i * 0.114); break
      case 'strum': for (let i = 0; i < 4; i++) o([196, 247, 294, 392][i], 0.5, 0.035, 'triangle', undefined, i * 0.025); break
      case 'chop': n(0.06, 0.35, 180); break
      case 'gun': n(0.04, 0.12, 1800); break
      case 'clang': case 'sword': o(1900, 0.25, 0.07, 'square', 1500); o(2850, 0.18, 0.04, 'triangle'); n(0.04, 0.2, 4000); break
      case 'saw': o(310, 1.3, 0.05, 'sawtooth', 520); n(1.3, 0.12, 2600); break
      case 'crack': for (let i = 0; i < 4; i++) n(0.06, 0.4, 1200 + i * 300, i * 0.12); break
      case 'thud': o(90, 0.4, 0.4, 'sine', 35); n(0.5, 0.3, 300); break
      case 'stomp': case 'bigstep': o(70, 0.5, 0.5, 'sine', 28); n(0.5, 0.35, 120); break
      case 'strike': n(0.06, 0.4, 1200); n(0.06, 0.4, 1500, 0.12); o(60, 1.6, 0.35, 'sine', 24, 1.2); n(3.5, 0.5, 110, 1.2); break
      case 'boom': case 'explosion': o(60, 1.6, 0.5, 'sine', 24, 1.2); n(3.5, 0.7, 110, 1.2); n(2.5, 0.3, 400, 1.3); break
      case 'rumble': case 'avalanche': n(9, 0.5, 80); n(8, 0.25, 220, 0.5); break
      case 'roar': case 'dragon': o(160, 1.6, 0.16, 'sawtooth', 70); o(233, 1.4, 0.1, 'sawtooth', 95); n(1.6, 0.4, 500); break
      case 'howl': o(330, 1.8, 0.07, 'sine', 520); o(520, 1.2, 0.06, 'sine', 380, 1.7); break
      case 'horn': case 'foghorn': o(110, 2.2, 0.14, 'sawtooth'); o(165, 2.2, 0.08, 'sawtooth'); break
      case 'splash': n(1.2, 0.5, 1800); n(0.8, 0.3, 500, 0.1); break
      case 'ufo': o(600, 3, 0.04, 'sine', 900); o(905, 3, 0.03, 'sine', 610); break
      case 'motorbike': o(90, 4, 0.1, 'sawtooth', 240); o(180, 4, 0.05, 'square', 480); break
      case 'jetpass': n(4, 0.8, 400); o(1800, 3, 0.03, 'sawtooth', 400); break
      case 'jingle': for (let i = 0; i < 8; i++) o([784, 659, 784, 880, 784, 659, 523, 587][i], 0.16, 0.05, 'square', undefined, i * 0.17); break
      case 'siren': for (let i = 0; i < 4; i++) o(i % 2 ? 620 : 820, 0.42, 0.07, 'square', undefined, i * 0.42); break
      case 'bells': for (let i = 0; i < 6; i++) o([1318, 1046, 1175, 784, 1046, 1318][i], 0.9, 0.05, 'sine', undefined, i * 0.3); break
      case 'sleigh': for (let i = 0; i < 10; i++) o(2600 + (i % 2) * 400, 0.08, 0.03, 'triangle', undefined, i * 0.16); break
      case 'moo': o(140, 1.3, 0.12, 'sawtooth', 100); break
      case 'neigh': o(900, 0.9, 0.04, 'sawtooth', 600); break
      case 'baa': o(420, 0.5, 0.06, 'sawtooth', 380); o(430, 0.5, 0.04, 'square', 370, 0.03); break
      case 'croak': o(110, 0.16, 0.1, 'square', 190); break
      case 'accordion': for (let i = 0; i < 4; i++) { o([262, 330, 392, 330][i], 0.42, 0.035, 'sawtooth', undefined, i * 0.42); o([131, 196, 131, 196][i], 0.2, 0.04, 'square', undefined, i * 0.42) } break
      case 'brass': for (let i = 0; i < 4; i++) o([392, 392, 523, 659][i], 0.2, 0.06, 'sawtooth', undefined, i * 0.22); break
      case 'drum': o(120, 0.15, 0.25, 'sine', 60); n(0.08, 0.2, 2500); break
      case 'trainhorn': o(311, 1.8, 0.1, 'sawtooth'); o(370, 1.8, 0.1, 'sawtooth'); o(466, 1.8, 0.07, 'sawtooth'); break
      case 'clack': n(0.05, 0.25, 500); n(0.05, 0.25, 500, 0.12); break
      case 'fireworks': break
      case 'firework': n(0.5, 0.2, 3000); o(90, 0.5, 0.35, 'sine', 40, 0.5); n(1.2, 0.3, 5000, 0.5); break
      case 'hum': o(55, 5, 0.12, 'sine'); o(82.5, 5, 0.06, 'sine'); break
      case 'screech': case 'eagle': o(2400, 0.6, 0.05, 'sawtooth', 1500); break
      case 'whoosh': n(1.6, 0.5, 900); break
      case 'cheers': n(1.5, 0.25, 1600); for (let i = 0; i < 5; i++) o(500 + Math.random() * 400, 0.3, 0.03, 'triangle', 700, i * 0.15); break
      case 'crane': o(620, 0.35, 0.05, 'sawtooth', 820); o(830, 0.3, 0.04, 'sawtooth', 640, 0.4); break
      case 'ahooga': o(330, 0.25, 0.1, 'sawtooth', 520); o(520, 0.5, 0.1, 'sawtooth', 300, 0.25); break
      case 'snap': n(0.03, 0.4, 3500); n(0.04, 0.25, 1500, 0.06); break
      case 'snore': n(1.1, 0.25, 220); o(90, 1.1, 0.06, 'sawtooth', 70); o(900, 0.7, 0.015, 'sine', 600, 1.5); break
      case 'hoot': o(360, 0.35, 0.09, 'sine', 330); o(340, 0.2, 0.08, 'sine', 320, 0.5); o(340, 0.6, 0.09, 'sine', 300, 0.8); break
      case 'squeak': o(3200, 0.07, 0.03, 'sine', 4200); o(3600, 0.06, 0.025, 'sine', 2800, 0.09); break
      case 'hiss': n(0.9, 0.3, 6000); break
      case 'eerie': o(440, 4, 0.03, 'sine', 415); o(660, 4, 0.02, 'sine', 700); o(220, 4, 0.03, 'triangle', 233); break
      case 'alphorn': for (let i = 0; i < 4; i++) o([131, 196, 262, 196][i], 1.1, 0.09, 'triangle', undefined, i * 1.0); break
      case 'woof': o(240, 0.14, 0.14, 'sawtooth', 130); n(0.1, 0.3, 500); o(230, 0.14, 0.12, 'sawtooth', 120, 0.3); n(0.1, 0.25, 500, 0.3); break
      case 'launch': n(14, 0.8, 90, 0.5); n(12, 0.4, 300, 0.8); break
    }
  }

  /** Thunder from a storm on the horizon: late, low and long. */
  thunder() {
    const delay = 1.5 + Math.random() * 2.5
    this.burst(3.5, 0.55, 90, delay)
    this.burst(2.2, 0.35, 160, delay + 0.25)
    this.burst(4, 0.3, 60, delay + 0.9)
  }

  /**
   * The bike bell, the thumb-lever kind: "brrring-brrring". Each ring is a striker rattling against
   * the dome a dozen times, and the dome is a struck bell: a few clashing overtones rather than one
   * clean note, with a pair of close pitches beating against each other for the shimmer.
   */
  bell() {
    const DOME = 1480
    const PARTIALS: [number, number, number][] = [
      // pitch as a multiple of the dome's, loudness, how long it rings
      [1, 0.055, 1],
      [1.012, 0.04, 1],
      [2.76, 0.045, 0.6],
      [2.79, 0.03, 0.6],
      [5.4, 0.03, 0.32],
      [8.93, 0.014, 0.16],
    ]
    for (const ring of [0, 0.36]) {
      const STRIKES = 11
      for (let i = 0; i < STRIKES; i++) {
        const at = ring + i * 0.024
        const last = i === STRIKES - 1
        // The lever throws the striker hardest at first; the last hit is left to ring out.
        const force = 1 - (i / STRIKES) * 0.55
        for (const [ratio, volume, ring] of PARTIALS) this.tone(DOME * ratio, (last ? 0.9 : 0.09) * ring, volume * force, 'sine', undefined, at)
        this.burst(0.006, 0.1 * force, 7000, at)
      }
    }
  }

  /** The camera: "ka-chick". The mirror slaps up, the shutter runs, and the mirror drops back. */
  shutter() {
    // Mirror up: a sharp click with a little thump of the body behind it.
    this.burst(0.018, 1.2, 4200)
    this.burst(0.03, 0.7, 1300)
    this.tone(210, 0.05, 0.22, 'triangle', 90)
    // The shutter curtains running across.
    this.burst(0.07, 0.3, 2600, 0.025)
    // Mirror down: a second, slightly duller click.
    this.burst(0.022, 1.0, 3000, 0.12)
    this.burst(0.04, 0.6, 900, 0.12)
    this.tone(170, 0.06, 0.2, 'triangle', 70, 0.12)
  }

  /** A dog at the roadside. */
  bark() {
    this.tone(420 + Math.random() * 160, 0.09, 0.09, 'sawtooth', 250)
    this.burst(0.07, 0.25, 900)
  }

  /** An energy drink has appeared: bright and insistent, so it is noticed from another tab. */
  drinkAlert() {
    for (let r = 0; r < 3; r++) [880, 1175, 1568].forEach((f, i) => this.tone(f, 0.16, 0.14, 'square', undefined, r * 0.55 + i * 0.09))
  }

  /** Something big unlocked: a run up the scale, a held chord, and the pop of the confetti. */
  fanfare() {
    ;[523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.22, 0.13, 'triangle', undefined, i * 0.09))
    ;[523, 659, 784, 1047, 1568].forEach((f) => this.tone(f, 1.3, 0.07, 'sawtooth', undefined, 0.5))
    this.tone(131, 1.2, 0.16, 'triangle', undefined, 0.5)
    this.burst(0.25, 0.5, 2600)
    this.burst(0.9, 0.22, 6500, 0.05)
    for (let i = 0; i < 6; i++) this.burst(0.05, 0.25, 3000 + Math.random() * 3000, 0.6 + i * 0.13)
  }

  levelUp() {
    ;[523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.28, 0.12, 'triangle', undefined, i * 0.11))
  }

  /** Out of energy. */
  bonk() {
    this.tone(330, 0.5, 0.12, 'sawtooth', 110)
  }
}
