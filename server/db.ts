import { createClient, type Client } from '@libsql/client'
import { mkdirSync } from 'node:fs'
import type { DrinkState, RideState } from '../shared/game.js'

export interface UserRow {
  id: string
  name: string
  picture: string
  /** Total km over all bikes. */
  distance: number
  best_distance: number
  bike: number
  bike_km: number
  food: number
  tank: number
  boost: number
  /** 1 while the front light is on. */
  light: number
  /** The rider's time zone, minutes ahead of UTC. */
  tz: number
  drink_day: string
  drink_at: number
  drink_state: string
  /** Last time the game was heard from; the ride is stored as of this moment. */
  updated_at: number
  created_at: number
}

let ready: Promise<Client> | undefined

/** Opens the database once per process: Turso when configured, a local file otherwise. */
export function db(): Promise<Client> {
  ready ??= (async () => {
    const url = process.env.TURSO_DATABASE_URL
    if (!url) {
      if (process.env.VERCEL) throw new Error('TURSO_DATABASE_URL is not set')
      mkdirSync('data', { recursive: true })
    }
    const client = createClient({
      url: url || 'file:data/local.db',
      authToken: process.env.TURSO_AUTH_TOKEN || undefined,
    })
    await client.execute(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        picture TEXT NOT NULL DEFAULT '',
        distance REAL NOT NULL DEFAULT 0,
        best_distance REAL NOT NULL DEFAULT 0,
        bike INTEGER NOT NULL DEFAULT 0,
        bike_km REAL NOT NULL DEFAULT 0,
        food INTEGER NOT NULL DEFAULT 0,
        tank REAL NOT NULL DEFAULT 3600,
        boost REAL NOT NULL DEFAULT 0,
        light INTEGER NOT NULL DEFAULT 0,
        tz INTEGER NOT NULL DEFAULT 0,
        drink_day TEXT NOT NULL DEFAULT '',
        drink_at INTEGER NOT NULL DEFAULT 0,
        drink_state TEXT NOT NULL DEFAULT '',
        updated_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      )`)
    // Databases from before bikes and the food ladder: add the columns and start every ride over,
    // since distances earned under the old rules do not compare.
    const columns = (await client.execute('PRAGMA table_info(users)')).rows.map((r) => String(r.name))
    if (!columns.includes('bike_km')) {
      for (const column of [
        'bike INTEGER NOT NULL DEFAULT 0',
        'bike_km REAL NOT NULL DEFAULT 0',
        'food INTEGER NOT NULL DEFAULT 0',
        'tank REAL NOT NULL DEFAULT 3600',
        'boost REAL NOT NULL DEFAULT 0',
        "drink_day TEXT NOT NULL DEFAULT ''",
        'drink_at INTEGER NOT NULL DEFAULT 0',
        "drink_state TEXT NOT NULL DEFAULT ''",
      ]) {
        await client.execute(`ALTER TABLE users ADD COLUMN ${column}`)
      }
      await client.execute({ sql: 'UPDATE users SET distance = 0, best_distance = 0, updated_at = ?', args: [Date.now()] })
    }
    // Databases from before the night rule: every light starts switched off.
    if (!columns.includes('light')) {
      await client.execute('ALTER TABLE users ADD COLUMN light INTEGER NOT NULL DEFAULT 0')
      await client.execute('ALTER TABLE users ADD COLUMN tz INTEGER NOT NULL DEFAULT 0')
    }
    await client.execute('CREATE INDEX IF NOT EXISTS users_best ON users (best_distance DESC)')
    // Usage statistics: one row per visit to the game. Nothing about the browser or the network is kept.
    await client.execute(`
      CREATE TABLE IF NOT EXISTS play_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        started_at INTEGER NOT NULL,
        ended_at INTEGER NOT NULL
      )`)
    await client.execute('CREATE INDEX IF NOT EXISTS play_sessions_started ON play_sessions (started_at)')
    return client
  })()
  ready.catch(() => (ready = undefined))
  return ready
}

export async function getUser(id: string): Promise<UserRow | undefined> {
  const res = await (await db()).execute({ sql: 'SELECT * FROM users WHERE id = ?', args: [id] })
  return res.rows[0] as unknown as UserRow | undefined
}

/**
 * Notes that the visit `id` is going on at `now`: the first note sets when it started, every one
 * moves its end. `userId` is null for a guest; a visit that signs in part way keeps the account.
 */
export async function recordSession(id: string, userId: string | null, now: number) {
  await (await db()).execute({
    sql: `INSERT INTO play_sessions (id, user_id, started_at, ended_at) VALUES (?, ?, ?, ?)
          ON CONFLICT (id) DO UPDATE SET
            ended_at = MAX(ended_at, excluded.ended_at),
            user_id = COALESCE(excluded.user_id, user_id)`,
    args: [id, userId, now, now],
  })
}

export async function saveRide(id: string, ride: RideState, drink: DrinkState, now: number) {
  await (await db()).execute({
    sql: `UPDATE users SET distance = ?, bike = ?, bike_km = ?, food = ?, tank = ?, boost = ?, light = ?, tz = ?,
          drink_day = ?, drink_at = ?, drink_state = ?, updated_at = ?,
          best_distance = MAX(best_distance, ?) WHERE id = ?`,
    args: [
      ride.distance, ride.bike, ride.bikeKm, ride.food, ride.tank, ride.boost, ride.light ? 1 : 0, ride.tz,
      drink.day, drink.at, drink.state, now, ride.distance, id,
    ],
  })
}
