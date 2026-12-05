import { defineConfig, loadEnv, type Plugin } from 'vite'
import { getRequestListener } from '@hono/node-server'

/** Serves the Hono API from the Vite dev server, so one process runs everything. */
function api(): Plugin {
  return {
    name: 'rando-api',
    configureServer(server) {
      Object.assign(process.env, loadEnv('development', process.cwd(), ''))
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api')) return next()
        try {
          const mod = await server.ssrLoadModule('/server/app.ts')
          await getRequestListener(mod.app.fetch)(req, res)
        } catch (err) {
          next(err)
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [api()],
  build: { chunkSizeWarningLimit: 1200 },
})
