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
      const redirect = `<script>
(function () {
  var base = "/life-atlas";
  var path = location.pathname;
  if (path.indexOf(base) === 0) path = path.slice(base.length);
  path = path.replace(/^\\/+/, "").replace(/\\/+$/, "");
  if (!path || path === "index.html" || /\\.[a-z0-9]+$/i.test(path)) return;
  location.replace(base + "/#/" + path + location.search);
})();
</script>`
      const html = readFileSync(indexPath, "utf8").replace("<head>", "<head>" + redirect)
      writeFileSync(resolve(rootDir, "dist", "404.html"), html)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: "/life-atlas/",
  plugins: [react(), spaFallback()],
})