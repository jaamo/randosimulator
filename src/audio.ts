/** All sound is synthesised with Web Audio, so there are no audio files to load. */
export class Sound {
  muted = localStorage.getItem('rando.muted') === '1'

  private ctx?: AudioContext
  private master?: GainNode
  private wind?: { gain: GainNode; filter: BiquadFilterNode }
  private rain?: GainNode
  private car?: { gain: GainNode; filter: BiquadFilterNode }
  private nextTick = 0
  private nextChirp = 3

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
    this.master.gain.value = this.muted ? 0 : 0.8
    this.master.connect(ctx.destination)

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
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 0.8, this.ctx.currentTime, 0.05)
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
      for (let i = 0; i < 3; i++) this.burst(0.07, 0.35, 1400 + Math.random() * 1200, i * 0.11)
    }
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

  levelUp() {
    ;[523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.28, 0.12, 'triangle', undefined, i * 0.11))
  }

  /** Out of energy. */
  bonk() {
    this.tone(330, 0.5, 0.12, 'sawtooth', 110)
  }
}
