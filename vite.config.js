import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { copyFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { answerFromArticle } from "./src/server/answer.js"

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

function askRoute(apiKey) {
  return {
    name: "ask-route",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (request.url !== "/api/ask" || request.method !== "POST") {
          next()
          return
        }
        const chunks = []
        for await (const chunk of request) {
          chunks.push(chunk)
        }
        const body = JSON.parse(Buffer.concat(chunks).toString())
        const answer = await answerFromArticle(body.question, body.article, apiKey)
        response.setHeader("Content-Type", "application/json")
        response.end(JSON.stringify({ answer }))
      })
    },
  }
}
// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, rootDir, "")
  return {
    base: "/life-atlas/",
    plugins: [react(), spaFallback(), askRoute(env.GEMINI_API_KEY)],
  }
})