import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Die React-Oberfläche liegt weiterhin in src/renderer, gebaut wird nach dist/.
// Zusätzlich gibt es splash.html für das kleine Startfenster.
export default defineConfig({
  root: 'src/renderer',
  plugins: [react()],
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  build: {
    outDir: '../../dist',
    emptyOutDir: true,
    target: 'chrome105',
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./src/renderer/index.html', import.meta.url)),
        splash: fileURLToPath(new URL('./src/renderer/splash.html', import.meta.url))
      }
    }
  }
})
