import { execSync } from 'node:child_process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import sitemap from 'vite-plugin-sitemap'

// Date of the last commit, such as "25 de diciembre de 2026", for the footer.
// Without git, it is the date of the build.
const getLastUpdate = () => {
  let date = new Date()
  try {
    date = new Date(execSync('git log -1 --format=%cI', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim())
  } catch {
    console.warn('No git history: the footer will show the build date')
  }
  return date.toLocaleDateString('es-PR', { dateStyle: 'long', timeZone: 'America/Puerto_Rico' })
}

export default defineConfig({
  define: {
    'import.meta.env.LAST_UPDATE': JSON.stringify(getLastUpdate()),
  },
  plugins: [
    react(),
    sitemap({
      hostname: 'https://www.huevosexpresspr.com',
      dynamicRoutes: [
        '/product',
        '/history',
        '/heroes',
        '/calendar',
        '/privacidad',
      ],
    }),
  ],
  server: {
    host: '127.0.0.1',
    port: 3000,
    proxy: {
      '/api': 'http://localhost:5000'
    }
  },
  test: {
    exclude: ['e2e/**', 'node_modules/**'],
  }
})