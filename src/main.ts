import { currentSpeed, DRINK, ENVIRONMENTS, FOODS, formatDistance } from '../shared/game'
import { Sound } from './audio'
import { Game } from './game'
import type { BikeId } from './scene/cockpit'
import type { Biome } from './scene/road'
import { World } from './scene/world'
import { Lens } from './lens'
import { Photo } from './photo'
import { Hud } from './ui'

const game = new Game()
const sound = new Sound()
const world = new World(document.getElementById('scene') as HTMLCanvasElement, [...FOODS, DRINK].map((f) => f.id))
const hud = new Hud(game, sound)
const lens = new Lens()
const photo = new Photo()
document.getElementById('btn-photo')!.addEventListener('click', () => photo.take())
window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'c' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
  if (document.querySelector('dialog[open]') || (e.target as HTMLElement).closest?.('input, textarea, select')) return
  photo.take()
})

hud.onEat = (food) => world.cockpit.eat(food.id)
hud.onLight = (on) => (world.cockpit.lightOn = on)
hud.restoreLight()
world.cockpit.onBite = (id) => sound.eat(id)
world.wildlife.onBark = () => sound.bark()
world.wildlife.onJet = () => sound.jet()
world.wildlife.onSound = (name, volume) => sound.effect(name, volume)
world.atmosphere.onLightning = () => sound.thunder()
world.atmosphere.onWeatherChange = (kind) => hud.setWeather(kind)

game.onUnlock = (food) => {
  sound.levelUp()
  hud.toast(`${food.icon} ${food.name} unlocked!`, `Have a bite to ride at ${game.potentialSpeed.toFixed(1)} km/h.`, true)
}
const allowScenery = (show?: Biome) =>
  world.road.allow(ENVIRONMENTS.slice(0, game.scenery).map((e) => e.id as Biome), show)
game.onScenery = (environment) => {
  sound.levelUp()
  allowScenery(environment.id as Biome)
  hud.toast(`🗺️ New scenery: ${environment.name}`, 'Coming up just ahead.', true)
}
game.onBikeReady = (next) => {
  sound.levelUp()
  hud.toast(`${next.icon} New bike ready!`, `The ${next.name.toLowerCase()} is waiting for you.`, true)
}
const TITLE = document.title
game.onDrink = () => {
  sound.drinkAlert()
  document.title = `${DRINK.icon} Energy drink! · ${TITLE}`
  hud.toast(`${DRINK.icon} An energy drink!`, 'Grab it within five minutes.', true)
}
game.onDrinkMissed = () => hud.toast('The energy drink is gone', 'There will be another one tomorrow.')
game.onBonk = () => sound.bonk()

window.addEventListener('pointerdown', () => sound.unlock(), { once: true })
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
  world.motionBlur = game.bike.id === 'carbon'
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
  sound.update(dt, game.speed / 3.6 + world.atmosphere.storm * 16, world.atmosphere.wet, Math.max(world.wildlife.carNearness, world.wildlife.rumble), world.atmosphere.night < 0.5 && world.atmosphere.wet < 0.3 && world.road.biome !== 'moon')
  lens.update(dt, world.atmosphere.wet)
  hud.render()
  requestAnimationFrame(frame)
}

game.load().then(() => {
  hud.renderAccount()
  // Start at cruising speed rather than accelerating from a crawl on every page load.
  game.speed = currentSpeed(game.ride)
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
