/** Sky, clouds, laboratory skyline and the pool of blue liquid. Colours drift from day to evening, night and morning. */
import { FIELD } from '../config.ts'
import { INK } from './mascots.ts'

type Ctx = CanvasRenderingContext2D
type RGB = [number, number, number]
const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB
interface Theme { top: RGB; bottom: RGB; cloud: RGB; far: RGB; near: RGB; pool: RGB; deep: RGB; night: number }
const theme = (top: string, bottom: string, cloud: string, far: string, near: string, pool: string, deep: string, night: number): Theme => ({ top: rgb(top), bottom: rgb(bottom), cloud: rgb(cloud), far: rgb(far), near: rgb(near), pool: rgb(pool), deep: rgb(deep), night })

/** All in WebLab blue and white */
const THEMES = [
  theme('#2f8cf6', '#d3eaff', '#ffffff', '#a3cffb', '#7fbbf9', '#1677f2', '#0a4cb0', 0), // day
  theme('#2450c8', '#a9c4ff', '#dfe8ff', '#7f9fee', '#5f85e6', '#1a5fe0', '#0c3694', 0.25), // evening
  theme('#061130', '#1d4c9f', '#2f559c', '#173a7c', '#122f69', '#0f4fb8', '#071f56', 1), // night
  theme('#6bb9ff', '#f6faff', '#ffffff', '#c3e0fd', '#a2cffb', '#2b8bf7', '#0d5fd0', 0), // clear morning
]
const COLORS = ['top', 'bottom', 'cloud', 'far', 'near', 'pool', 'deep'] as const
const css = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return s - Math.floor(s)
}
const SNIPPETS = ['<weblab/>', 'git push', 'score++', '{ }', 'while (up) fly()', 'H2O', '01101', 'flap();', 'const lab', '</body>']

export function createBackground(reducedMotion: boolean) {
  let from = 0
  let to = 0
  let blend = 1
  const now = structuredClone(THEMES[0])
  let clouds = 0
  let scroll = 0
  let time = 0

  const each = (offset: number, span: number, width: number, draw: (i: number, x: number) => void) => {
    for (let i = Math.floor(offset / span) - 1; i * span - offset < width + span; i++) draw(i, i * span - offset)
  }
  const wave = (x: number) => FIELD + Math.sin((x + scroll) * 0.031) * 2.4 + Math.sin((x + scroll) * 0.013 + time * 1.7) * 3

  /** The sunburst behind the mascot in the official picture */
  function rays(ctx: Ctx, w: number, top: number) {
    const cx = w * 0.5, cy = FIELD * 0.62, r = Math.hypot(w, FIELD - top)
    const turn = reducedMotion ? 0 : time * 0.02
    ctx.fillStyle = css(now.cloud, 0.1 - now.night * 0.055)
    ctx.beginPath()
    for (let i = 0; i < 18; i++) {
      const a = turn + (i / 18) * Math.PI * 2
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
      ctx.lineTo(cx + Math.cos(a + 0.175) * r, cy + Math.sin(a + 0.175) * r)
    }
    ctx.fill()
  }

  function stars(ctx: Ctx, w: number, top: number) {
    if (now.night < 0.05) return
    for (let i = 0; i < 38; i++) {
      const tw = 0.45 + 0.55 * Math.sin(time * (1 + hash(i)) + i)
      ctx.fillStyle = `rgba(255,255,255,${Math.max(0, now.night * tw * 0.8).toFixed(3)})`
      const s = 1 + hash(i + 50) * 1.8
      ctx.fillRect(hash(i + 9) * w, top + hash(i + 90) * (FIELD - top) * 0.7, s, s)
    }
  }

  /** Faint hand-drawn symbols: magnifier, browser window and </> from the second mascot picture, and a molecule */
  function doodles(ctx: Ctx, w: number, top: number) {
    ctx.strokeStyle = css(now.cloud, 0.24 + now.night * 0.1)
    ctx.lineWidth = 5
    ctx.lineCap = ctx.lineJoin = 'round'
    each(scroll * 0.06, 210, w, (i, x) => {
      ctx.save()
      ctx.translate(x + hash(i + 3) * 80, top + (FIELD - top) * (0.1 + hash(i) * 0.55) + (reducedMotion ? 0 : Math.sin(time * 0.7 + i) * 6))
      ctx.rotate((hash(i + 7) - 0.5) * 0.5)
      ctx.beginPath()
      const k = ((i % 4) + 4) % 4
      if (k === 0) {
        ctx.arc(0, 0, 18, 0, 7)
        ctx.moveTo(-8, 18); ctx.lineTo(-16, 34)
      } else if (k === 1) {
        ctx.roundRect(-30, -21, 60, 42, 5)
        ctx.moveTo(-30, -8); ctx.lineTo(30, -8)
      } else if (k === 2) {
        ctx.moveTo(-17, -12); ctx.lineTo(-31, 0); ctx.lineTo(-17, 12)
        ctx.moveTo(5, -18); ctx.lineTo(-5, 18)
        ctx.moveTo(17, -12); ctx.lineTo(31, 0); ctx.lineTo(17, 12)
      } else {
        for (let n = 0; n <= 6; n++) ctx.lineTo(Math.cos((n * Math.PI) / 3) * 19, Math.sin((n * Math.PI) / 3) * 19)
        ctx.moveTo(19, 0); ctx.lineTo(34, 0)
        ctx.moveTo(46, 0); ctx.arc(40, 0, 6, 0, 7)
      }
      ctx.stroke()
      ctx.restore()
    })
  }

  function cloudLayer(ctx: Ctx, w: number, top: number) {
    for (const [speed, span, size, alpha] of [[0.5, 330, 0.7, 0.4], [1, 430, 1.1, 0.75]] as const) {
      ctx.fillStyle = css(now.cloud, alpha)
      each(clouds * speed, span, w, (i, x) => {
        const s = size * (0.75 + hash(i * 3 + span) * 0.5)
        const y = top + (FIELD - top) * (0.08 + hash(i + span) * 0.5)
        x += hash(i + 5) * 120
        ctx.beginPath()
        ctx.roundRect(x, y - 13 * s, 118 * s, 26 * s, 13 * s)
        ctx.moveTo(x + 65 * s, y - 13 * s)
        ctx.arc(x + 42 * s, y - 13 * s, 23 * s, 0, 7)
        ctx.moveTo(x + 91 * s, y - 9 * s)
        ctx.arc(x + 74 * s, y - 9 * s, 17 * s, 0, 7)
        ctx.fill()
      })
    }
  }

  /** Two rows of laboratory buildings: flasks, servers, browser windows, test tubes */
  function skyline(ctx: Ctx, w: number, speed: number, scale: number, seed: number, color: RGB) {
    const y = FIELD / scale
    const lit = css(now.cloud, 0.3 + now.night * 0.2)
    ctx.save()
    ctx.scale(scale, scale)
    each((scroll * speed) / scale, 118, w / scale, (i, x) => {
      const r = hash(i + seed), h = 74 + r * 88
      ctx.fillStyle = css(color)
      ctx.beginPath()
      const kind = Math.floor(hash(i + seed + 19) * 4)
      if (kind === 0) {
        ctx.moveTo(x + 42, y - h); ctx.lineTo(x + 70, y - h); ctx.lineTo(x + 70, y - h * 0.62)
        ctx.lineTo(x + 112, y + 6); ctx.lineTo(x, y + 6); ctx.lineTo(x + 42, y - h * 0.62)
        ctx.closePath()
        ctx.roundRect(x + 36, y - h - 8, 40, 10, 5)
        ctx.fill()
        ctx.fillStyle = lit
        ctx.beginPath()
        ctx.moveTo(x + 32, y - h * 0.36); ctx.lineTo(x + 80, y - h * 0.36); ctx.lineTo(x + 100, y); ctx.lineTo(x + 12, y)
        ctx.fill()
      } else if (kind === 1) {
        ctx.roundRect(x + 14, y - h, 66, h + 6, 6)
        ctx.fill()
        ctx.fillStyle = lit
        for (let k = 0; k < Math.floor(h / 20) - 1; k++) ctx.fillRect(x + 24, y - h + 12 + k * 20, k % 3 === 1 ? 30 : 46, 6)
      } else if (kind === 2) {
        const t = y - h * 0.8
        ctx.roundRect(x + 4, t, 104, h * 0.8 + 6, 7)
        ctx.fill()
        ctx.fillStyle = lit
        ctx.fillRect(x + 4, t + 14, 104, 4)
        ctx.fillRect(x + 16, t + 28, 34, 26)
        ctx.fillRect(x + 58, t + 28, 38, 6)
        ctx.fillRect(x + 58, t + 40, 26, 6)
      } else {
        for (let k = 0; k < 3; k++) ctx.roundRect(x + 10 + k * 32, y - h * (0.6 + hash(i + k) * 0.35), 23, h, 11)
        ctx.fill()
      }
    })
    ctx.restore()
  }

  const surface = (ctx: Ctx, w: number, offset: number) => {
    ctx.beginPath()
    for (let x = -10; x <= w + 20; x += 18) ctx.lineTo(x, wave(x) + offset)
  }

  return {
    setStage(stage: number, instant = false) {
      const next = stage % THEMES.length
      if (next === to && !instant) return
      from = instant ? next : to
      to = next
      blend = instant ? 1 : 0
      apply()
    },
    step(dt: number, speed: number) {
      time += dt
      scroll += speed * dt
      clouds += (14 + speed * 0.07) * dt
      if (blend < 1) {
        blend = Math.min(1, blend + dt / 2.4)
        apply()
      }
    },
    /** Height of the liquid's surface, for things that float on it */
    wave,
    /** Everything behind the obstacles */
    drawSky(ctx: Ctx, w: number, top: number) {
      const g = ctx.createLinearGradient(0, top, 0, FIELD)
      g.addColorStop(0, css(now.top))
      g.addColorStop(1, css(now.bottom))
      ctx.fillStyle = g
      ctx.fillRect(0, top, w, FIELD - top + 8)
      rays(ctx, w, top)
      stars(ctx, w, top)
      doodles(ctx, w, top)
      cloudLayer(ctx, w, top)
      skyline(ctx, w, 0.12, 0.8, 21, now.far)
      skyline(ctx, w, 0.28, 1.05, 77, now.near)
    },
    /** The liquid, in front of the obstacles' feet */
    drawPool(ctx: Ctx, w: number, bottom: number) {
      surface(ctx, w, 0)
      ctx.lineTo(w + 20, bottom)
      ctx.lineTo(-10, bottom)
      const g = ctx.createLinearGradient(0, FIELD, 0, FIELD + 170)
      g.addColorStop(0, css(now.pool))
      g.addColorStop(1, css(now.deep))
      ctx.fillStyle = g
      ctx.fill()
      // code drifting in the liquid
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
      ctx.font = '600 15px ui-monospace,Menlo,Consolas,monospace'
      for (let row = 0, y = FIELD + 50; y < bottom + 10; row++, y += 46) {
        ctx.fillStyle = `rgba(255,255,255,${Math.max(0.08, 0.26 - row * 0.05)})`
        each(scroll + row * 70, 210, w, (i, x) => ctx.fillText(SNIPPETS[Math.floor(hash(i * 7 + row * 31) * SNIPPETS.length)], x + hash(i + row) * 50, y + (reducedMotion ? 0 : Math.sin(time * 1.3 + i * 2) * 3)))
      }
      // rising bubbles
      ctx.lineWidth = 2
      ctx.strokeStyle = 'rgba(255,255,255,.5)'
      each(scroll, 64, w, (i, x) => {
        const k = (time * (0.14 + hash(i) * 0.14) + hash(i + 4)) % 1
        ctx.beginPath()
        ctx.arc(x + hash(i + 8) * 50 + Math.sin(time * 2 + i) * 3, bottom + 8 + (FIELD + 16 - bottom - 8) * k, 2 + hash(i + 12) * 4, 0, 7)
        ctx.stroke()
      })
      // foam and outline
      ctx.lineJoin = 'round'
      surface(ctx, w, 6)
      ctx.lineWidth = 8
      ctx.strokeStyle = '#fff'
      ctx.stroke()
      surface(ctx, w, 0)
      ctx.lineWidth = 4.5
      ctx.strokeStyle = INK
      ctx.stroke()
    },
    /** Limits drawing to what is above (or below) the surface around x */
    clipAtSurface(ctx: Ctx, x: number, above: boolean) {
      ctx.beginPath()
      for (let i = -90; i <= 90; i += 10) ctx.lineTo(x + i, wave(x + i) + 2)
      const far = FIELD + (above ? -300 : 200)
      ctx.lineTo(x + 90, far)
      ctx.lineTo(x - 90, far)
      ctx.clip()
    },
  }

  function apply() {
    const k = blend * blend * (3 - 2 * blend)
    for (const key of COLORS) for (let i = 0; i < 3; i++) now[key][i] = THEMES[from][key][i] + (THEMES[to][key][i] - THEMES[from][key][i]) * k
    now.night = THEMES[from].night + (THEMES[to].night - THEMES[from].night) * k
  }
}
