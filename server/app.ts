import { Hono, type Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { createRemoteJWKSet, jwtVerify, SignJWT } from 'jose'
import {
  advance,
  BOOST_SECONDS,
  DRINK_WINDOW,
  drinkOnOffer,
  eat,
  newRide,
  setLight,
  updateDrink,
  upgradeBike,
  type DrinkState,
  type RideState,
} from '../shared/game.js'
import { db, getUser, recordSession, saveRide, type UserRow } from './db.js'

const COOKIE = 'rando_session'
const SESSION_DAYS = 90
/** How much guest progress a brand new account may bring along, km. */
const GUEST_IMPORT_LIMIT = 25

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))

const isHosted = () => Boolean(process.env.VERCEL)
const googleClientId = () => process.env.GOOGLE_CLIENT_ID || ''
/** Name-only login, for local development without a Google client. Never on in production. */
const devLoginEnabled = () => !googleClientId() && !isHosted()

function secret(): Uint8Array {
  const value = process.env.SESSION_SECRET
  if (!value && isHosted()) throw new Error('SESSION_SECRET is not set')
  return new TextEncoder().encode(value || 'local-development-secret')
}

async function readBody(c: Context): Promise<Record<string, unknown>> {
  try {
    const parsed = JSON.parse(await c.req.text())
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

const num = (value: unknown, fallback = 0) =>
  typeof value === 'number' && isFinite(value) ? value : fallback

async function startSession(c: Context, userId: string) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret())
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: isHosted(),
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  })
}

async function sessionUser(c: Context): Promise<UserRow | undefined> {
  const token = getCookie(c, COOKIE)
  if (!token) return undefined
  try {
    const { payload } = await jwtVerify(token, secret())
    return payload.sub ? await getUser(payload.sub) : undefined
  } catch {
    return undefined
  }
}

/** Creates the account on first login and returns the ride brought up to now. */
async function signIn(c: Context, id: string, name: string, picture: string, guestDistance: number) {
  const now = Date.now()
  const client = await db()
  const existing = await getUser(id)
  if (!existing) {
    const distance = Math.min(Math.max(0, guestDistance), GUEST_IMPORT_LIMIT)
    await client.execute({
      sql: `INSERT INTO users (id, name, picture, distance, best_distance, bike_km, updated_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [id, name, picture, distance, distance, distance, now, now],
    })
  } else {
    await client.execute({ sql: 'UPDATE users SET name = ?, picture = ? WHERE id = ?', args: [name, picture, id] })
  }
  await startSession(c, id)
  return c.json(await touch((await getUser(id))!))
}

const rideOf = (user: UserRow): RideState => ({
  distance: user.distance,
  bike: user.bike,
  bikeKm: user.bike_km,
  food: user.food,
  tank: user.tank,
  boost: user.boost,
  light: Boolean(user.light),
  tz: user.tz,
})

const drinkOf = (user: UserRow): DrinkState | null =>
  user.drink_day ? { day: user.drink_day, at: user.drink_at, state: user.drink_state as DrinkState['state'] } : null

type Body = Record<string, unknown>
type Change = (ride: RideState, drink: DrinkState, now: number, body: Body) => { ride?: RideState | null; drink?: DrinkState }

/**
 * Every request from a rider comes through here. The server alone moves the ride forward,
 * from the time that has passed since it last heard from the game, so nothing the browser
 * says about distance or energy is ever trusted. `change` applies what the rider just did.
 */
async function touch(user: UserRow, change?: Change, body: Body = {}) {
  const now = Date.now()
  // The browser says which time zone the rider is in, so that night falls by their own clock.
  // That is the one thing taken on trust; it is kept within the range of real time zones.
  const tz = typeof body.tz === 'number' && isFinite(body.tz) ? Math.max(-720, Math.min(840, Math.round(body.tz))) : user.tz
  let ride = advance({ ...rideOf(user), tz }, (now - user.updated_at) / 1000, now)
  let drink = updateDrink(drinkOf(user), now, user.updated_at)
  if (change) {
    const result = change(ride, drink, now, body)
    ride = result.ride ?? ride
    drink = result.drink ?? drink
  }
  await saveRide(user.id, ride, drink, now)
  return {
    id: user.id,
    name: user.name,
    picture: user.picture,
    ride,
    bestDistance: Math.max(user.best_distance, ride.distance),
    // Times relative to now, so a wrong clock in the browser does not matter.
    drink: drink.state === 'pending' ? { in: drink.at - now, left: drink.at + DRINK_WINDOW * 1000 - now } : null,
  }
}

/** A route that applies one action by the signed-in rider and answers with the ride. */
const action = (change?: Change) => async (c: Context) => {
  const user = await sessionUser(c)
  if (!user) return c.json({ error: 'Not signed in' }, 401)
  return c.json(await touch(user, change, await readBody(c)))
}

export const app = new Hono().basePath('/api')

app.onError((err, c) => {
  console.error(err)
  return c.json({ error: 'Server error' }, 500)
})

app.get('/config', (c) => c.json({ googleClientId: googleClientId(), devLogin: devLoginEnabled() }))

app.get('/me', async (c) => {
  const user = await sessionUser(c)
  if (!user) return c.json({ user: null })
  return c.json({ user: await touch(user) })
})

app.post('/auth/google', async (c) => {
  const body = await readBody(c)
  const clientId = googleClientId()
  if (!clientId) return c.json({ error: 'Google login is not configured' }, 503)
  if (typeof body.credential !== 'string') return c.json({ error: 'Missing credential' }, 400)
  let claims
  try {
    const verified = await jwtVerify(body.credential, googleKeys, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: clientId,
    })
    claims = verified.payload
  } catch {
    return c.json({ error: 'Google sign-in could not be verified' }, 401)
  }
  // Toplist names are public, so show "Firstname L." rather than the full name.
  const given = String(claims.given_name || claims.name || 'Rider')
  const family = String(claims.family_name || '')
  const name = (family ? `${given} ${family[0]}.` : given).slice(0, 40)
  return signIn(c, `google:${claims.sub}`, name, String(claims.picture || ''), num(body.guestDistance))
})

app.post('/auth/dev', async (c) => {
  if (!devLoginEnabled()) return c.json({ error: 'Not available' }, 404)
  const body = await readBody(c)
  const name = String(body.name || '').trim().slice(0, 24) || 'Dev Rider'
  return signIn(c, `dev:${name.toLowerCase()}`, name, '', num(body.guestDistance))
})

app.post('/auth/logout', (c) => {
  deleteCookie(c, COOKIE, { path: '/' })
  return c.json({ ok: true })
})

// Heartbeat from an open game. It carries no numbers: the server works out the ride itself.
// Usage statistics. The game calls this when it opens, once a minute while it is on screen and
// when it is put away, so the last call marks the end of the visit. Guests are counted too.
app.post('/session', async (c) => {
  const id = (await readBody(c)).id
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) return c.json({ error: 'Bad session id' }, 400)
  const user = await sessionUser(c)
  await recordSession(id, user?.id ?? null, Date.now())
  return c.json({ ok: true })
})

app.post('/sync', action())

app.post('/eat', action((ride) => ({ ride: eat(ride) })))

app.post('/upgrade', action((ride) => ({ ride: upgradeBike(ride) })))

app.post(
  '/drink',
  action((ride, drink, now) =>
    drinkOnOffer(drink, now) ? { ride: { ...ride, boost: BOOST_SECONDS }, drink: { ...drink, state: 'taken' } } : {},
  ),
)

app.post('/light', action((ride, _drink, _now, body) => ({ ride: setLight(ride, body.on === true) })))

app.post('/restart', action((ride) => ({ ride: { ...newRide(), tz: ride.tz } })))

app.get('/toplist', async (c) => {
  const me = await sessionUser(c)
  const client = await db()
  const top = await client.execute(
    'SELECT id, name, picture, best_distance, bike FROM users WHERE best_distance > 0 ORDER BY best_distance DESC LIMIT 50',
  )
  let myRank: number | null = null
  if (me && me.best_distance > 0) {
    const ahead = await client.execute({
      sql: 'SELECT COUNT(*) AS n FROM users WHERE best_distance > ?',
      args: [me.best_distance],
    })
    myRank = Number(ahead.rows[0].n) + 1
  }
  return c.json({
    riders: top.rows.map((row, i) => ({
      rank: i + 1,
      name: String(row.name),
      picture: String(row.picture),
      distance: Number(row.best_distance),
      bike: Number(row.bike),
      me: row.id === me?.id,
    })),
    myRank,
  })
})
