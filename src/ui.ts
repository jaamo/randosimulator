import {
  BIKES,
  BITE_SECONDS,
  BOOST_FACTOR,
  DRINK,
  FOODS,
  formatDistance,
  formatDuration,
  TANK_SECONDS,
  type Food,
} from '../shared/game'
import { api } from './api'
import type { Game } from './game'
import type { Sound } from './audio'
import { WEATHER, type WeatherKind } from './scene/atmosphere'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

/** Small helper for building DOM without innerHTML, so names can never inject markup. */
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  const { class: className, ...rest } = props
  if (className) node.className = className
  Object.assign(node, rest)
  node.append(...children)
  return node
}

/** Writes text only when it changed, to keep the per-frame HUD update cheap. */
function setText(node: HTMLElement, text: string) {
  if (node.textContent !== text) node.textContent = text
}

declare const google: any

export class Hud {
  /** Called when the bike light is switched, and once at start with the saved setting. */
  onLight?: (on: boolean) => void
  private lightOn = localStorage.getItem('rando.light') !== '0'

  /** Called when the player eats something; the scene plays the hand animation. */
  onEat?: (food: Food) => void

  private dialog = $<HTMLDialogElement>('dialog')
  private dialogBody = $('dialog-body')
  private config = { googleClientId: '', devLogin: false }

  constructor(private game: Game, private sound: Sound) {
    $('btn-food').addEventListener('click', () => this.eat())
    $('btn-drink').addEventListener('click', () => this.drink())
    $('btn-upgrade').addEventListener('click', () => this.showUpgrade())
    window.addEventListener('keydown', (e) => {
      if (this.dialog.open || e.metaKey || e.ctrlKey || e.altKey) return
      const key = e.key.toLowerCase()
      if (key === 'l') return this.setLight(!this.lightOn)
      if (key === 'd') return this.drink()
      if (key === ' ' || key === 'e' || key === '1') {
        // Space would otherwise also press whichever button has focus.
        e.preventDefault()
        if (!e.repeat) this.eat()
      }
    })

    $('btn-top').addEventListener('click', () => this.showToplist())
    $('btn-restart').addEventListener('click', () => this.showRestart())
    $('btn-account').addEventListener('click', () => this.showAccount())
    $('btn-sound').addEventListener('click', () => {
      sound.setMuted(!sound.muted)
      this.renderSound()
    })
    $('btn-light').addEventListener('click', () => this.setLight(!this.lightOn))
    $('dialog-close').addEventListener('click', () => this.dialog.close())
    this.dialog.addEventListener('click', (e) => {
      if (e.target === this.dialog) this.dialog.close()
    })
    this.renderSound()
    this.renderAccount()
    api.config().then((c) => (this.config = c)).catch(() => {})
  }

  private float(from: HTMLElement, text: string) {
    const box = from.getBoundingClientRect()
    const float = el('div', { class: 'float' }, text)
    float.style.left = `${box.left + box.width / 2}px`
    float.style.top = `${box.top - 6}px`
    document.body.append(float)
    float.addEventListener('animationend', () => float.remove())
  }

  private eat() {
    this.sound.unlock()
    const g = this.game
    const food = g.food
    const first = g.foodIsNew
    const before = g.ride.tank
    if (!g.eat()) return
    this.sound.click()
    this.onEat?.(food)
    this.float($('btn-food'), first ? `${food.icon} ${g.potentialSpeed.toFixed(1)} km/h` : `+${Math.round((g.ride.tank - before) / 60)} min`)
  }

  private drink() {
    this.sound.unlock()
    if (!this.game.grabDrink()) return
    this.sound.click()
    this.onEat?.(DRINK)
    this.toast('⚡ Energy drink!', `${BOOST_FACTOR}× speed for the next hour.`, true)
  }

  /** Switches the bike light and remembers the choice. */
  setLight(on: boolean) {
    this.lightOn = on
    localStorage.setItem('rando.light', on ? '1' : '0')
    const button = $('btn-light')
    button.classList.toggle('off', !on)
    button.setAttribute('aria-pressed', String(on))
    this.onLight?.(on)
  }

  /** Applies the saved light setting; call once the listeners are attached. */
  restoreLight() {
    this.setLight(this.lightOn)
  }

  toast(title: string, detail = '', big = false) {
    const node = el('div', { class: big ? 'toast big' : 'toast' }, title)
    if (detail) node.append(el('small', {}, detail))
    $('toasts').append(node)
    node.addEventListener('animationend', () => node.remove())
  }

  setWeather(kind: WeatherKind) {
    setText($('weather'), `${WEATHER[kind].icon} ${WEATHER[kind].label}`)
  }

  private renderSound() {
    $('btn-sound').textContent = this.sound.muted ? '🔇' : '🔊'
  }

  renderAccount() {
    const button = $('btn-account')
    const user = this.game.user
    button.replaceChildren()
    if (!user) return button.append('Sign in')
    if (user.picture) button.append(el('img', { src: user.picture, alt: '', referrerPolicy: 'no-referrer' }))
    button.append(user.name)
  }

  /** Per-frame update of the numbers, bars and buttons. */
  render() {
    const g = this.game
    const { ride, bike } = g
    setText($('speed'), g.speed.toFixed(1))
    setText($('distance'), formatDistance(g.distance))
    setText($('level'), `${bike.icon} ${bike.name}`)

    // Progress towards the next thing to earn on this bike: a food, then the next bike.
    const level = g.foodLevel
    const nextFood = FOODS[level + 1]
    const from = bike.unlocks[level]
    const to = nextFood ? bike.unlocks[level + 1] : bike.upgradeKm
    let next = 'Top bike, top food. Ride on!'
    let fill = 1
    if (to !== null) {
      const left = Math.max(0, to - ride.bikeKm)
      fill = Math.min(1, (ride.bikeKm - from) / (to - from))
      const what = nextFood ? `${nextFood.icon} ${nextFood.name}` : `${BIKES[ride.bike + 1].icon} New bike`
      next = left > 0 ? `${what} in ${formatDistance(left)} km · ${formatDuration((left / Math.max(g.speed, 1)) * 3600)}` : `${what} is ready`
    }
    setText($('level-next'), next)
    $('level-fill').style.width = `${(fill * 100).toFixed(1)}%`

    const energy = g.energy * 100
    $('energy-fill').style.width = `${energy.toFixed(1)}%`
    setText($('energy-value'), `${Math.ceil(ride.tank / 60)} min`)
    const panel = $('energy-panel')
    panel.classList.toggle('low', energy > 0 && energy < 25)
    panel.classList.toggle('bonked', g.bonked)
    $('bonk').classList.toggle('on', g.bonked)
    setText($('energy-hint'), g.bonked ? 'Out of energy! Eat to get back up to speed' : '')
    const boost = $('boost')
    boost.hidden = !g.boosted
    if (g.boosted) setText(boost, `⚡ ${BOOST_FACTOR}× · ${Math.ceil(ride.boost / 60)} min`)

    const food = g.food
    const button = $('btn-food')
    setText($('food-icon'), food.icon)
    setText($('food-name'), food.name)
    setText($('food-gain'), g.foodIsNew ? 'New! Have a bite' : `max ${g.potentialSpeed.toFixed(1)} km/h`)
    button.classList.toggle('full', g.full)
    button.classList.toggle('fresh', g.foodIsNew)
    button.querySelectorAll('.pips i').forEach((pip, i) =>
      pip.classList.toggle('on', ride.tank > i * BITE_SECONDS + (TANK_SECONDS - BITE_SECONDS * 3) + 1),
    )

    const upgrade = $('btn-upgrade')
    upgrade.hidden = !g.canUpgrade
    if (g.canUpgrade) setText($('upgrade-name'), BIKES[ride.bike + 1].name)

    const left = g.drinkLeft
    $('btn-drink').hidden = left <= 0
    if (left > 0) setText($('drink-left'), `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')} left · press D`)
  }

  private showUpgrade() {
    const g = this.game
    if (!g.canUpgrade) return
    const next = BIKES[g.ride.bike + 1]
    const confirm = el('button', { class: 'primary' }, `Ride the ${next.name.toLowerCase()}`)
    const cancel = el('button', {}, 'Not yet')
    cancel.addEventListener('click', () => this.dialog.close())
    confirm.addEventListener('click', () => {
      if (!g.upgradeBike()) return
      this.dialog.close()
      this.sound.levelUp()
      this.toast(`${next.icon} ${next.name}`, `Back to ${FOODS[0].name}, and ${next.speeds[0]} km/h already.`, true)
    })
    this.open(
      el('h2', {}, `${next.icon} ${next.name}`),
      el(
        'p',
        {},
        `You have ridden ${formatDistance(g.ride.bikeKm)} km on the ${g.bike.name.toLowerCase()}. The ${next.name.toLowerCase()} does ${next.speeds[0]}–${next.speeds[next.speeds.length - 1]} km/h. You start on ${FOODS[0].name} again and earn the foods back one by one.`,
      ),
      el('div', { class: 'row' }, cancel, confirm),
    )
  }

  private open(...content: (Node | string)[]) {
    this.dialogBody.replaceChildren(...content)
    if (!this.dialog.open) this.dialog.showModal()
  }

  private async showToplist() {
    const list = el('ol', { class: 'toplist' })
    const note = el('p', {}, 'Loading…')
    this.open(el('h2', {}, '🏆 Top list'), note, list)
    try {
      await this.game.sync()
      const { riders, myRank } = await api.toplist()
      if (!this.game.user) note.textContent = 'Longest rides so far. Sign in to get your own ride on the list.'
      else if (myRank) note.textContent = `You are number ${myRank}.`
      else note.textContent = 'Longest rides so far.'
      if (!riders.length) list.append(el('li', {}, '', '', 'Nobody here yet. Be the first!'))
      for (const r of riders) {
        const avatar = el('span', { class: 'avatar' })
        if (r.picture) avatar.append(el('img', { src: r.picture, alt: '', referrerPolicy: 'no-referrer' }))
        else avatar.textContent = r.name.slice(0, 1).toUpperCase()
        list.append(
          el(
            'li',
            { class: r.me ? 'me' : '' },
            el('span', { class: 'rank' }, String(r.rank)),
            avatar,
            el('span', { class: 'who' }, r.name, el('small', {}, BIKES[r.bike]?.name ?? '')),
            el('span', { class: 'km' }, `${formatDistance(r.distance)} km`),
          ),
        )
      }
    } catch {
      note.textContent = 'The top list could not be loaded. Try again in a moment.'
    }
  }

  private showRestart() {
    const error = el('p', { class: 'error' })
    const confirm = el('button', { class: 'primary' }, 'Restart ride')
    const cancel = el('button', {}, 'Keep riding')
    cancel.addEventListener('click', () => this.dialog.close())
    confirm.addEventListener('click', async () => {
      confirm.disabled = true
      try {
        await this.game.restart()
        this.dialog.close()
        this.toast('Back at the start line', `${BIKES[0].name}, full energy.`)
      } catch {
        confirm.disabled = false
        error.textContent = 'Could not restart. Check your connection and try again.'
      }
    })
    this.open(
      el('h2', {}, 'Restart the ride?'),
      el(
        'p',
        {},
        `You go back to 0 km on the ${BIKES[0].name.toLowerCase()}. Your best distance (${formatDistance(this.game.bestDistance)} km) stays on the top list.`,
      ),
      error,
      el('div', { class: 'row' }, cancel, confirm),
    )
  }

  private showAccount() {
    const user = this.game.user
    if (user) {
      const out = el('button', {}, 'Sign out')
      out.addEventListener('click', async () => {
        out.disabled = true
        await this.game.signOut()
        this.renderAccount()
        this.dialog.close()
      })
      return this.open(
        el('h2', {}, user.name),
        el('p', {}, `Best ride ${formatDistance(this.game.bestDistance)} km. Your ride is saved to your account and keeps rolling while you are away.`),
        el('div', { class: 'row' }, out),
      )
    }

    const error = el('p', { class: 'error' })
    const done = (signedIn: Promise<import('./api').User>) =>
      signedIn
        .then((u) => {
          this.game.adopt(u)
          this.renderAccount()
          this.dialog.close()
          this.toast(`Welcome, ${u.name}!`, 'Your ride is now saved to your account.')
        })
        .catch((e: Error) => (error.textContent = e.message))

    const body: (Node | string)[] = [
      el('h2', {}, 'Sign in'),
      el('p', {}, 'Sign in to save your ride to your account and get on the top list.'),
    ]
    if (this.config.googleClientId) {
      const slot = el('div', {})
      body.push(slot)
      this.loadGoogle().then(() => {
        google.accounts.id.initialize({
          client_id: this.config.googleClientId,
          callback: (res: { credential: string }) => done(api.google(res.credential, this.game.distance)),
        })
        google.accounts.id.renderButton(slot, { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with' })
      }, () => (error.textContent = 'Google sign-in could not be loaded.'))
    } else if (this.config.devLogin) {
      const input = el('input', { placeholder: 'Rider name', maxLength: 24 })
      const go = el('button', { class: 'primary' }, 'Start riding')
      const form = el('form', {}, input, el('div', { class: 'row' }, go))
      form.addEventListener('submit', (e) => {
        e.preventDefault()
        void done(api.dev(input.value, this.game.distance))
      })
      body.push(
        el('p', {}, 'Google login is not set up on this machine yet (no GOOGLE_CLIENT_ID), so pick a name to test with.'),
        form,
      )
    } else {
      body.push(el('p', {}, 'Sign-in is not available right now.'))
    }
    body.push(error)
    this.open(...body)
  }

  private googleScript?: Promise<void>
  private loadGoogle() {
    this.googleScript ??= new Promise<void>((resolve, reject) => {
      const script = el('script', { src: 'https://accounts.google.com/gsi/client', async: true })
      script.onload = () => resolve()
      script.onerror = () => reject()
      document.head.append(script)
    })
    return this.googleScript
  }
}
