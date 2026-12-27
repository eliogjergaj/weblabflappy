/** How the obstacle pairs look. Outlines follow SHAPES in obstacles.ts exactly; only decoration is added inside. */
import { FIELD, PAIR_WIDTH } from '../config.ts'
import { openBottom, openTop, SHAPES, type Pair, type PairKind } from '../obstacles.ts'
import { INK, LIQUID } from './mascots.ts'

type Ctx = CanvasRenderingContext2D
const SKY = '#6dc4fc', GREEN = '#7ad489', GLASS = '#eaf5ff', NAVY = '#12306e'
const W = PAIR_WIDTH
const LINE = 4
const BOTTOM = FIELD + 40 // the feet of the lower half stand in the liquid

/** Filled shape whose ink outline lies inside its edge, so what you see is what you hit. */
function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string) {
  ctx.beginPath()
  ctx.roundRect(x + LINE / 2, y + LINE / 2, w - LINE, h - LINE, r)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.lineWidth = LINE
  ctx.strokeStyle = INK
  ctx.stroke()
}
const bar = (ctx: Ctx, x: number, y: number, w: number, h: number, fill: string) => {
  ctx.fillStyle = fill
  ctx.fillRect(x, y, w, h)
}
const dot = (ctx: Ctx, x: number, y: number, r: number, fill: string) => {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 7)
  ctx.fill()
}

/**
 * Every painter draws one half between y = 0 (the opening) and y = length, growing away from the opening.
 * The upper half is the same drawing turned over; `up` tells it apart, for text and liquids.
 */
type Painter = (ctx: Ctx, length: number, up: boolean, time: number, seed: number) => void

const COLORS = [LIQUID, GREEN, SKY]

const tube: Painter = (ctx, length, up, time, seed) => {
  const { inset, cap } = SHAPES.tube
  const x = inset, w = W - inset * 2, end = w / 2
  const color = COLORS[seed % 3]
  if (up) {
    // hanging test tube: the liquid has collected in its round end
    ctx.beginPath()
    ctx.roundRect(x + 2, 2, w - 4, length + end, [end - 2, end - 2, 0, 0])
    ctx.fillStyle = GLASS
    ctx.fill()
    ctx.save()
    ctx.clip()
    const level = 118 + (seed % 5) * 14
    ctx.beginPath()
    ctx.moveTo(0, -4)
    for (let i = 0; i <= W; i += 23) ctx.lineTo(i, level + Math.sin(i * 0.09 + time * 3) * 3)
    ctx.lineTo(W, -4)
    ctx.fillStyle = color
    ctx.fill()
    ctx.restore()
    for (let i = 0; i < 3; i++) dot(ctx, 34 + i * 13, 14 + ((time * (15 + i * 6) + i * 40) % (level - 24)), 3 + (i % 2) * 1.6, 'rgba(255,255,255,.6)')
    ctx.beginPath()
    ctx.roundRect(x + 2, 2, w - 4, length + end, [end - 2, end - 2, 0, 0])
    ctx.lineWidth = LINE
    ctx.strokeStyle = INK
    ctx.stroke()
  } else {
    box(ctx, x, 4, w, length, 0, GLASS)
    const level = 46 + (seed % 4) * 12
    ctx.beginPath()
    ctx.moveTo(x + 4, length)
    for (let i = 0; i <= 6; i++) ctx.lineTo(x + 4 + ((w - 8) * i) / 6, level + Math.sin(i * 1.5 + time * 3) * 3)
    ctx.lineTo(x + w - 4, length)
    ctx.fillStyle = color
    ctx.fill()
    for (let i = 0; i < 4; i++) {
      const span = Math.max(20, length - level - 10)
      dot(ctx, 30 + ((i * 17) % 38), length - ((time * (24 + i * 7) + i * 53) % span), 3 + (i % 3) * 1.4, 'rgba(255,255,255,.6)')
    }
    // graduation marks
    for (let y = level + 26; y < length - 20; y += 26) bar(ctx, W - inset - 22, y, (y / 26) & 1 ? 12 : 18, 3, 'rgba(11,12,22,.55)')
    box(ctx, 0, 0, W, cap, 7, '#fff')
  }
  // shine
  ctx.lineCap = 'round'
  ctx.lineWidth = 6
  ctx.strokeStyle = 'rgba(255,255,255,.8)'
  ctx.beginPath()
  ctx.moveTo(x + 13, up ? 46 : cap + 14)
  ctx.lineTo(x + 13, Math.max(60, length - 60))
  ctx.stroke()
}

const pipe: Painter = (ctx, length, up, time, seed) => {
  const { inset, cap } = SHAPES.pipe
  const w = W - inset * 2
  box(ctx, inset, 4, w, length, 0, '#4a9bf7')
  bar(ctx, inset + 8, cap, 10, length - cap, '#a9d6ff')
  bar(ctx, W - inset - 15, cap, 11, length - cap, '#1d63c9')
  for (let y = 128 + (seed % 3) * 18; y < length - 26; y += 150) {
    box(ctx, inset - 6, y, w + 12, 18, 4, '#cfe3fd')
    dot(ctx, inset + 6, y + 9, 2.6, INK)
    dot(ctx, W - inset - 6, y + 9, 2.6, INK)
  }
  const gy = 76
  if (length > 120) {
    // pressure gauge; its needle trembles
    dot(ctx, W / 2, gy, 22, INK)
    dot(ctx, W / 2, gy, 18, '#fff')
    ctx.lineWidth = 3
    ctx.strokeStyle = '#d93549'
    ctx.beginPath()
    const a = (up ? 1 : -1) * (0.9 + Math.sin(time * 5 + seed) * 0.35)
    ctx.moveTo(W / 2, gy)
    ctx.lineTo(W / 2 + Math.sin(a) * 13, gy + Math.cos(a) * (up ? 13 : -13))
    ctx.stroke()
    dot(ctx, W / 2, gy, 3.4, INK)
  }
  box(ctx, 0, 0, W, cap, 6, '#fff')
  bar(ctx, 6, cap - 9, W - 12, 4, '#cfe3fd')
  for (let i = 0; i < 4; i++) dot(ctx, 14 + i * 21.300, 10, 3, INK)
}

const server: Painter = (ctx, length, _up, time, seed) => {
  box(ctx, 0, 0, W, length, 8, '#dcebff')
  bar(ctx, 6, 8, 5, length - 8, '#fff')
  for (let i = 0, y = 11; y < length - 20; i++, y += 47) {
    box(ctx, 9, y, W - 18, 40, 5, i % 3 === seed % 3 ? LIQUID : NAVY)
    // blinking lights
    const on = Math.sin(time * (3 + ((i * 7 + seed) % 5)) + i * 2 + seed) > -0.2
    dot(ctx, 22, y + 14, 3.6, on ? GREEN : '#2b4a86')
    dot(ctx, 22, y + 26, 3.6, on ? '#2b4a86' : SKY)
    for (let k = 0; k < 3; k++) bar(ctx, 34, y + 10 + k * 8, k === 1 ? 32 : 42, 3.6, 'rgba(255,255,255,.45)')
  }
}

const CODE = [[0, 26, SKY], [1, 34, GREEN], [2, 22, '#fff'], [2, 30, SKY], [1, 18, '#ff9eb0'], [1, 38, '#fff'], [2, 26, GREEN], [0, 14, SKY]] as const
const code: Painter = (ctx, length, up, time, seed) => {
  box(ctx, 0, 0, W, length, 9, '#0f1f45')
  // window bar at the opening
  ctx.beginPath()
  ctx.roundRect(4, 4, W - 8, 21, [6, 6, 0, 0])
  ctx.fillStyle = '#fff'
  ctx.fill()
  bar(ctx, 2, 25, W - 4, LINE, INK)
  dot(ctx, 16, 14.500, 4, '#ff9eb0')
  dot(ctx, 28, 14.500, 4, '#ffd34d')
  dot(ctx, 40, 14.500, 4, GREEN)
  // the sign that says what this is, readable in both halves
  if (length > 96) {
    ctx.save()
    ctx.translate(W / 2, 57)
    if (up) ctx.scale(1, -1)
    ctx.fillStyle = '#fff'
    ctx.font = '800 27px ui-monospace,Menlo,Consolas,monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(['{ }', '</>', '404', 'if()'][seed % 4], 0, 0)
    ctx.restore()
  }
  for (let i = 0, y = 88; y < length - 12; i++, y += 17) {
    const [tab, w, c] = CODE[(i + seed) % CODE.length]
    ctx.globalAlpha = 0.85
    bar(ctx, 14 + tab * 10, y, w, 6, c)
    if (i === 1 && Math.sin(time * 6) > 0) bar(ctx, 18 + tab * 10 + w, y - 4, 4, 14, '#fff')
    ctx.globalAlpha = 1
  }
}

const drum: Painter = (ctx, length, up, _time, seed) => {
  const { inset, cap } = SHAPES.drum
  const w = W - inset * 2
  for (let i = 0, y = cap - LINE; y < length; i++, y += 104) {
    const color = COLORS[(i + seed) % 3]
    box(ctx, inset, y, w, 108, 0, color)
    bar(ctx, inset + 8, y + 6, 8, 96, 'rgba(255,255,255,.4)')
    bar(ctx, inset + 2, y + 24, w - 4, 4, INK)
    bar(ctx, inset + 2, y + 82, w - 4, 4, INK)
    // label with formula
    box(ctx, inset + 15, y + 36, w - 30, 38, 4, '#fff')
    ctx.save()
    ctx.translate(W / 2, y + 55.500)
    if (up) ctx.scale(1, -1)
    ctx.fillStyle = INK
    ctx.font = '800 18px "Inter Tight Variable","Inter Tight",system-ui,sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(['H₂O', 'JS', 'CSS', 'O₂', 'PHP'][(i + seed) % 5], 0, 0)
    ctx.restore()
  }
  box(ctx, 0, 0, W, cap, 5, '#fff')
}

const PAINT: Record<PairKind, Painter> = { tube, pipe, server, code, drum }

/** @param top upper edge of the visible sky  @param away 0 in place, 1 pulled out of view (they slide in when a run starts) */
export function drawPair(ctx: Ctx, p: Pair, top: number, away: number, time: number) {
  const seed = (p.index * 7 + 3) % 60
  ctx.save()
  if (p.ghost) ctx.globalAlpha = 0.35
  ctx.translate(p.x, 0)
  const upper = openTop(p) - away * (openTop(p) - top + 20)
  const lower = openBottom(p) + away * (BOTTOM - openBottom(p) + 20)
  ctx.save()
  ctx.translate(0, upper)
  ctx.scale(1, -1)
  PAINT[p.kind](ctx, upper - top + 30, true, time, seed)
  ctx.restore()
  ctx.translate(0, lower)
  if (lower < BOTTOM) PAINT[p.kind](ctx, BOTTOM - lower, false, time, seed + 1)
  ctx.restore()
}
