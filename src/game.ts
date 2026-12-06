import {
  advance,
  BIKES,
  BONK_SPEED,
  BOOST_SECONDS,
  canUpgrade,
  currentSpeed,
  DRINK_WINDOW,
  eat,
  ENVIRONMENTS,
  environmentsUnlocked,
  type Environment,
  FOODS,
  foodSpeed,
  inTheDark,
  newRide,
  setLight,
  TANK_SECONDS,
  unlockedFood,
  updateDrink,
  upgradeBike,
  type Bike,
  type DrinkState,
  type Food,
  type RideState,
} from '../shared/game'
import { api, timeZone, type User } from './api'

const SAVE_KEY = 'rando.save.v2'
const SYNC_EVERY = 20_000
const SAVE_EVERY = 3000

interface GuestSave {
  ride: RideState
  drink: DrinkState | null
  at: number
}

/**
 * The ride itself. The rules live in shared/game.ts; this runs them locally so the screen
 * is always up to date, and keeps the ride saved. For a signed-in rider the server runs the
 * same rules and has the last word; a guest's ride lives in this browser only.
 */
export class Game {
  ride: RideState = newRide()
  bestDistance = 0
  /** Speed shown on screen, km/h. Eases towards the real speed so changes feel physical. */
  speed = BONK_SPEED
  user: User | null = null
  /** Kilometres ridden while the game was closed or in the background. */
  awayGain = 0

  /** Set by the debug menu: stops saving, so test values never reach the account or the top list. */
  detached = false

  /** A new food has been unlocked and is waiting to be eaten. */
  onUnlock?: (food: Food) => void
  /** Enough kilometres for the next bike. */
  onBikeReady?: (next: Bike) => void
  /** The ride has gone far enough to reach a new kind of scenery. */
  onScenery?: (environment: Environment) => void
  onBonk?: () => void
  /** The day's energy drink has appeared. */
  onDrink?: () => void
  onDrinkMissed?: () => void

  /** When today's energy drink appears and goes away, on this browser's clock. */
  private drink: { at: number; until: number } | null = null
  private guestDrink: DrinkState | null = null
  private drinkShown = false
  private lastTick = Date.now()
  private lastSave = Date.now()
  private lastSync = Date.now()
  private bonkAnnounced = false
  private upgradeAnnounced = false
  /** Debug: how far the game's clock is ahead of the real one, ms. */
  private skew = 0

  /** The time the rules go by. */
  private now() {
    return Date.now() + this.skew
  }

  /** It is dark and the light is off: the speed is capped until it is switched on. */
  get inTheDark() {
    return inTheDark(this.ride, this.now())
  }

  get lightOn() {
    return this.ride.light
  }

  /** Switches the front light. */
  setLight(on: boolean): boolean {
    const next = setLight(this.ride, on)
    if (!next) return false
    this.ride = next
    if (this.online) void this.send(() => api.light(on))
    else this.saveGuest()
    return true
  }

  /** Debug: makes it this hour of the day for the rules, or follows the real clock again with null. Stops saving. */
  holdHour(hour: number | null) {
    this.detached = true
    const before = this.skew
    if (hour === null) this.skew = 0
    else {
      const d = new Date()
      const real = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600
      this.skew = (hour - real) * 3_600_000
    }
    this.lastTick += this.skew - before
  }

  get distance() {
    return this.ride.distance
  }

  /** Tank level, 0 to 1. */
  get energy() {
    return this.ride.tank / TANK_SECONDS
  }

  get bonked() {
    return this.ride.tank <= 0
  }

  get bike(): Bike {
    return BIKES[this.ride.bike]
  }

  /** Index of the food on offer: the best one unlocked on this bike. */
  get foodLevel() {
    return unlockedFood(this.ride.bike, this.ride.bikeKm)
  }

  get food(): Food {
    return FOODS[this.foodLevel]
  }

  /** The food on offer has not been tasted yet. */
  get foodIsNew() {
    return this.foodLevel > this.ride.food
  }

  /** Top speed with the food on offer, km/h. */
  get potentialSpeed() {
    return foodSpeed(this.ride.bike, this.foodLevel)
  }

  get full() {
    return !this.foodIsNew && this.ride.tank >= TANK_SECONDS - 1
  }

  get canUpgrade() {
    return canUpgrade(this.ride)
  }

  /** How many environments the road may pass through. */
  get scenery() {
    return environmentsUnlocked(this.ride.distance)
  }

  get boosted() {
    return this.ride.boost > 0
  }

  /** Seconds the energy drink is still on offer; 0 when there is none. */
  get drinkLeft() {
    const now = Date.now()
    return this.drink && now >= this.drink.at && now < this.drink.until ? (this.drink.until - now) / 1000 : 0
  }

  /** Loads the signed-in rider's ride from the server, or the guest ride from this browser. */
  async load() {
    try {
      const { user } = await api.me()
      if (user) return this.adopt(user)
    } catch {
      // Offline or the API is down: play as a guest.
    }
    this.loadGuest()
  }

  private loadGuest() {
    const now = Date.now()
    this.user = null
    this.ride = { ...newRide(), tz: timeZone() }
    this.guestDrink = null
    let seen = 0
    try {
      const save = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null') as GuestSave | null
      if (save && isFinite(save.ride.distance) && BIKES[save.ride.bike] && FOODS[save.ride.food]) {
        // Saves from before the night rule have no light: it starts switched off.
        const saved = { ...save.ride, light: save.ride.light === true, tz: timeZone() }
        this.ride = advance(saved, (now - save.at) / 1000, now)
        this.awayGain = this.ride.distance - save.ride.distance
        this.guestDrink = save.drink
        seen = save.at
      }
    } catch {
      // A broken save just means a fresh start.
    }
    this.bestDistance = this.ride.distance
    this.lastTick = now
    this.guestHeartbeat(now, seen)
  }

  /** Switches to a signed-in rider's ride as the server has it. */
  adopt(user: User) {
    const now = Date.now()
    this.user = user
    this.ride = user.ride
    this.skew = 0
    this.bestDistance = Math.max(user.bestDistance, user.ride.distance)
    this.drink = user.drink && { at: now + user.drink.in, until: now + user.drink.left }
    this.lastTick = this.lastSync = now
  }

  async signOut() {
    await this.sync()
    await api.logout().catch(() => {})
    this.loadGuest()
    this.awayGain = 0
  }

  private queued = 0
  private queue: Promise<unknown> = Promise.resolve()

  /**
   * Sends one action to the server. Actions go out one at a time, and the server's version of
   * the ride is taken over only once nothing else is on its way, so quick clicks never flicker.
   */
  private send(call: () => Promise<User>): Promise<void> {
    this.queued++
    const run = this.queue.then(call).then(
      (user) => {
        if (--this.queued === 0 && this.user && !this.detached) this.adopt(user)
      },
      () => {
        // Offline: the next heartbeat brings the two back together.
        this.queued--
      },
    )
    this.queue = run
    return run
  }

  private get online() {
    return this.user !== null && !this.detached
  }

  /** One bite of the food on offer. False when the tank is already full. */
  eat(): boolean {
    const next = eat(this.ride)
    if (!next) return false
    this.ride = next
    if (this.online) void this.send(api.eat)
    return true
  }

  upgradeBike(): boolean {
    const next = upgradeBike(this.ride)
    if (!next) return false
    this.ride = next
    this.upgradeAnnounced = false
    if (this.online) void this.send(api.upgrade)
    return true
  }

  grabDrink(): boolean {
    if (this.drinkLeft <= 0) return false
    this.drink = null
    this.drinkShown = false
    this.ride = { ...this.ride, boost: BOOST_SECONDS }
    if (this.guestDrink) this.guestDrink = { ...this.guestDrink, state: 'taken' }
    if (this.online) void this.send(api.drink)
    else this.saveGuest()
    return true
  }

  /** Advances the ride by the real time that has passed, even if the tab was asleep. */
  tick() {
    const now = this.now()
    const elapsed = Math.max(0, (now - this.lastTick) / 1000)
    this.lastTick = now
    const hadFood = this.foodLevel
    const hadScenery = this.scenery
    if (this.ride.tz !== timeZone()) this.ride = { ...this.ride, tz: timeZone() }
    const ride = advance(this.ride, elapsed, now)
    if (elapsed > 30) this.awayGain = ride.distance - this.ride.distance
    this.ride = ride
    this.bestDistance = Math.max(this.bestDistance, ride.distance)

    const target = currentSpeed(ride, now)
    const dt = Math.min(elapsed, 0.25)
    // Slowing down when bonked is quicker than building speed back up.
    this.speed += (target - this.speed) * (1 - Math.exp(-dt / (target < this.speed ? 1.2 : 2.2)))

    if (this.foodLevel > hadFood) this.onUnlock?.(this.food)
    if (this.scenery > hadScenery) this.onScenery?.(ENVIRONMENTS[this.scenery - 1])
    if (this.canUpgrade && !this.upgradeAnnounced) {
      this.upgradeAnnounced = true
      this.onBikeReady?.(BIKES[ride.bike + 1])
    }
    if (this.bonked && !this.bonkAnnounced) this.onBonk?.()
    this.bonkAnnounced = this.bonked

    const offered = this.drinkLeft > 0
    if (offered && !this.drinkShown) this.onDrink?.()
    if (!offered && this.drinkShown) {
      this.drink = null
      this.onDrinkMissed?.()
    }
    this.drinkShown = offered

    const real = Date.now()
    if (real - this.lastSave > SAVE_EVERY) this.guestHeartbeat(real, this.lastSave)
    if (this.user && real - this.lastSync > SYNC_EVERY) void this.sync()
  }

  /** For a guest this browser does what the server does for an account: schedule the drink and save. */
  private guestHeartbeat(now: number, lastSeen: number) {
    this.lastSave = now
    if (this.user || this.detached) return
    this.guestDrink = updateDrink(this.guestDrink, now, lastSeen)
    const { at, state } = this.guestDrink
    this.drink = state === 'pending' ? { at, until: at + DRINK_WINDOW * 1000 } : null
    this.saveGuest()
  }

  private saveGuest() {
    if (this.user || this.detached) return
    const save: GuestSave = { ride: this.ride, drink: this.guestDrink, at: Date.now() }
    localStorage.setItem(SAVE_KEY, JSON.stringify(save))
  }

  /** Heartbeat: tells the server the game is open and picks up its version of the ride. */
  async sync() {
    if (this.detached) return
    if (!this.user) return this.saveGuest()
    this.lastSync = Date.now()
    await this.send(api.sync)
  }

  /** Saves as the page is closing. An account needs nothing: the server keeps the ride going itself. */
  flush() {
    this.saveGuest()
  }

  async restart() {
    this.detached = false
    this.upgradeAnnounced = false
    if (this.user) {
      await this.queue
      this.adopt(await api.restart())
    } else {
      this.ride = { ...newRide(), tz: timeZone() }
      this.lastTick = this.now()
      this.saveGuest()
    }
  }

  /** Debug: jump to a bike and food level, with a full tank. Stops saving. */
  setProgress(bike: number, food: number) {
    this.detached = true
    this.upgradeAnnounced = false
    this.ride = { ...this.ride, bike, bikeKm: BIKES[bike].unlocks[food], food, tank: TANK_SECONDS }
  }

  /** Debug: change the ride directly. Stops saving. */
  debug(change: Partial<RideState>) {
    this.detached = true
    this.ride = { ...this.ride, ...change }
  }

  /** Debug: put an energy drink on offer right now. Stops saving. */
  offerDrink() {
    this.detached = true
    this.drink = { at: Date.now(), until: Date.now() + DRINK_WINDOW * 1000 }
  }
}
