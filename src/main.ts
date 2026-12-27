import { trackSession } from './session'
import { currentSpeed, DRINK, ENVIRONMENTS, FOODS, formatDistance } from '../shared/game'
import { Sound } from './audio'
import { Game } from './game'
import { bikeIcon, foodIcon } from './icons'
import { TopPanel } from './toppanel'
import type { BikeId } from './scene/cockpit'
import type { Biome } from './scene/road'
import { World } from './scene/world'
import { Lens } from './lens'
import { Celebration } from './celebrate'
import { Photo } from './photo'
import { Hud } from './ui'

const game = new Game()
const sound = new Sound()
const world = new World(document.getElementById('scene') as HTMLCanvasElement, [...FOODS, DRINK].map((f) => f.id))
const hud = new Hud(game, sound)
const top = new TopPanel(game, document.getElementById('btn-top')!)
const lens = new Lens()
const photo = new Photo()
const party = new Celebration()
document.getElementById('btn-photo')!.addEventListener('click', () => photo.take())
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'c' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
  if (document.querySelector('dialog[open]') || (e.target as HTMLElement).closest?.('input, textarea, select')) return
  photo.take()
})

// Peeking to the side or up: hold an arrow key, or drag on the scene. Letting go looks ahead again.
const canvas = world.renderer.domElement
const held = { left: false, right: false, up: false }
let drag: { id: number; x: number; y: number } | null = null
let dragPeek = 0
let dragUp = 0
const setPeek = () => {
  world.peek = drag ? dragPeek : (held.left ? 1 : 0) - (held.right ? 1 : 0)
  world.peekUp = drag ? dragUp : held.up ? 1 : 0
}
const ARROWS: Record<string, keyof typeof held> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up' }
const arrow = (e: KeyboardEvent, down: boolean) => {
  const key = ARROWS[e.key]
  if (!key) return
  if (down && (document.querySelector('dialog[open]') || (e.target as HTMLElement).closest?.('input, textarea, select'))) return
  held[key] = down
  if (down) e.preventDefault()
  setPeek()
}
window.addEventListener('keydown', (e) => arrow(e, true))
window.addEventListener('keyup', (e) => arrow(e, false))
window.addEventListener('blur', () => {
  held.left = held.right = held.up = false
  drag = null
  setPeek()
})
// Things on the handlebar work when clicked or tapped: the bell rings, the light switches.
let pressed = { x: 0, y: 0 }
const touched = (e: PointerEvent) => world.touchAt((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2)
canvas.addEventListener('pointerdown', (e) => {
  if (drag) return
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  pressed = { x: e.clientX, y: e.clientY }
  dragPeek = 0
  dragUp = 0
  canvas.setPointerCapture(e.pointerId)
})
canvas.addEventListener('pointermove', (e) => {
  if (!drag) canvas.style.cursor = touched(e) ? 'pointer' : ''
  if (!drag || e.pointerId !== drag.id) return
  // Like turning the view by hand: drag to the right to see what is on the left, down to see the sky.
  dragPeek = Math.max(-1, Math.min(1, (e.clientX - drag.x) / Math.min(360, window.innerWidth * 0.45)))
  dragUp = Math.max(0, Math.min(1, (e.clientY - drag.y) / Math.min(300, window.innerHeight * 0.45)))
  setPeek()
})
const release = (e: PointerEvent) => {
  if (!drag || e.pointerId !== drag.id) return
  if (e.type === 'pointerup' && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) < 8) {
    const what = touched(e)
    if (what === 'bell') {
      world.cockpit.ringBell()
      sound.bell()
    } else if (what === 'light') {
      hud.toggleLight()
    }
  }
  drag = null
  setPeek()
}
canvas.addEventListener('pointerup', release)
canvas.addEventListener('pointercancel', release)

hud.onEat = (food) => world.cockpit.eat(food.id)
hud.onLight = (on) => (world.cockpit.lightOn = on)
world.cockpit.onBite = (id) => sound.eat(id)
world.wildlife.onBark = () => sound.bark()
world.wildlife.onJet = () => sound.jet()
world.wildlife.onSound = (name, volume, pan) => sound.effect(name, volume, pan)
world.atmosphere.onLightning = () => sound.thunder()

game.onUnlock = (food) => {
  sound.fanfare()
  party.show({
    icon: '',
    image: foodIcon(food.id),
    kicker: 'New food unlocked!',
    title: food.name,
    detail: `Top speed ${game.potentialSpeed.toFixed(1)} km/h`,
    button: 'Have a bite!',
    onDone: () => document.getElementById('btn-food')!.click(),
  })
}
const allowScenery = (show?: Biome) =>
  world.road.allow(ENVIRONMENTS.slice(0, game.scenery).map((e) => e.id as Biome), show)
game.onScenery = (environment) => {
  sound.fanfare()
  allowScenery(environment.id as Biome)
  party.show({ icon: '🗺️', kicker: 'New scenery!', title: environment.name, detail: 'Coming up just ahead.', button: 'Let\'s ride!' })
}
// One celebration per new bike, and acknowledging it is what puts the rider on the bike.
game.onBikeReady = (next) => {
  sound.fanfare()
  party.show({
    icon: '',
    image: bikeIcon(next.id),
    kicker: 'New bike!',
    title: next.name,
    detail: `Top speed ${next.speeds[next.speeds.length - 1]} km/h. Back to ${FOODS[0].name}, and ${next.speeds[0]} km/h already.`,
    button: 'Let\'s ride!',
    onDone: () => hud.takeNewBike(),
  })
}
const TITLE = document.title
game.onDrink = () => {
  sound.drinkAlert()
  document.title = `Energy drink! · ${TITLE}`
  hud.toast('An energy drink!', 'Grab it within five minutes.', true)
}
game.onDrinkMissed = () => hud.toast('The energy drink is gone', 'There will be another one tomorrow.')
game.onBonk = () => sound.bonk()

window.addEventListener('pointerdown', () => sound.unlock(), { once: true })
trackSession()
window.addEventListener('pagehide', () => game.flush())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) game.flush()
})

const welcomeBack = () => {
  if (game.awayGain > 0.1) hud.toast(`You rode ${formatDistance(game.awayGain)} km while you were away`, 'The legs kept turning.')
  game.awayGain = 0
}

let scenery = 0
let last = performance.now()
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  game.tick()
  world.wildlife.playerName = game.user?.name ?? ''
  if (game.awayGain) welcomeBack()
  world.update(dt, game.speed, game.energy)
  if (photo.pending) {
    // The picture is the frame just drawn: the view before the camera comes up into it.
    photo.capture(world.renderer.domElement)
    world.cockpit.snap()
    sound.shutter()
  }
  world.cockpit.setBike(game.bike.id as BikeId)
  if (game.scenery !== scenery) allowScenery()
  scenery = game.scenery
  world.cockpit.setReadout(game.speed, formatDistance(game.distance), game.distance)
  sound.setSilent(world.road.biome === 'moon')
  sound.pasture(dt, world.road.herdNearness('cow'), world.road.herdNearness('horse'))
  sound.update(dt, game.speed / 3.6 + world.atmosphere.storm * 16, world.atmosphere.wet, Math.max(world.wildlife.carNearness, world.wildlife.rumble), world.atmosphere.night < 0.5 && world.atmosphere.wet < 0.3 && world.road.biome !== 'moon')
  lens.update(dt, world.atmosphere.wet)
  hud.render()
  top.render()
  requestAnimationFrame(frame)
}

game.load().then(() => {
  hud.renderAccount()
  // Start at cruising speed rather than accelerating from a crawl on every page load.
  game.speed = currentSpeed(game.ride, Date.now())
  welcomeBack()
  requestAnimationFrame(frame)
  // Frames stop while the tab is in the background; keep the ride and the drink timer going,
  // so the energy drink can still appear, and be heard, while you are in another tab.
  setInterval(() => {
    if (document.hidden) game.tick()
    if (game.drinkLeft <= 0 && document.title !== TITLE) document.title = TITLE
  }, 2000)
})

const debugMenu = () => {
  if (location.hash === '#debug') void import('./debug').then((m) => m.showDebugMenu(game, world))
}
debugMenu()
window.addEventListener('hashchange', debugMenu)

if (import.meta.env.DEV) Object.assign(window, { rando: { game, world, hud, sound } })
