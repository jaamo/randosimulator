const SITE = 'rando.kampiapina.com'

/**
 * The rider's camera. A photo is the 3D scene as it is on screen, without the HUD,
 * stamped with the game's address. The latest one sits in the corner, ready to save.
 */
export class Photo {
  /** Set when a photo has been asked for; the next rendered frame is the picture. */
  pending = false
  private card = document.getElementById('photo') as HTMLElement
  private img = document.getElementById('photo-img') as HTMLImageElement
  private save = document.getElementById('photo-save') as HTMLAnchorElement
  private flash = document.getElementById('flash') as HTMLElement
  private url = ''

  constructor() {
    document.getElementById('photo-close')!.addEventListener('click', () => (this.card.hidden = true))
  }

  take() {
    this.pending = true
  }

  /** Call right after the scene has been drawn, in the same frame, while the picture is still there. */
  capture(scene: HTMLCanvasElement) {
    this.pending = false
    const scale = Math.min(1, 1920 / scene.width)
    const out = document.createElement('canvas')
    out.width = Math.round(scene.width * scale)
    out.height = Math.round(scene.height * scale)
    const c = out.getContext('2d')!
    c.drawImage(scene, 0, 0, out.width, out.height)
    const size = Math.max(14, Math.round(out.height * 0.03))
    c.font = `800 ${size}px ui-rounded, 'Nunito', 'Segoe UI', system-ui, sans-serif`
    c.textBaseline = 'alphabetic'
    c.shadowColor = 'rgba(30, 24, 60, 0.75)'
    c.shadowBlur = size * 0.4
    c.shadowOffsetY = size * 0.08
    c.fillStyle = '#ffffff'
    c.fillText(SITE, size * 0.9, out.height - size * 0.9)

    this.flash.classList.remove('on')
    void this.flash.offsetWidth
    this.flash.classList.add('on')

    out.toBlob(
      (blob) => {
        if (!blob) return
        if (this.url) URL.revokeObjectURL(this.url)
        this.url = URL.createObjectURL(blob)
        const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
        this.img.src = this.url
        this.save.href = this.url
        this.save.download = `rando-${stamp}.jpg`
        // The print slides out once the camera has come down again.
        setTimeout(() => {
          this.card.hidden = false
          this.card.classList.remove('pop')
          void this.card.offsetWidth
          this.card.classList.add('pop')
        }, 450)
      },
      'image/jpeg',
      0.92,
    )
  }
}
