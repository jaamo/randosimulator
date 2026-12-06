export interface Party {
  /** An emoji for the badge, or a picture (a URL) instead. */
  icon: string
  image?: string
  /** The shout above the name, such as "New food unlocked!". */
  kicker: string
  title: string
  detail?: string
  /** What the button says; pressing it (or Space, or Enter) puts the party away. */
  button: string
  onDone?: () => void
}

interface Piece {
  x: number
  y: number
  vx: number
  vy: number
  w: number
  h: number
  spin: number
  turn: number
  color: string
  round: boolean
}

const COLORS = ['#f0627e', '#ffd97a', '#7fd6c2', '#8f9fe0', '#ffffff', '#ff8a3a', '#b78cff']
/** A party cannot be put away for this long after it appears, so a bite in progress does not dismiss it unseen. */
const GRACE = 700

/**
 * The big moment when something unlocks: a burst of confetti and a card that stays
 * until the player says so. The ride goes on underneath. Several in a row queue up.
 */
export class Celebration {
  private root = document.createElement('div')
  private canvas = document.createElement('canvas')
  private card = document.createElement('div')
  private queue: Party[] = []
  private current: Party | null = null
  private pieces: Piece[] = []
  private shownAt = 0
  private last = 0
  private still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor() {
    this.root.id = 'party'
    this.root.hidden = true
    this.root.append(this.canvas, this.card)
    this.card.className = 'party-card'
    document.body.append(this.root)
    this.root.addEventListener('click', (e) => {
      // Anywhere will do once it has been up a moment, but the button always works.
      if ((e.target as HTMLElement).closest('button') || performance.now() - this.shownAt > 1500) this.done()
    })
    // Ahead of everything else, so Space acknowledges instead of taking a bite.
    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.current || document.querySelector('dialog[open]')) return
        if (e.key !== ' ' && e.key !== 'Enter' && e.key !== 'Escape') return
        e.preventDefault()
        e.stopImmediatePropagation()
        if (!e.repeat) this.done()
      },
      true,
    )
    window.addEventListener('resize', () => this.size())
  }

  get open() {
    return this.current !== null
  }

  show(party: Party) {
    this.queue.push(party)
    if (!this.current) this.next()
  }

  private next() {
    const p = (this.current = this.queue.shift() ?? null)
    if (!p) {
      this.root.hidden = true
      this.pieces = []
      return
    }
    const node = (tag: string, cls: string, text: string) => {
      const n = document.createElement(tag)
      n.className = cls
      n.textContent = text
      return n
    }
    const badge = node('div', 'party-badge', '')
    const icon = node('div', 'party-icon', p.image ? '' : p.icon)
    if (p.image) icon.append(Object.assign(document.createElement('img'), { src: p.image, alt: '' }))
    badge.append(node('div', 'party-rays', ''), icon)
    this.card.replaceChildren(badge, node('div', 'party-kicker', p.kicker), node('div', 'party-title', p.title))
    if (p.detail) this.card.append(node('div', 'party-detail', p.detail))
    const button = node('button', 'party-go', p.button)
    this.card.append(button, node('div', 'party-hint', 'Space or tap to carry on'))
    this.root.hidden = false
    // Restart the entrance animations for each one in a queue.
    this.root.classList.remove('in')
    void this.root.offsetWidth
    this.root.classList.add('in')
    this.shownAt = performance.now()
    this.size()
    this.burst()
    if (!this.still) {
      this.last = performance.now()
      requestAnimationFrame((t) => this.frame(t))
    }
  }

  private done() {
    const p = this.current
    if (!p || performance.now() - this.shownAt < GRACE) return
    this.current = null
    this.next()
    p.onDone?.()
  }

  private size() {
    const ratio = Math.min(window.devicePixelRatio, 2)
    this.canvas.width = window.innerWidth * ratio
    this.canvas.height = window.innerHeight * ratio
  }

  private piece(x: number, y: number, vx: number, vy: number): Piece {
    return { x, y, vx, vy, w: 7 + Math.random() * 9, h: 5 + Math.random() * 7, spin: Math.random() * 6, turn: (Math.random() - 0.5) * 14, color: COLORS[Math.floor(Math.random() * COLORS.length)], round: Math.random() < 0.2 }
  }

  /** Two cannons from the bottom corners and a pop from behind the card. */
  private burst() {
    const w = window.innerWidth
    const h = window.innerHeight
    for (let i = 0; i < 90; i++) {
      for (const side of [-1, 1]) {
        const a = Math.PI * (0.25 + Math.random() * 0.22)
        const v = (0.7 + Math.random() * 0.75) * Math.max(900, h * 1.5)
        this.pieces.push(this.piece(side < 0 ? 0 : w, h, -side * Math.cos(a) * v * 0.6, -Math.sin(a) * v))
      }
    }
    for (let i = 0; i < 70; i++) {
      const a = Math.random() * Math.PI * 2
      const v = 200 + Math.random() * 520
      this.pieces.push(this.piece(w / 2, h * 0.36, Math.cos(a) * v, Math.sin(a) * v - 220))
    }
  }

  private frame(now: number) {
    if (!this.current) return
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    const c = this.canvas.getContext('2d')!
    const ratio = this.canvas.width / window.innerWidth
    const w = window.innerWidth
    const h = window.innerHeight
    // A steady drizzle from the top for as long as the card is up.
    if (Math.random() < dt * 26) this.pieces.push(this.piece(Math.random() * w, -20, (Math.random() - 0.5) * 80, 60 + Math.random() * 120))
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.clearRect(0, 0, w, h)
    this.pieces = this.pieces.filter((p) => p.y < h + 40)
    for (const p of this.pieces) {
      p.vy += 900 * dt
      // Paper, not pebbles: it soon stops accelerating and flutters down.
      p.vx *= Math.exp(-dt * 1.6)
      p.vy = Math.min(p.vy, 260) * (p.vy < 0 ? Math.exp(-dt * 1.2) : 1)
      p.x += (p.vx + Math.sin(p.spin * 0.7) * 50) * dt
      p.y += p.vy * dt
      p.spin += p.turn * dt
      c.save()
      c.translate(p.x, p.y)
      c.rotate(p.spin)
      c.scale(1, Math.cos(p.spin * 1.7))
      c.fillStyle = p.color
      if (p.round) {
        c.beginPath()
        c.arc(0, 0, p.h / 2, 0, Math.PI * 2)
        c.fill()
      } else c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
      c.restore()
    }
    requestAnimationFrame((t) => this.frame(t))
  }
}
