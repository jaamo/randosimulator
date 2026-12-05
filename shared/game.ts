/** Game rules shared by the browser and the API, so both agree on the numbers. See GAME-LOGIC.md. */

export interface Food {
  id: string
  name: string
  icon: string
}

/** The food ladder, worst to best. Only the best unlocked one is on offer. */
export const FOODS: Food[] = [
  { id: 'vesi', name: 'Vesi', icon: '💧' },
  { id: 'banaani', name: 'Banaani', icon: '🍌' },
  { id: 'karkki', name: 'Karkki', icon: '🍬' },
  { id: 'sipsit', name: 'Sipsit', icon: '🥔' },
  { id: 'bounty', name: 'Bounty', icon: '🥥' },
  { id: 'snickers', name: 'Snickers', icon: '🥜' },
  { id: 'tupla', name: 'Tupla', icon: '🍫' },
  { id: 'vaniljakastike', name: 'Vaniljakastike', icon: '🥛' },
  { id: 'roiskelappa', name: 'Roiskeläppä', icon: '🍕' },
  { id: 'vihreakuula', name: 'Vihreä kuula', icon: '🟢' },
]

export const DRINK: Food = { id: 'energiajuoma', name: 'Energy drink', icon: '🥤' }

/** A full tank lasts this long, on every bike and every food. */
export const TANK_SECONDS = 3600
/** One bite: three of them fill the tank. */
export const BITE_SECONDS = TANK_SECONDS / 3
/** Speed with an empty tank, km/h. */
export const BONK_SPEED = 10
export const BOOST_FACTOR = 1.5
export const BOOST_SECONDS = 3600
/** How long an energy drink stays on offer, seconds. */
export const DRINK_WINDOW = 300
/** The drink shows up this long after the game is opened, seconds: [min, max]. */
export const DRINK_DELAY: [number, number] = [60, 1800]
/** A gap between heartbeats longer than this means the game was closed, seconds. */
export const OPEN_GAP = 150

/**
 * Top speed for each of the ten foods on a bike. The steps grow: the last one is
 * three times the first, so the long waits late on are rewarded with bigger leaps.
 */
function speeds(min: number, max: number): number[] {
  const weights = Array.from({ length: FOODS.length - 1 }, (_, i) => 1 + i / 4)
  const total = weights.reduce((a, b) => a + b, 0)
  const out = [min]
  let sum = 0
  for (const w of weights) {
    sum += w
    out.push(Math.round((min + ((max - min) * sum) / total) * 10) / 10)
  }
  return out
}

export interface Bike {
  id: string
  name: string
  icon: string
  /** Top speed with each food in the stomach, km/h. */
  speeds: number[]
  /** Kilometres on this bike at which each food unlocks. */
  unlocks: number[]
  /** Kilometres on this bike needed to move on to the next one; null on the last bike. */
  upgradeKm: number | null
}

export const BIKES: Bike[] = [
  {
    id: 'hybrid',
    name: 'Steel hybrid',
    icon: '🚲',
    speeds: speeds(15, 20),
    unlocks: [0, 15, 40, 80, 150, 250, 450, 750, 1200, 2000],
    upgradeKm: 3000,
  },
  {
    id: 'randonneur',
    name: 'Lightweight randonneur',
    icon: '🚴',
    speeds: speeds(20, 28),
    unlocks: [0, 20, 60, 125, 250, 500, 900, 1750, 3300, 6250],
    upgradeKm: 9000,
  },
  {
    id: 'carbon',
    name: 'Carbon bike',
    icon: '🚀',
    speeds: speeds(28, 40),
    unlocks: [0, 30, 85, 200, 450, 950, 2000, 4200, 8800, 18500],
    upgradeKm: null,
  },
]

export interface RideState {
  /** Total km over all bikes; this is what the top list ranks. */
  distance: number
  /** Index into BIKES. */
  bike: number
  /** km ridden on the current bike. */
  bikeKm: number
  /** Index into FOODS of what was eaten last; it sets the speed while the tank lasts. */
  food: number
  /** Seconds of riding left in the tank. */
  tank: number
  /** Seconds of energy drink boost left. */
  boost: number
}

export function newRide(): RideState {
  return { distance: 0, bike: 0, bikeKm: 0, food: 0, tank: TANK_SECONDS, boost: 0 }
}

/** Index of the best food unlocked on this bike so far. */
export function unlockedFood(bike: number, bikeKm: number): number {
  const unlocks = BIKES[bike].unlocks
  let i = 0
  // A hair of tolerance so a ride sitting exactly on a threshold counts.
  while (i + 1 < unlocks.length && bikeKm + 1e-9 >= unlocks[i + 1]) i++
  return i
}

export function foodSpeed(bike: number, food: number): number {
  return BIKES[bike].speeds[food]
}

export function currentSpeed(ride: RideState): number {
  return (ride.tank > 0 ? foodSpeed(ride.bike, ride.food) : BONK_SPEED) * (ride.boost > 0 ? BOOST_FACTOR : 1)
}

/**
 * Moves the ride forward by `seconds`, however long that is: at the food's speed
 * while the tank lasts and at bonk speed afterwards, half as fast again while boosted.
 */
export function advance(ride: RideState, seconds: number): RideState {
  let { distance, bikeKm, tank, boost } = ride
  let left = Math.max(0, seconds)
  for (let guard = 0; left > 1e-9 && guard < 8; guard++) {
    const speed = currentSpeed({ ...ride, tank, boost })
    const step = Math.min(left, tank > 0 ? tank : Infinity, boost > 0 ? boost : Infinity)
    const km = (speed * step) / 3600
    distance += km
    bikeKm += km
    tank = tank - step < 1e-6 ? 0 : tank - step
    boost = boost - step < 1e-6 ? 0 : boost - step
    left -= step
  }
  return { ...ride, distance, bikeKm, tank, boost }
}

/**
 * One bite of the food on offer, or null when there is no room for it.
 * The first bite of a newly unlocked food switches to it and fills the tank.
 */
export function eat(ride: RideState): RideState | null {
  const best = unlockedFood(ride.bike, ride.bikeKm)
  if (best > ride.food) return { ...ride, food: best, tank: TANK_SECONDS }
  if (ride.tank >= TANK_SECONDS - 1) return null
  return { ...ride, tank: Math.min(TANK_SECONDS, ride.tank + BITE_SECONDS) }
}

export function canUpgrade(ride: RideState): boolean {
  const need = BIKES[ride.bike].upgradeKm
  return need !== null && ride.bikeKm >= need
}

/** The next bike: back to water, with a full tank. Null when it has not been earned. */
export function upgradeBike(ride: RideState): RideState | null {
  if (!canUpgrade(ride)) return null
  return { ...ride, bike: ride.bike + 1, bikeKm: 0, food: 0, tank: TANK_SECONDS }
}

// --- scenery ---

export interface Environment {
  id: string
  name: string
  /** Total kilometres at which the road starts passing through it. */
  unlockKm: number
}

/** Environments in the order they open up. The ride starts in the forest. */
export const ENVIRONMENTS: Environment[] = [
  { id: 'forest', name: 'Forest', unlockKm: 0 },
  { id: 'lake', name: 'Lake', unlockKm: 5 },
  { id: 'field', name: 'Farm fields', unlockKm: 20 },
  { id: 'meadow', name: 'Grass field', unlockKm: 50 },
  { id: 'suburb', name: 'Suburb', unlockKm: 120 },
  { id: 'city', name: 'City', unlockKm: 300 },
  { id: 'industrial', name: 'Industrial area', unlockKm: 500 },
  { id: 'bridge', name: 'Bridge', unlockKm: 700 },
  { id: 'swamp', name: 'Swamp', unlockKm: 1000 },
  { id: 'desert', name: 'Desert', unlockKm: 1500 },
  { id: 'snow', name: 'Snowy forest', unlockKm: 3000 },
  { id: 'ridge', name: 'Mountain ridge', unlockKm: 6000 },
  { id: 'wasteland', name: 'Wasteland', unlockKm: 9000 },
  { id: 'moon', name: 'The Moon', unlockKm: 14000 },
  { id: 'airport', name: 'Airport', unlockKm: 20000 },
]

/** How many environments a ride of this total distance has opened up. */
export function environmentsUnlocked(distance: number): number {
  let n = 1
  while (n < ENVIRONMENTS.length && distance + 1e-9 >= ENVIRONMENTS[n].unlockKm) n++
  return n
}

// --- energy drink ---

export interface DrinkState {
  /** The day this drink belongs to; there is one per day. */
  day: string
  /** When it appears, ms. */
  at: number
  state: 'pending' | 'taken' | 'missed'
}

export const dayKey = (now: number) => new Date(now).toISOString().slice(0, 10)

/**
 * Brings the day's drink up to date. Called on every heartbeat from an open game.
 * `lastSeen` is the previous heartbeat: the drink only counts as shown if the game was open
 * when it appeared, otherwise it is put off until 1 to 30 minutes into this visit.
 */
export function updateDrink(drink: DrinkState | null, now: number, lastSeen: number, random = Math.random): DrinkState {
  const later = () => now + (DRINK_DELAY[0] + random() * (DRINK_DELAY[1] - DRINK_DELAY[0])) * 1000
  const today = dayKey(now)
  if (!drink || drink.day !== today) return { day: today, at: later(), state: 'pending' }
  if (drink.state !== 'pending' || now < drink.at) return drink
  const wasOpen = lastSeen >= drink.at || now - lastSeen <= OPEN_GAP * 1000
  if (!wasOpen) return { ...drink, at: later() }
  if (now > drink.at + DRINK_WINDOW * 1000) return { ...drink, state: 'missed' }
  return drink
}

export function drinkOnOffer(drink: DrinkState | null, now: number): boolean {
  return !!drink && drink.state === 'pending' && now >= drink.at && now <= drink.at + DRINK_WINDOW * 1000
}

// --- formatting ---

export function formatDistance(km: number): string {
  if (km < 10) return km.toFixed(2)
  if (km < 1000) return km.toFixed(1)
  return Math.round(km).toLocaleString('en-US').replace(/,/g, ' ')
}

export function formatDuration(seconds: number): string {
  if (!isFinite(seconds)) return '—'
  if (seconds < 60) return `${Math.ceil(seconds)} s`
  if (seconds < 3600) return `${Math.ceil(seconds / 60)} min`
  if (seconds < 86400) return `${(seconds / 3600).toFixed(1)} h`
  return `${(seconds / 86400).toFixed(1)} d`
}
