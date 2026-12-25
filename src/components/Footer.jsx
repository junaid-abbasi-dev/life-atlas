import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { LogoMark } from "./Logo.jsx"

function mulberry32(seed) {
  return function next() {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function gauss(rand) {
  const u = Math.max(1e-6, rand())
  const v = rand()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(Math.PI * 2 * v)
}

function useFooterTheme() {
  const [theme, setTheme] = useState(() => (
    document.documentElement.dataset.theme === "dark" ? "dark" : "light"
  ))

  useEffect(() => {
    const root = document.documentElement
    const sync = () => setTheme(root.dataset.theme === "dark" ? "dark" : "light")
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] })
    return () => observer.disconnect()
  }, [])

  return theme
}

function FooterGrain() {
  const canvasRef = useRef(null)
  const theme = useFooterTheme()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined

    function draw() {
      const rect = canvas.getBoundingClientRect()
      const width = Math.max(1, Math.floor(rect.width))
      const height = Math.max(1, Math.floor(rect.height))
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext("2d")
      if (!ctx) return
      const image = ctx.createImageData(width, height)
      const rand = mulberry32(91)
      const light = theme !== "dark"
      for (let i = 0; i < image.data.length; i += 4) {
        const shade = light ? 70 + Math.floor(rand() * 50) : 150 + Math.floor(rand() * 105)
        image.data[i] = shade
        image.data[i + 1] = shade - 6
        image.data[i + 2] = shade - 10
        image.data[i + 3] = 22 + Math.floor(rand() * 28)
      }
      ctx.putImageData(image, 0, 0)
    }

    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [theme])

  return <canvas ref={canvasRef} className="site-footer-grain" aria-hidden="true" />
}

function FooterArt() {
  const canvasRef = useRef(null)
  const theme = useFooterTheme()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined

    function draw() {
      const light = theme !== "dark"
      const rect = canvas.getBoundingClientRect()
      const width = Math.max(1, rect.width)
      const height = Math.max(1, rect.height)
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      const ctx = canvas.getContext("2d")
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      const rand = mulberry32(2026)
      const cx = width * 0.6
      const cy = height * 0.62
      const tilt = 0.62
      const rotation = -0.28
      const maxR = Math.min(width * 0.48, height * 0.78)
      const mobile = width < 520
      const mapW = Math.max(1, Math.floor(width))
      const mapH = Math.max(1, Math.floor(height))
      const warm = new Float32Array(mapW * mapH)
      const cool = new Float32Array(mapW * mapH)

      function project(x, y) {
        const rx = x * Math.cos(rotation) - y * Math.sin(rotation)
        const ry = x * Math.sin(rotation) + y * Math.cos(rotation)
        return [cx + rx, cy + ry * tilt]
      }

      function armPoint(arm, t) {
        const theta = 0.4 + t * Math.PI * 2.7
        const radius = maxR * (0.1 + 0.9 * Math.pow(t, 0.82))
        const wobble = Math.sin(t * 18 + arm) * maxR * 0.018
        const angle = theta + arm * Math.PI
        return [
          Math.cos(angle) * (radius + wobble),
          Math.sin(angle) * (radius + wobble),
          angle,
        ]
      }

      function addLight(x, y, warmAmount, coolAmount) {
        const ix = Math.round(x)
        const iy = Math.round(y)
        if (ix < 0 || iy < 0 || ix >= mapW || iy >= mapH) return
        const index = iy * mapW + ix
        warm[index] += warmAmount
        cool[index] += coolAmount
      }

      function blurField(source) {
        const next = new Float32Array(source.length)
        for (let y = 1; y < mapH - 1; y += 1) {
          for (let x = 1; x < mapW - 1; x += 1) {
            const i = y * mapW + x
            next[i] = (
              source[i] * 4 +
              source[i - 1] + source[i + 1] +
              source[i - mapW] + source[i + mapW] +
              source[i - mapW - 1] + source[i - mapW + 1] +
              source[i + mapW - 1] + source[i + mapW + 1]
            ) / 12
          }
        }
        return next
      }

      const diskSamples = mobile ? 2200 : 4800
      for (let i = 0; i < diskSamples; i += 1) {
        const angle = rand() * Math.PI * 2
        const radius = Math.pow(rand(), 0.62) * maxR * 0.95
        const [sx, sy] = project(Math.cos(angle) * radius, Math.sin(angle) * radius)
        const fade = 1 - radius / (maxR * 0.95)
        addLight(sx, sy, 0.05 + fade * 0.12, 0.01)
      }

      for (let i = 0; i < (mobile ? 700 : 1400); i += 1) {
        const along = (rand() - 0.5) * maxR * 0.42
        const across = gauss(rand) * maxR * 0.035
        const [sx, sy] = project(along, across)
        addLight(sx, sy, 0.55, 0.04)
      }

      const armSamples = mobile ? 16000 : 42000
      for (let i = 0; i < armSamples; i += 1) {
        const arm = i % 2
        const t = Math.pow(rand(), 0.7)
        const [x, y, angle] = armPoint(arm, t)
        const spread = 10 + t * 24
        const ox = gauss(rand) * spread
        const oy = gauss(rand) * spread * 0.42
        const px = x + Math.cos(angle + Math.PI / 2) * ox + Math.cos(angle) * oy
        const py = y + Math.sin(angle + Math.PI / 2) * ox + Math.sin(angle) * oy
        const [sx, sy] = project(px, py)
        const clump = 0.65 + 0.7 * Math.abs(Math.sin(t * 22 + arm * 2.4))
        const fade = ((1 - t) * 0.85 + 0.28) * clump
        const blue = t > 0.22 && rand() > 0.38
        addLight(sx, sy, fade * (blue ? 0.34 : 0.62), blue ? fade * 0.36 : 0.04)
      }

      const dustSamples = mobile ? 1600 : 3400
      for (let i = 0; i < dustSamples; i += 1) {
        const arm = i % 2
        const t = 0.12 + rand() * 0.7
        const [x, y, angle] = armPoint(arm, t)
        const ox = -7 - rand() * 8 + gauss(rand) * 2.4
        const px = x + Math.cos(angle + Math.PI / 2) * ox
        const py = y + Math.sin(angle + Math.PI / 2) * ox
        const [sx, sy] = project(px, py)
        addLight(sx, sy, -0.72, -0.2)
      }

      for (let y = 0; y < mapH; y += 1) {
        for (let x = 0; x < mapW; x += 1) {
          const dx = (x - cx) / (maxR * 0.26)
          const dy = (y - cy) / (maxR * 0.26 * tilt)
          const rx = dx * Math.cos(rotation) + dy * Math.sin(rotation)
          const ry = -dx * Math.sin(rotation) + dy * Math.cos(rotation)
          const d = rx * rx + ry * ry
          if (d < 1) {
            const glow = Math.pow(1 - d, 1.7)
            const index = y * mapW + x
            warm[index] += glow * 1.8
            cool[index] += glow * 0.15
          }
        }
      }

      let warmBlur = warm
      let coolBlur = cool
      const passes = mobile ? 4 : 6
      for (let i = 0; i < passes; i += 1) {
        warmBlur = blurField(warmBlur)
        coolBlur = blurField(coolBlur)
      }

      const glowCanvas = document.createElement("canvas")
      glowCanvas.width = mapW
      glowCanvas.height = mapH
      const glowCtx = glowCanvas.getContext("2d")
      const image = glowCtx.createImageData(mapW, mapH)
      for (let i = 0; i < warmBlur.length; i += 1) {
        const w = Math.max(0, warmBlur[i])
        const c = Math.max(0, coolBlur[i])
        const glow = 1 - Math.exp(-(w * 2.4 + c * 1.3))
        const p = i * 4
        if (light) {
          image.data[p] = Math.min(255, 92 * glow * (0.95 + c * 0.04))
          image.data[p + 1] = Math.min(255, 72 * glow * (0.9 + c * 0.08))
          image.data[p + 2] = Math.min(255, 58 * glow * (0.82 + c * 0.12))
        } else {
          image.data[p] = Math.min(255, 255 * glow * (0.92 + c * 0.05))
          image.data[p + 1] = Math.min(255, 255 * glow * (0.82 + c * 0.12))
          image.data[p + 2] = Math.min(255, 255 * glow * (0.66 + c * 0.28))
        }
        image.data[p + 3] = Math.min(255, 255 * Math.min(1, glow * 1.15))
      }
      glowCtx.putImageData(image, 0, 0)
      ctx.drawImage(glowCanvas, 0, 0, width, height)

      ctx.globalCompositeOperation = light ? "source-over" : "lighter"
      const fieldStars = mobile ? 320 : 780
      for (let i = 0; i < fieldStars; i += 1) {
        const px = rand() * width
        const py = rand() * height
        const mag = Math.pow(rand(), 2.8)
        ctx.beginPath()
        ctx.fillStyle = light
          ? `rgba(62, 48, 40, ${0.12 + mag * 0.55})`
          : `rgba(236, 232, 224, ${0.1 + mag * 0.75})`
        ctx.arc(px, py, 0.3 + mag * 1.05, 0, Math.PI * 2)
        ctx.fill()
      }

      const sharpStars = mobile ? 420 : 860
      for (let i = 0; i < sharpStars; i += 1) {
        const arm = i % 2
        const t = Math.pow(rand(), 0.7)
        const [x, y, angle] = armPoint(arm, t)
        const spread = 4 + t * 14
        const px = x + Math.cos(angle + Math.PI / 2) * gauss(rand) * spread
        const py = y + Math.sin(angle + Math.PI / 2) * gauss(rand) * spread
        const [sx, sy] = project(px, py)
        const mag = Math.pow(rand(), 2.2)
        ctx.beginPath()
        ctx.fillStyle = light
          ? `rgba(54, 42, 34, ${0.16 + mag * 0.55})`
          : `rgba(244, 236, 220, ${0.18 + mag * 0.7})`
        ctx.arc(sx, sy, 0.35 + mag * 0.9, 0, Math.PI * 2)
        ctx.fill()
      }

      for (let i = 0; i < 9; i += 1) {
        const px = rand() * width
        const py = height * 0.18 + rand() * height * 0.74
        const glow = ctx.createRadialGradient(px, py, 0, px, py, 5.5)
        glow.addColorStop(0, light ? "rgba(72, 54, 42, 0.55)" : "rgba(255, 252, 246, 0.9)")
        glow.addColorStop(0.35, light ? "rgba(92, 70, 54, 0.16)" : "rgba(220, 214, 200, 0.18)")
        glow.addColorStop(1, light ? "rgba(92, 70, 54, 0)" : "rgba(220, 214, 200, 0)")
        ctx.fillStyle = glow
        ctx.beginPath()
        ctx.arc(px, py, 5.5, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.globalCompositeOperation = "source-over"
    }

    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [theme])

  return <canvas ref={canvasRef} className="site-footer-art" aria-hidden="true" />
}

function Footer() {
  return (
    <footer className="site-footer-wrap">
      <div className="site-footer">
        <FooterGrain />
        <div className="site-footer-top">
          <div className="site-footer-brand">
            <Link className="site-footer-logo" to="/">
              <LogoMark className="site-footer-mark" />
              LifeAtlas
            </Link>
            <p>Find a person and ask about their life.</p>
            <a
              className="site-footer-github"
              href="https://github.com/junaid-abbasi-dev/life-atlas"
              target="_blank"
              rel="noreferrer"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.65 7.65 0 0 1 8 3.87c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"
                />
              </svg>
              GitHub
            </a>
          </div>
          <nav className="site-footer-cols" aria-label="Footer">
            <div>
              <p>Pages</p>
              <Link to="/">Home</Link>
              <Link to="/explore">Explore</Link>
              <Link to="/saved">Saved</Link>
              <Link to="/account">Account</Link>
              <Link to="/about">About</Link>
            </div>
            <div>
              <p>Sources</p>
              <a href="https://en.wikipedia.org/" target="_blank" rel="noreferrer">Wikipedia</a>
              <a href="https://www.wikidata.org/" target="_blank" rel="noreferrer">Wikidata</a>
              <a href="https://wikimedia.org/" target="_blank" rel="noreferrer">Wikimedia</a>
            </div>
            <div>
              <p>Credits</p>
              <Link to="/about">About LifeAtlas</Link>
              <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA</a>
            </div>
          </nav>
        </div>
        <div className="site-footer-meta">
          <p>© 2026 LifeAtlas. Article text from Wikipedia, CC BY-SA.</p>
          <p>Facts from Wikidata</p>
        </div>
        <FooterArt />
        <p className="site-footer-wordmark">LifeAtlas</p>
      </div>
    </footer>
  )
}

export default Footer
