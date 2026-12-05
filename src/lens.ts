/** Raindrops that land on the "camera lens" now and then when it rains. */
export class Lens {
  private layer = document.getElementById('lens') as HTMLElement
  private wait = 1

  /** `rain` is 0..1: the harder it rains, the more often a drop lands. */
  update(dt: number, rain: number) {
    if (rain < 0.25) return
    this.wait -= dt * rain
    if (this.wait > 0 || this.layer.childElementCount >= 14) return
    this.wait = 0.35 + Math.random() * 1.3
    const drop = document.createElement('i')
    const size = 14 + Math.random() ** 2 * 40
    const life = 2.5 + Math.random() * 3.5
    drop.style.width = `${size * (0.85 + Math.random() * 0.3)}px`
    drop.style.height = `${size}px`
    drop.style.left = `${Math.random() * 100}%`
    drop.style.top = `${Math.random() * 82}%`
    drop.style.animationDuration = `${life}s`
    // The bigger drops are heavy enough to run down the glass.
    drop.style.setProperty('--run', `${size > 30 ? 40 + Math.random() * 140 : Math.random() * 8}px`)
    drop.addEventListener('animationend', () => drop.remove())
    this.layer.append(drop)
  }
}
