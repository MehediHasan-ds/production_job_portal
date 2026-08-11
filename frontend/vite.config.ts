import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.VITE_API_PROXY_TARGET || 'http://localhost:8000'
  return {
    plugins: [react()],
    define: {
      // Compile-time flag, see src/static.ts: the Vite dev server serves the
      // app and proxies /api; a production build is served by the FastAPI
      // backend, so the client talks to the backend origin directly.
      __SPA__: command === 'serve' ? 'true' : 'false',
    },
    server: {
      proxy: {
        // Forward /api unchanged: the backend middleware strips the prefix and
        // flags api_request, identical to same-origin /api calls in production.
        '/api': {
          target,
          changeOrigin: true,
        },
      },
    },
  }
})
