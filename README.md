# Rando Cyclist Simulator

An endless clicker: you ride a low-poly road forever and keep yourself going by eating.
A full tank lasts an hour; with food in it you ride at the speed of your food and bike, and when
it runs out you crawl along at 10 km/h. Kilometres unlock better foods and, eventually, better
bikes. The first unlock takes an hour, the last ones many days. The ride keeps rolling while the
game is closed. The full rules are in [GAME-LOGIC.md](GAME-LOGIC.md).

## Run locally

```
npm install
npm run dev        # http://localhost:3001
```

The dev server listens on localhost only. Add `-- --host` to reach it from another machine.

Without any configuration the game uses a local database file (`data/local.db`) and offers a
name-only test login in place of Google.

## How it is built

| Part | Where | Notes |
| --- | --- | --- |
| Game rules | `shared/game.ts` | Foods, bikes, speeds, energy drink. Used by both browser and API. |
| 3D scene | `src/scene/` | three.js. Road and biomes, weather, cockpit, animals and cars. |
| HUD and game loop | `src/` | Plain TypeScript and CSS, no framework. |
| API | `server/` | Hono, TypeScript. Served by Vite in dev and as a Vercel function (`api/index.ts`) when hosted. |
| Database | libSQL | A local file in dev, a free [Turso](https://turso.tech) database when hosted. |

The API never takes a distance from the browser: the server moves each ride forward itself from
the time that has passed, and the browser only reports what the rider did.

## Deploy for free (Vercel + Turso)

1. **Database.** Create a Turso database and an auth token (`turso db create rando`, `turso db tokens create rando`).
2. **Google login.** In Google Cloud Console create an OAuth client of type "Web application" and add
   your site's URL (and `http://localhost:3001`) under Authorized JavaScript origins.
3. **Vercel.** Import the project and set these environment variables (see `.env.example`):
   `GOOGLE_CLIENT_ID`, `SESSION_SECRET` (any long random string), `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`.

To use Google login locally, copy `.env.example` to `.env` and fill in `GOOGLE_CLIENT_ID`.
