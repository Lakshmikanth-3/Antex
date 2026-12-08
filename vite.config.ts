import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

/**
 * Dev only: serves the Vercel functions in api/circle/*.ts under `bun run dev`, so Circle wallets work locally.
 * Server secrets (CIRCLE_API_KEY) come from .env.local and stay on the dev server.
 */
function circleApiDev(): Plugin {
  return {
    name: 'circle-api-dev',
    configureServer(server) {
      Object.assign(process.env, loadEnv(server.config.mode, process.cwd(), ''))
      server.middlewares.use('/api/circle/', (req, res, next) => {
        const name = (req.url ?? '').split('?')[0].replace(/^\//, '')
        if (!/^[a-z-]+$/.test(name) || req.method !== 'POST') return next()
        let body = ''
        req.on('data', (c: Buffer) => (body += c.toString()))
        req.on('end', () => {
          void (async () => {
            try {
              const mod = (await server.ssrLoadModule(`/api/circle/${name}.ts`)) as { POST?: (r: Request) => Promise<Response> }
              if (!mod.POST) return next()
              const out = await mod.POST(
                new Request(`http://localhost/api/circle/${name}`, { method: 'POST', body, headers: { 'content-type': 'application/json' } }),
              )
              res.statusCode = out.status
              out.headers.forEach((v, k) => res.setHeader(k, v))
              res.end(await out.text())
            } catch (e) {
              res.statusCode = 500
              res.end(JSON.stringify({ error: e instanceof Error ? e.message : 'Server error' }))
            }
          })()
        })
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), nodePolyfills(), circleApiDev()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      '@tanstack/react-query',
      'wagmi',
      'wagmi/chains',
      'wagmi/connectors',
      'viem',
      'viem/chains',
      'connectkit',
      'framer-motion',
      'lucide-react',
      'sonner',
      'clsx',
      'tailwind-merge',
      'vite-plugin-node-polyfills/shims/buffer',
      'vite-plugin-node-polyfills/shims/global',
      'vite-plugin-node-polyfills/shims/process',
    ],
  },
  server: {
    allowedHosts: true,
    cors: true,
  },
})
