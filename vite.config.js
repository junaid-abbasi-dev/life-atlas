import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = dirname(fileURLToPath(import.meta.url))

// Old path URLs such as /life-atlas/article/Ada%20Lovelace still 404 on
// GitHub Pages. Send them to the hash URL, which is served as index.html.
function spaFallback() {
  return {
    name: "spa-github-pages-fallback",
    closeBundle() {
      const indexPath = resolve(rootDir, "dist", "index.html")
      if (!existsSync(indexPath)) return
      const redirect = `<script src="/life-atlas/spa-fallback.js"></script>`
      const html = readFileSync(indexPath, "utf8").replace("<head>", "<head>" + redirect)
      writeFileSync(resolve(rootDir, "dist", "404.html"), html)
    },
  }
}

function productionCsp() {
  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com",
    "img-src 'self' https: data:",
    "connect-src 'self' https://life-atlas-1vye.onrender.com https://en.wikipedia.org https://www.wikidata.org https://wikimedia.org https://upload.wikimedia.org",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ")
  return {
    name: "production-csp",
    transformIndexHtml(html, ctx) {
      if (ctx.server) return html
      return html.replace("<head>", `<head>\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: "/life-atlas/",
  plugins: [react(), spaFallback(), productionCsp()],
})