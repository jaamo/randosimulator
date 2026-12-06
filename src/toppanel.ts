import { formatDistance } from '../shared/game'
import type { Game } from './game'

/**
 * MOCK DATA. The standings shown in the corner are made up for now: ten invented riders who
 * creep forward at their own pace. The real list is api.toplist(); swap `standings` for it.
 */
const MOCK: { name: string; km: number; kmh: number }[] = [
  { name: 'Aino K.', km: 41200, kmh: 38 },
  { name: 'Veikko R.', km: 28750, kmh: 36 },
  { name: 'Sirpa L.', km: 19900, kmh: 33 },
  { name: 'Tapio M.', km: 12480, kmh: 27 },
  { name: 'Helmi S.', km: 8120, kmh: 25 },
  { name: 'Onni P.', km: 5230, kmh: 22 },
  { name: 'Kerttu H.', km: 3140, kmh: 20 },
  { name: 'Eino V.', km: 1790, kmh: 18 },
  { name: 'Lempi N.', km: 860, kmh: 17 },
  { name: 'Urho T.', km: 310, kmh: 15 },
]
const SHOWN = 10
const HIDDEN_KEY = 'rando.top.hidden'

interface Row {
  rank: number
  name: string
  km: number
  me: boolean
}

/** The standings, always on screen in the top right corner unless the player hides them. */
export class TopPanel {
  private root = document.getElementById('top-panel')!
  private list = this.root.querySelector('ol')!
  private rank = document.getElementById('rank')!
  private since = Date.now()
  private drawn = 0
  private hidden: boolean

  constructor(private game: Game, private button: HTMLElement) {
    // On a phone the list would cover the road, so it starts hidden there.
    const saved = localStorage.getItem(HIDDEN_KEY)
    this.hidden = saved === null ? window.innerWidth <= 720 : saved === '1'
    button.addEventListener('click', () => this.setHidden(!this.hidden))
    this.setHidden(this.hidden, false)
  }

  private setHidden(hidden: boolean, remember = true) {
    this.hidden = hidden
    this.root.hidden = hidden
    this.button.classList.toggle('on', !hidden)
    this.button.setAttribute('aria-pressed', String(!hidden))
    if (remember) localStorage.setItem(HIDDEN_KEY, hidden ? '1' : '0')
    this.drawn = 0
  }

  /** The top ten, plus the player on an eleventh line when they are further down. */
  private standings(): Row[] {
    const hours = (Date.now() - this.since) / 3_600_000
    const me = { name: this.game.user?.name ?? 'You', km: this.game.distance, me: true }
    const others = MOCK.map((r) => ({ name: r.name, km: r.km + r.kmh * hours, me: false }))
    const all = [...others, me].sort((a, b) => b.km - a.km).map((r, i) => ({ ...r, rank: i + 1 }))
    const top = all.slice(0, SHOWN)
    const mine = all.find((r) => r.me)!
    if (mine.rank <= SHOWN) return top
    // Further down than the list reaches: an invented field of riders between tenth place and the start.
    const tenth = top[SHOWN - 1].km
    return [...top, { ...mine, rank: SHOWN + 1 + Math.round((1 - mine.km / tenth) * 30) }]
  }

  /** Call every frame; it redraws once a second. The player's position in the speed box is kept up even when the list is hidden. */
  render() {
    const now = Date.now()
    if (now - this.drawn < 1000) return
    this.drawn = now
    const standings = this.standings()
    const rank = String(standings.find((r) => r.me)!.rank)
    if (this.rank.textContent !== rank) this.rank.textContent = rank
    if (this.hidden) return
    const rows = standings.map((r) => {
      const li = document.createElement('li')
      if (r.me) li.className = 'me'
      if (r.rank > SHOWN) li.classList.add('below')
      const cell = (cls: string, text: string) => {
        const s = document.createElement('span')
        s.className = cls
        s.textContent = text
        return s
      }
      li.append(cell('rank', String(r.rank)), cell('who', r.name), cell('km', `${formatDistance(r.km)} km`))
      return li
    })
    this.list.replaceChildren(...rows)
  }
}
