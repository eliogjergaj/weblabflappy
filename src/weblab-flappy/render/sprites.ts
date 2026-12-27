import map from '../assets/mascots.json'
import sheetUrl from '../assets/mascots.webp?inline'

export type PartName = keyof typeof map
type Canvas = HTMLCanvasElement
/** Width of the white sticker rim, in pixels of the original artwork */
const RIM = 26

const canvas = (w: number, h: number): Canvas => Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) })

export interface Sprites {
  /** Draws a part at its place in the original picture (or at x, y). */
  part(ctx: CanvasRenderingContext2D, name: PartName, x?: number, y?: number, scale?: number): void
  /** The white rim behind a part. */
  rim(ctx: CanvasRenderingContext2D, name: PartName, x?: number, y?: number): void
  /** Tell how large the artwork is shown (device pixels per artwork pixel), to pick a sharp size. */
  setScale(s: number): void
}

const RIMMED: PartName[] = ['body', 'hand', 'footL', 'footR', 'green', 'blue']

export async function loadSprites(): Promise<Sprites> {
  const img = new Image()
  img.src = sheetUrl
  await img.decode()

  // Halved copies: shrinking step by step keeps the outlines smooth on small screens.
  const levels: { c: Canvas; k: number }[] = []
  let source: CanvasImageSource = img
  for (let k = 1; k >= 0.25; k /= 2) {
    const c = canvas(img.width * k, img.height * k)
    const g = c.getContext('2d')!
    g.imageSmoothingQuality = 'high'
    g.drawImage(source, 0, 0, c.width, c.height)
    levels.push({ c, k })
    source = c
  }

  const rims = new Map<PartName, Canvas>()
  const R = 0.5 // rims are plain white shapes, half size is plenty
  for (const name of RIMMED) {
    const p = map[name]
    const m = RIM + 2
    const c = canvas((p.w + m * 2) * R, (p.h + m * 2) * R)
    const g = c.getContext('2d')!
    g.scale(R, R)
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2
      g.drawImage(levels[1].c, p.x / 2, p.y / 2, p.w / 2, p.h / 2, m + Math.cos(a) * RIM, m + Math.sin(a) * RIM, p.w, p.h)
    }
    g.globalCompositeOperation = 'source-in'
    g.fillStyle = '#fff'
    g.fillRect(0, 0, c.width / R, c.height / R)
    rims.set(name, c)
  }

  let level = levels[0]
  return {
    setScale(s) {
      level = levels[s > 0.5 ? 0 : s > 0.25 ? 1 : 2]
    },
    part(ctx, name, x = map[name].ox, y = map[name].oy, scale = 1) {
      const p = map[name], k = level.k
      ctx.drawImage(level.c, p.x * k, p.y * k, p.w * k, p.h * k, x, y, p.w * scale, p.h * scale)
    },
    rim(ctx, name, x = map[name].ox, y = map[name].oy) {
      const p = map[name], m = RIM + 2
      ctx.drawImage(rims.get(name)!, x - m, y - m, p.w + m * 2, p.h + m * 2)
    },
  }
}
