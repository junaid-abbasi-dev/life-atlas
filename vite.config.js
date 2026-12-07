import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { copyFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = dirname(fileURLToPath(import.meta.url))

// GitHub Pages serves 404.html for unknown paths. Copying index.html there
// keeps /article/... URLs working on refresh and direct open.
function spaFallback() {
  return {
    name: "spa-github-pages-fallback",
    closeBundle() {
      const dist = resolve(rootDir, "dist")
      const index = resolve(dist, "index.html")
      const notFound = resolve(dist, "404.html")
      if (existsSync(index)) {
        copyFileSync(index, notFound)
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: "/life-atlas/",
  plugins: [react(), spaFallback()],
})
