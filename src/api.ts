import type { RideState } from '../shared/game'

export interface User {
  id: string
  name: string
  picture: string
  ride: RideState
  bestDistance: number
  /** Today's energy drink if still to come or on offer: ms until it appears and until it is gone. */
  drink: { in: number; left: number } | null
}

export interface TopRider {
  rank: number
  name: string
  picture: string
  distance: number
  bike: number
  me: boolean
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data as T
}

/** The browser's time zone, minutes ahead of UTC. The server needs it to know when it is night here. */
export const timeZone = () => -new Date().getTimezoneOffset()

export const api = {
  config: () => call<{ googleClientId: string; devLogin: boolean }>('/config'),
  me: () => call<{ user: User | null }>('/me'),
  google: (credential: string, guestDistance: number) => call<User>('/auth/google', { credential, guestDistance }),
  dev: (name: string, guestDistance: number) => call<User>('/auth/dev', { name, guestDistance }),
  logout: () => call<{ ok: true }>('/auth/logout', {}),
  sync: () => call<User>('/sync', { tz: timeZone() }),
  eat: () => call<User>('/eat', { tz: timeZone() }),
  upgrade: () => call<User>('/upgrade', { tz: timeZone() }),
  drink: () => call<User>('/drink', { tz: timeZone() }),
  light: (on: boolean) => call<User>('/light', { on, tz: timeZone() }),
  restart: () => call<User>('/restart', { tz: timeZone() }),
  toplist: () => call<{ riders: TopRider[]; myRank: number | null }>('/toplist'),
}
