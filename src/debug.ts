import { ALL_PERKS as PERKS } from './scene/perks3'
import { BIKES, FOODS } from '../shared/game'
import type { Game } from './game'
import { WEATHER, type WeatherKind } from './scene/atmosphere'
import { BIOME_LABELS, BIOMES, type Biome } from './scene/road'
import type { World } from './scene/world'

/** Test menu, shown when the page is opened with #debug in the URL. */
export function showDebugMenu(game: Game, world: World) {
  if (document.getElementById('debug')) return
  const panel = document.createElement('aside')
  panel.id = 'debug'
  panel.className = 'panel'

  // The menu folds away to just this bar, and remembers it.
  const fold = document.createElement('button')
  fold.className = 'fold'
  const setFolded = (folded: boolean) => {
    panel.classList.toggle('folded', folded)
    fold.textContent = folded ? '🐞 Debug ▸' : '🐞 Debug ▾'
    fold.title = folded ? 'Show the debug menu' : 'Minimize the debug menu'
    fold.setAttribute('aria-expanded', String(!folded))
    localStorage.setItem('rando.debug.folded', folded ? '1' : '0')
  }
  fold.addEventListener('click', () => setFolded(!panel.classList.contains('folded')))
  panel.append(fold)
  setFolded(localStorage.getItem('rando.debug.folded') !== '0')

  const heading = (text: string) => {
    const h = document.createElement('h3')
    h.textContent = text
    panel.append(h)
  }
  const button = (text: string, onClick: () => void) => {
    const b = document.createElement('button')
    b.textContent = text
    b.addEventListener('click', onClick)
    return b
  }

  const paused = () => {
    note.textContent = game.user ? 'Saving to your account is paused until you reload.' : 'Saving is paused until you reload.'
  }

  const select = (options: [string, string][], onPick: (value: string) => void) => {
    const s = document.createElement('select')
    for (const [value, text] of options) s.append(new Option(text, value))
    s.addEventListener('change', () => onPick(s.value))
    s.addEventListener('keydown', (e) => e.stopPropagation())
    panel.append(s)
    return s
  }

  // --- progress ---
  heading('Bike')
  const bike = select(BIKES.map((b, i): [string, string] => [String(i), `${b.icon} ${b.name}`]), () => setProgress())
  heading('Food')
  const food = select(FOODS.map((f, i): [string, string] => [String(i), `${i + 1}. ${f.icon} ${f.name}`]), () => setProgress())
  bike.value = String(game.ride.bike)
  food.value = String(game.foodLevel)
  const setProgress = () => {
    game.setProgress(Number(bike.value), Number(food.value))
    paused()
  }
  heading('Ride')
  panel.append(
    button('🪫 Empty the tank', () => (game.debug({ tank: 0 }), paused())),
    button('⏩ 100 m before the next unlock', () => {
      const b = game.bike
      const next = b.unlocks[game.foodLevel + 1] ?? b.upgradeKm
      if (next !== null) game.debug({ bikeKm: next - 0.1 })
      paused()
    }),
    button('🚲 100 m before the next bike', () => {
      const need = game.bike.upgradeKm
      if (need !== null) game.debug({ bikeKm: need - 0.1 })
      paused()
    }),
    button('🥤 Offer an energy drink', () => (game.offerDrink(), paused())),
  )

  // --- environment ---
  heading('Environment')
  select(
    [['', 'Automatic'], ...BIOMES.map((b): [string, string] => [b, BIOME_LABELS[b]])],
    (value) => value && world.road.setBiome(value as Biome),
  )

  // --- perks ---
  heading('Spawn')
  const spawner = select(
    [
      ['', 'Pick one…'],
      ['cheer', 'Cheering people'],
      ['camp', 'Camping cyclists'],
      ['dog', 'Dog'],
      ['cat', 'Cat'],
      ['plane', 'Airplane'],
      ['landing', 'Airliner landing (airport)'],
      ['car', 'Car'],
      ['birds', 'Birds'],
      ['fox', 'Fox'],
      ['squirrel', 'Squirrel'],
      ['moose', 'Moose'],
    ],
    (value) => {
      if (value) world.wildlife.spawn(value, game.speed / 3.6, world.road.biome)
      spawner.value = ''
    },
  )

  // --- rare sights ---
  heading('Rare sights')
  const NIGHT = ['aurora', 'meteors', 'wisps', 'fireworks', 'comet', 'harvestmoon', 'owl', 'bats', 'juhannus', 'ghostrider', 'hedgehogs']
  /** Shows a sight now, first moving the road somewhere it belongs if need be. */
  const trigger = (id: string) => {
    const perk = PERKS.find((p) => p.id === id)
    if (!perk) return
    if (NIGHT.includes(id)) world.atmosphere.holdTime(23)
    // Sights appear up the road, so that is where the biome has to fit, not just under the rider.
    const ahead = (z: number) => world.road.biomeAt(z)
    const suits = (b: Biome) => (perk.biomes ? perk.biomes.includes(b) : b !== 'moon')
    const fits = suits(world.road.biome) && suits(ahead(-230)) && suits(ahead(-160))
    if (!fits) world.road.setBiome(perk.biomes ? perk.biomes[0] : 'forest')
    setTimeout(() => world.wildlife.spawn(id, game.speed / 3.6, world.road.biome), fits ? 0 : 900)
  }
  const sights = select(
    [['', `Pick one of ${PERKS.length}…`], ...[...PERKS].sort((a, b) => a.label.localeCompare(b.label)).map((p): [string, string] => [p.id, `${p.label} · ${p.biomes ? p.biomes.join(', ') : 'anywhere'}`])],
    (value) => {
      if (value) trigger(value)
      sights.value = ''
    },
  )
  panel.append(button('🎲 Random sight', () => trigger(PERKS[Math.floor(Math.random() * PERKS.length)].id)))

  // --- weather ---
  heading('Weather')
  const weatherButtons = new Map<WeatherKind | 'auto', HTMLButtonElement>()
  const mark = (active: WeatherKind | 'auto') => weatherButtons.forEach((b, key) => b.classList.toggle('on', key === active))
  const auto = button('🎲 Automatic', () => {
    world.atmosphere.holdWeather(null)
    mark('auto')
  })
  weatherButtons.set('auto', auto)
  panel.append(auto)
  for (const kind of Object.keys(WEATHER) as WeatherKind[]) {
    const b = button(`${WEATHER[kind].icon} ${WEATHER[kind].label}`, () => {
      world.atmosphere.holdWeather(kind)
      mark(kind)
    })
    weatherButtons.set(kind, b)
    panel.append(b)
  }
  mark('auto')

  // --- time of day ---
  heading('Time of day')
  const clock = document.createElement('input')
  clock.type = 'range'
  clock.min = '0'
  clock.max = '24'
  clock.step = '0.25'
  const label = document.createElement('small')
  const showTime = (pinned: boolean) => {
    const h = world.atmosphere.hour
    const text = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`
    label.textContent = pinned ? `Pinned at ${text}` : `Following the clock (${text})`
    clockButton.classList.toggle('on', !pinned)
  }
  const clockButton = button('🕒 Real time', () => {
    world.atmosphere.holdTime(null)
    game.holdHour(null)
    clock.value = String(world.atmosphere.hour)
    showTime(false)
  })
  clock.addEventListener('input', () => {
    world.atmosphere.holdTime(Number(clock.value))
    game.holdHour(Number(clock.value))
    showTime(true)
  })
  clock.value = String(world.atmosphere.hour)
  panel.append(clockButton, clock, label)
  showTime(false)

  const note = document.createElement('small')
  panel.append(note)
  document.body.append(panel)
}
