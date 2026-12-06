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
    name: 'Helekama Polkuri',
    icon: '🚲',
    speeds: speeds(15, 20),
    unlocks: [0, 15, 40, 80, 150, 250, 450, 750, 1200, 2000],
    upgradeKm: 3000,
  },
  {
    id: 'randonneur',
    name: 'Kynion Grvel',
    icon: '🚴',
    speeds: speeds(20, 28),
    unlocks: [0, 20, 60, 125, 250, 500, 900, 1750, 3300, 6250],
    upgradeKm: 9000,
  },
  {
    id: 'carbon',
    name: 'Superfast Carbon',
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
  /** The front light is switched on. It goes off by itself at 8 in the morning. */
  light: boolean
  /** The rider's time zone, minutes ahead of UTC: night falls by the rider's own clock. */
  tz: number
}

export function newRide(): RideState {
  return { distance: 0, bike: 0, bikeKm: 0, food: 0, tank: TANK_SECONDS, boost: 0, light: false, tz: 0 }
}

// --- night and the light ---

/** It is dark from this hour in the evening until DARK_UNTIL in the morning, by the rider's clock. */
export const DARK_FROM = 21
export const DARK_UNTIL = 6
/** The light switches itself off at this hour every morning. */
export const LIGHT_OFF_HOUR = 8
/** Top speed in the dark without a light, km/h. */
export const DARK_SPEED = 10

const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS

/** Hour of the day on the rider's own clock, 0..24, at time `at` (ms). */
export function localHour(at: number, tz: number): number {
  const ms = (((at + tz * 60_000) % DAY_MS) + DAY_MS) % DAY_MS
  return ms / HOUR_MS
}

export function isDark(at: number, tz: number): boolean {
  const h = localHour(at, tz)
  return h >= DARK_FROM || h < DARK_UNTIL
}

/** Riding blind: it is dark and the light is off, so the speed is capped. */
export function inTheDark(ride: RideState, at: number): boolean {
  return !ride.light && isDark(at, ride.tz)
}

/** Seconds from `at` until the rider's clock next shows `hour`; a full day when it shows it right now. */
function secondsUntilHour(at: number, tz: number, hour: number): number {
  const h = localHour(at, tz)
  const ahead = (((hour - h) % 24) + 24) % 24
  return (ahead < 1e-9 ? 24 : ahead) * 3600
}

/** Switches the light. Null when it is already that way. */
export function setLight(ride: RideState, on: boolean): RideState | null {
  return ride.light === on ? null : { ...ride, light: on }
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

/** Speed at time `at` (ms): the food's speed or bonk speed, boosted or not, and capped when riding blind. */
export function currentSpeed(ride: RideState, at: number): number {
  const speed = (ride.tank > 0 ? foodSpeed(ride.bike, ride.food) : BONK_SPEED) * (ride.boost > 0 ? BOOST_FACTOR : 1)
  return inTheDark(ride, at) ? Math.min(speed, DARK_SPEED) : speed
}

/**
 * Moves the ride forward by the `seconds` that end at time `now` (ms), however long that is: at
 * the food's speed while the tank lasts and at bonk speed afterwards, half as fast again while
 * boosted, and no faster than DARK_SPEED through any dark hours ridden without a light. The light
 * goes off whenever the rider's clock passes LIGHT_OFF_HOUR.
 */
export function advance(ride: RideState, seconds: number, now: number): RideState {
  let { distance, bikeKm, tank, boost, light } = ride
  let left = Math.max(0, seconds)
  // Each pass runs to the next thing that changes the speed: three clock times a day, plus the
  // tank and the boost running out once each.
  for (let guard = 0; left > 1e-9 && guard < 100_000; guard++) {
    const at = now - left * 1000
    const state = { ...ride, tank, boost, light }
    const speed = currentSpeed(state, at)
    const lightsOut = secondsUntilHour(at, ride.tz, LIGHT_OFF_HOUR)
    const step = Math.min(
      left,
      tank > 0 ? tank : Infinity,
      boost > 0 ? boost : Infinity,
      lightsOut,
      secondsUntilHour(at, ride.tz, DARK_FROM),
      secondsUntilHour(at, ride.tz, DARK_UNTIL),
    )
    const km = (speed * step) / 3600
    distance += km
    bikeKm += km
    tank = tank - step < 1e-6 ? 0 : tank - step
    boost = boost - step < 1e-6 ? 0 : boost - step
    if (lightsOut - step < 1e-6) light = false
    left -= step
  }
  return { ...ride, distance, bikeKm, tank, boost, light }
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
