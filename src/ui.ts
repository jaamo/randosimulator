import {
  BIKES,
  BOOST_FACTOR,
  DRINK,
  FOODS,
  formatDistance,
  formatDuration,
  type Food,
} from '../shared/game'
import { api } from './api'
import type { Game } from './game'
import type { Sound } from './audio'
import { BikeView } from './bikeview'
import { bikeIcon, foodIcon, iconImage } from './icons'
import type { BikeId } from './scene/cockpit'

/** The story behind each bike, told to the rider. */
const BIKE_LORE: Record<string, string[]> = {
  hybrid: [
    'Your dad bought it in the 80s and never really rode it.',
    'Then he gave it to you.',
    'Every part is original.',
    'Reliable, but you really hope it lasts.',
  ],
  randonneur: [
    'A year of bonuses went into this beauty.',
    'Light aluminium.',
    'You upgraded it to a trendy 1x12 setup yourself.',
    'It took a few nights, a lot of YouTube tutorials and some beer.',
  ],
  carbon: [
    'You spent the family holiday budget on this.',
    'Your kids don\'t have toys, but… you do.',
    'Ultralight, fast carbon.',
    'You can\'t lose with this one.',
  ],
}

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
  /** The light as the HUD last showed it; the ride itself knows whether it is on. */
  private lightShown: boolean | null = null

  /** Called when the player eats something; the scene plays the hand animation. */
  onEat?: (food: Food) => void

  private dialog = $<HTMLDialogElement>('dialog')
  private dialogBody = $('dialog-body')
  private config = { googleClientId: '', devLogin: false }
  private bikeView: BikeView | null = null

  constructor(private game: Game, private sound: Sound) {
    $('drink-icon').replaceChildren(iconImage(foodIcon(DRINK.id), ''))
    // The energy box explains whichever of its two bars the pointer (or a tap) is on.
    const box = $('energy-panel')
    const explain = (e: PointerEvent) => {
      const level = $('level-fill').getBoundingClientRect()
      const energy = $('energy-fill').parentElement!.getBoundingClientRect()
      box.dataset.tip = e.clientY > (energy.bottom + level.top) / 2 ? 'level' : 'energy'
    }
    box.addEventListener('pointermove', explain)
    box.addEventListener('pointerdown', explain)
    box.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') delete box.dataset.tip
    })
    box.addEventListener('blur', () => delete box.dataset.tip)
    $('btn-food').addEventListener('click', () => this.eat())
    $('btn-drink').addEventListener('click', () => this.drink())
    window.addEventListener('keydown', (e) => {
      if (this.dialog.open || e.metaKey || e.ctrlKey || e.altKey) return
      const key = e.key.toLowerCase()
      if (key === 'l') return this.toggleLight()
      if (key === 'd') return this.drink()
      if (key === ' ' || key === 'e' || key === '1') {
        // Space would otherwise also press whichever button has focus.
        e.preventDefault()
        if (!e.repeat) this.eat()
      }
    })

    $('level').addEventListener('click', () => this.showBikes())
    $('level-next').addEventListener('click', () => this.showFoods())
    this.dialog.addEventListener('close', () => this.bikeView?.stop())
    $('btn-account').addEventListener('click', () => this.showAccount())
    $('btn-sound').addEventListener('click', () => {
      sound.setMuted(!sound.muted)
      this.renderSound()
    })
    $('btn-light').addEventListener('click', () => this.toggleLight())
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
    this.float($('btn-food'), first ? `${g.potentialSpeed.toFixed(1)} km/h` : `+${Math.round((g.ride.tank - before) / 60)} min`)
  }

  private drink() {
    this.sound.unlock()
    if (!this.game.grabDrink()) return
    this.sound.click()
    this.onEat?.(DRINK)
    this.toast('⚡ Energy drink!', `${BOOST_FACTOR}× speed for the next hour.`, true)
  }

  toggleLight() {
    this.game.setLight(!this.game.lightOn)
    this.sound.click()
  }

  /** Shows the light as the ride has it: it can change by itself, at 8 in the morning. */
  private renderLight() {
    const g = this.game
    if (g.lightOn !== this.lightShown) {
      this.lightShown = g.lightOn
      const button = $('btn-light')
      button.classList.toggle('off', !g.lightOn)
      button.setAttribute('aria-pressed', String(g.lightOn))
      setText($('light-state'), g.lightOn ? 'On' : 'Off')
      this.onLight?.(g.lightOn)
    }
    const blind = g.inTheDark
    $('dark-hint').hidden = !blind
    $('btn-light').classList.toggle('wanted', blind)
  }

  toast(title: string, detail = '', big = false) {
    const node = el('div', { class: big ? 'toast big' : 'toast' }, title)
    if (detail) node.append(el('small', {}, detail))
    $('toasts').append(node)
    node.addEventListener('animationend', () => node.remove())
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

  /** Puts a model's picture in a slot, only when it is a different one from last time. */
  private picture(slot: string, key: string, src: () => string) {
    const node = $(slot)
    if (node.dataset.shown === key) return
    node.dataset.shown = key
    node.replaceChildren(...(key ? [iconImage(src(), '')] : []))
  }

  /** Per-frame update of the numbers, bars and buttons. */
  render() {
    const g = this.game
    const { ride, bike } = g
    setText($('speed'), g.speed.toFixed(1))
    setText($('distance'), formatDistance(g.distance))
    this.renderLight()
    // The bike being ridden, to the left of the eat button.
    setText($('level-name'), bike.name)
    const upcoming = BIKES[ride.bike + 1]
    const about = upcoming
      ? `Earn faster bikes by reaching distances. The ${upcoming.name} is yours at ${bike.upgradeKm!.toLocaleString('en')} km on this bike.`
      : 'Earn faster bikes by reaching distances. This is the fastest one.'
    const card = $('bike-card')
    if (card.dataset.tip !== about) card.dataset.tip = about
    this.picture('level-icon', `bike:${bike.id}`, () => bikeIcon(bike.id))

    // Progress towards the next thing to earn on this bike: a food, then the next bike.
    // The bar is in the energy box and the details are to the right of the eat button.
    const level = g.foodLevel
    const nextFood = FOODS[level + 1]
    const nextBike = BIKES[ride.bike + 1]
    const from = bike.unlocks[level]
    const to = nextFood ? bike.unlocks[level + 1] : bike.upgradeKm
    let fill = 1
    if (to !== null) {
      const left = Math.max(0, to - ride.bikeKm)
      fill = Math.min(1, (ride.bikeKm - from) / (to - from))
      setText($('next-name'), nextFood ? nextFood.name : nextBike.name)
      setText($('level-left'), left > 0 ? `${formatDistance(left)} km · ${formatDuration((left / Math.max(g.speed, 1)) * 3600)}` : 'ready!')
      const km = `${formatDistance(left)} kilometres`
      setText(
        $('level-tip'),
        nextFood
          ? `${km} to the next food, ${nextFood.name}, which raises your top speed by ${(bike.speeds[level + 1] - bike.speeds[level]).toFixed(1)} km/h.`
          : `${km} to the next bike, the ${nextBike.name}, which does ${nextBike.speeds[0]}–${nextBike.speeds[nextBike.speeds.length - 1]} km/h.`,
      )
      if (nextFood) this.picture('next-icon', `food:${nextFood.id}`, () => foodIcon(nextFood.id))
      else this.picture('next-icon', `bike:${nextBike.id}`, () => bikeIcon(nextBike.id))
    } else {
      setText($('next-name'), 'All earned')
      setText($('level-left'), '')
      setText($('level-tip'), 'Every food on the top bike is earned. Nothing left but the road.')
      this.picture('next-icon', '', () => '')
    }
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
    this.picture('food-icon', `food:${food.id}`, () => foodIcon(food.id))
    setText($('food-name'), food.name)
    button.classList.toggle('full', g.full)
    button.classList.toggle('fresh', g.foodIsNew)

    const left = g.drinkLeft
    $('btn-drink').hidden = left <= 0
    if (left > 0) setText($('drink-left'), `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')} left · press D`)
  }

  /** Swaps to the next bike once it has been earned. */
  takeNewBike() {
    this.game.upgradeBike()
  }

  /** All three bikes: a turning model of the chosen one, what is on it, and where the rider stands with it. */
  private showBikes() {
    const g = this.game
    const view = (this.bikeView ??= new BikeView())
    const title = el('h2')
    const speed = el('div', { class: 'bike-speed' })
    const lore = el('p', { class: 'bike-lore' })
    // A timeline of the three bikes: each stretch is as long as the kilometres ridden on that bike
    // (on a square-root scale, so the first one stays wide enough to read), filled up to the rider.
    const tabs = el('div', { class: 'bike-timeline' })
    const km = (n: number) => n.toLocaleString('en')
    const last = BIKES[BIKES.length - 1]
    let start = 0
    const buttons = BIKES.map((bike, i) => {
      const length = bike.upgradeKm ?? last.unlocks[last.unlocks.length - 1]
      const done = i < g.ride.bike ? 1 : i > g.ride.bike ? 0 : Math.min(1, g.ride.bikeKm / length)
      const fill = el('i')
      fill.style.width = `${(done * 100).toFixed(1)}%`
      const track = el('span', { class: 'track' }, fill)
      if (i === g.ride.bike) {
        const you = el('b', { title: 'You are here' })
        you.style.left = `${(done * 100).toFixed(1)}%`
        track.append(you)
      }
      const tab = el(
        'button',
        { class: i < g.ride.bike ? 'done' : i === g.ride.bike ? 'now' : 'locked' },
        i > g.ride.bike ? el('span', { class: 'icon' }, '🔒') : iconImage(bikeIcon(bike.id)),
        el('span', { class: 'name' }, bike.name),
        track,
        el('small', {}, bike.upgradeKm === null ? `${km(start)} km +` : `${km(start)}–${km(start + bike.upgradeKm)} km`),
      )
      tab.style.flexGrow = String(Math.sqrt(length))
      start += length
      tab.addEventListener('click', () => choose(i))
      tabs.append(tab)
      return tab
    })
    const choose = (i: number) => {
      const bike = BIKES[i]
      buttons.forEach((b, n) => b.classList.toggle('on', n === i))
      title.textContent = bike.name
      speed.replaceChildren('max ', el('strong', {}, String(bike.speeds[bike.speeds.length - 1])), ' km/h')
      lore.textContent = (BIKE_LORE[bike.id] ?? []).join(' ')
      view.show(bike.id as BikeId)
    }
    choose(g.ride.bike)
    this.open(title, el('div', { class: 'bike-stage' }, view.canvas, speed), tabs, lore)
    view.start()
  }

  /** The food ladder on this bike: what has been earned, what is on the menu and what is still ahead. */
  private showFoods() {
    const g = this.game
    const { ride, bike } = g
    const level = g.foodLevel
    const view = (this.bikeView ??= new BikeView())
    const title = el('h2')
    const list = el('ol', { class: 'food-list' })
    const stage = el('div', { class: 'bike-stage food-stage' }, view.canvas)
    const rows = FOODS.map((food, i) => {
      const left = Math.max(0, bike.unlocks[i] - ride.bikeKm)
      const when =
        i < level ? '✓ Earned' : i === level ? 'On the menu' : i === level + 1 ? `in ${formatDistance(left)} km` : `at ${bike.unlocks[i].toLocaleString('en')} km`
      const row = el(
        'li',
        { class: i < level ? 'done' : i === level ? 'now' : 'locked', tabIndex: 0 },
        i > level ? el('span', { class: 'icon' }, '🔒') : iconImage(foodIcon(food.id)),
        el('span', { class: 'who' }, food.name, el('small', {}, when)),
        el('span', { class: 'km' }, `${bike.speeds[i]} km/h`),
      )
      row.addEventListener('click', () => choose(i))
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') choose(i)
      })
      list.append(row)
      return row
    })
    const choose = (i: number) => {
      const food = FOODS[i]
      rows.forEach((r, n) => r.classList.toggle('on', n === i))
      title.textContent = food.name
      view.showFood(food.id)
      stage.classList.toggle('epic', food.id === 'vihreakuula')
    }

    // The same progress bar as in the speed box.
    const from = bike.unlocks[level]
    const to = FOODS[level + 1] ? bike.unlocks[level + 1] : bike.upgradeKm
    const fill = el('div')
    fill.style.width = to === null ? '100%' : `${(Math.min(1, (ride.bikeKm - from) / (to - from)) * 100).toFixed(1)}%`
    choose(level)
    this.open(
      title,
      stage,
      el('div', { class: 'meter' }, fill),
      list,
    )
    rows[level].scrollIntoView({ block: 'nearest' })
    view.start()
  }

  private open(...content: (Node | string)[]) {
    this.bikeView?.stop()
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
