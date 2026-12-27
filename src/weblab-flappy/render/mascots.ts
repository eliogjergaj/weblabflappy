/**
 * The animated mascots, assembled from the parts of the original pictures.
 * Everything here is in pixels of the original artwork; the caller scales it down.
 */
import type { Buddy } from '../world.ts'
import type { Sprites } from './sprites.ts'

export const INK = '#0b0c16'
export const LIQUID = '#1677f2'
/** Artwork pixel -> world unit: the flask is about 69 units tall */
export const HERO_SCALE = 0.1
export const BUDDY_SCALE = 0.17
/** The flask turns around this point of the picture. HERO_CIRCLES in config.ts are measured from here. */
const CENTRE = { x: 519, y: 530 }

export type Face = 'happy' | 'focused' | 'wow' | 'squeeze' | 'dizzy'
export interface HeroPose {
  /** Arms as wings: 1 raised, -1 pushed down */
  wing: number
  /** Vertical speed, 1 rising .. -1 falling */
  rise: number
  /** Stretch: >1 tall and thin, <1 flat and wide */
  stretch: number
  /** Liquid surface slope */
  slosh: number
  /** 0..1 greeting with the raised hand of the original picture */
  wave: number
  /** 0..1 floating dazed after a collision */
  dazed: number
  /** 0..1 flying (looks ahead), 0 on the start screen */
  fly: number
  face: Face
  time: number
}

type P = readonly [number, number]
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const mixP = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)]

function limb(ctx: CanvasRenderingContext2D, from: P, bend: P, to: P, width: number, color: string) {
  ctx.beginPath()
  ctx.moveTo(from[0], from[1])
  ctx.quadraticCurveTo(bend[0], bend[1], to[0], to[1])
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke()
}

/** Inner wall of the glass, bottom up on the left and down again on the right */
const GLASS: P[] = [[455, 440], [388, 470], [345, 548], [303, 622], [282, 684], [285, 712], [305, 735], [350, 752], [430, 758], [519, 760], [610, 758], [690, 751], [732, 734], [753, 708], [756, 682], [735, 617], [697, 540], [655, 470], [590, 440]]
const BUBBLES = [[353, 11, 0.21], [460, 11, 0.13], [648, 12, 0.17], [592, 13, 0.11], [690, 8, 0.24], [400, 7, 0.19]] as const

function liquid(ctx: CanvasRenderingContext2D, s: Sprites, p: HeroPose) {
  const surface = (x: number) => 628 + (x - 519) * p.slosh + Math.sin(x * 0.026 + p.time * 5) * 5 + Math.sin(x * 0.011 - p.time * 3) * 4
  ctx.save()
  ctx.beginPath()
  GLASS.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
  ctx.clip()
  ctx.beginPath()
  ctx.moveTo(260, 780)
  for (let x = 260; x <= 780; x += 26) ctx.lineTo(x, surface(x))
  ctx.lineTo(780, 780)
  ctx.fillStyle = LIQUID
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,.55)'
  for (const [x, r, speed] of BUBBLES) {
    const t = (p.time * speed + x * 0.013) % 1
    const bx = x + Math.sin(p.time * 2 + x) * 5
    ctx.beginPath()
    ctx.arc(bx, mix(752, surface(bx) + r, t), r * Math.min(1, t * 6, (1 - t) * 6), 0, 7)
    ctx.fill()
  }
  ctx.restore()
  // the </> floats a little with the liquid
  ctx.save()
  ctx.translate(517, 694)
  ctx.rotate(Math.max(-0.12, Math.min(0.12, p.slosh * 0.5)))
  s.part(ctx, 'code', -65, -38 + Math.sin(p.time * 3) * 2)
  ctx.restore()
}

function face(ctx: CanvasRenderingContext2D, s: Sprites, p: HeroPose) {
  ctx.save()
  ctx.translate(p.fly * 14, p.face === 'dizzy' ? 0 : -p.rise * 9)
  s.part(ctx, 'cheekL')
  s.part(ctx, 'cheekR')
  ctx.strokeStyle = ctx.fillStyle = INK
  ctx.lineWidth = 15
  const line = (...pts: P[]) => {
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.stroke()
  }
  const oval = (x: number, y: number, rx: number, ry: number) => {
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, 7)
    ctx.fill()
  }
  switch (p.face) {
    case 'happy':
      s.part(ctx, 'eyeL')
      s.part(ctx, 'eyeR')
      s.part(ctx, 'mouth')
      break
    case 'focused': // the determined look of the second picture
      s.part(ctx, 'angryL', 398, 460, 1.44)
      s.part(ctx, 'angryR', 545, 460, 1.44)
      s.part(ctx, 'flat', 486, 546, 1.44)
      break
    case 'wow':
      oval(446, 516, 16, 23)
      oval(594, 516, 16, 23)
      ctx.beginPath()
      ctx.ellipse(519, 570, 20, 24, 0, 0, 7)
      ctx.fillStyle = '#d93549'
      ctx.fill()
      ctx.stroke()
      break
    case 'squeeze':
      line([418, 500], [464, 520], [418, 540])
      line([622, 500], [576, 520], [622, 540])
      line([497, 570], [519, 562], [541, 570])
      break
    case 'dizzy':
      line([424, 496], [466, 538])
      line([466, 496], [424, 538])
      line([574, 496], [616, 538])
      line([616, 496], [574, 538])
      ctx.beginPath()
      ctx.moveTo(480, 578)
      ctx.quadraticCurveTo(500, 556, 519, 576)
      ctx.quadraticCurveTo(538, 596, 558, 572)
      ctx.stroke()
  }
  ctx.restore()
}

/** Draws the flying flask with its centre at the origin. */
export function drawHero(ctx: CanvasRenderingContext2D, s: Sprites, p: HeroPose) {
  ctx.save()
  ctx.scale(HERO_SCALE, HERO_SCALE)
  ctx.lineCap = ctx.lineJoin = 'round'
  const breathe = Math.sin(p.time * 2.6) * 0.012 * (1 - p.fly)
  ctx.scale(1 / Math.sqrt(p.stretch) - breathe, p.stretch + breathe)
  ctx.translate(-CENTRE.x, -CENTRE.y)

  // Legs dangle: tucked up on the way up, trailing on the way down
  const kick = Math.sin(p.time * 7) * 0.12
  const legs = (['footL', 'footR'] as const).map((name, i) => {
    const side = i ? 1 : -1
    return {
      name,
      hip: [i ? 588 : 452, 770] as P,
      x: (i ? 626 : 410) - p.fly * 20 - p.rise * 10 + side * p.dazed * 24,
      y: 822 - p.rise * 10 + side * kick * 40 * p.fly,
      r: p.fly * (0.2 + p.rise * 0.18) + side * kick + side * p.dazed * 0.3,
    }
  })

  // Hands. Flying: both arms are wings. Start screen: the pose and wave of the original picture.
  const up = (p.wing + 1) / 2
  const flutter = Math.sin(p.time * 24) * 16 * Math.max(0, -p.rise) * p.fly
  let left = mixP([176, 712], [150, 398], up)
  let right = mixP([870, 712], [892, 398], up)
  left = [left[0], left[1] + flutter]
  right = [right[0], right[1] - flutter]
  left = mixP(left, [237, 648], p.wave)
  right = mixP(right, [789 + Math.sin(p.time * 7) * 26, 284 + Math.abs(Math.sin(p.time * 7)) * 8], p.wave)
  left = mixP(left, [160, 560], p.dazed)
  right = mixP(right, [880, 560], p.dazed)
  const shoulderL: P = [mix(345, 312, p.wave), mix(545, 612, p.wave)], shoulderR: P = [mix(695, 700, p.wave), mix(545, 520, p.wave)]
  const bendL: P = [(left[0] + shoulderL[0]) / 2 - 14, (left[1] + shoulderL[1]) / 2 + 26]
  const bendR: P = mixP([(right[0] + shoulderR[0]) / 2 + 14, (right[1] + shoulderR[1]) / 2 + 26], [right[0], mix(shoulderR[1], right[1], 0.42) + 20], p.wave)

  // White sticker rim behind everything, then the character itself
  for (const rim of [true, false]) {
    for (const f of legs) {
      limb(ctx, f.hip, [(f.hip[0] + f.x) / 2, (f.hip[1] + f.y) / 2], [f.x - 4, f.y - 12], rim ? 78 : 30, rim ? '#fff' : INK)
      ctx.save()
      ctx.translate(f.x, f.y)
      ctx.rotate(f.r)
      if (rim) s.rim(ctx, f.name, -72, -42)
      else s.part(ctx, f.name, -72, -42)
      ctx.restore()
    }
    for (const [a, b, c] of [[shoulderL, bendL, left], [shoulderR, bendR, right]] as const) {
      if (rim) {
        limb(ctx, a, b, c, 116, '#fff')
        s.rim(ctx, 'hand', c[0] - 54, c[1] - 54)
      } else {
        limb(ctx, a, b, c, 68, INK)
        limb(ctx, a, b, c, 38, '#fdfefe')
        s.part(ctx, 'hand', c[0] - 54, c[1] - 54)
      }
    }
    if (rim) s.rim(ctx, 'body')
  }
  s.part(ctx, 'body')
  liquid(ctx, s, p)
  face(ctx, s, p)
  ctx.restore()
}

/** Stars circling above the dazed flask */
export function drawStars(ctx: CanvasRenderingContext2D, time: number, amount: number, y: number) {
  if (amount <= 0) return
  for (let i = 0; i < 3; i++) {
    const a = time * 4 + (i * Math.PI * 2) / 3
    star(ctx, Math.cos(a) * 26, y + Math.sin(a) * 7, (5 + Math.sin(a) * 1.2) * amount, i === 1 ? '#6dc4fc' : '#fff', 2)
  }
}

export function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, line = 0) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const q = i % 2 ? r * 0.48 : r
    ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q)
  }
  ctx.closePath()
  if (line) {
    ctx.lineJoin = 'round'
    ctx.lineWidth = line * 2
    ctx.strokeStyle = INK
    ctx.stroke()
  }
  ctx.fillStyle = fill
  ctx.fill()
}

/** One of the square mascots with its centre at the origin; its short legs paddle. */
export function drawBuddy(ctx: CanvasRenderingContext2D, s: Sprites, kind: Buddy, time: number, paddle = 1, stretch = 1, tilt = 0) {
  const w = kind === 'green' ? 190 : 192
  const hips = kind === 'green' ? [47, 125] : [54, 132]
  ctx.save()
  ctx.scale(BUDDY_SCALE / Math.sqrt(stretch), BUDDY_SCALE * stretch)
  ctx.rotate(tilt + Math.sin(time * 5) * 0.05)
  ctx.lineCap = 'round'
  for (const rim of [true, false]) {
    for (let i = 0; i < 2; i++) {
      const x = hips[i] - w / 2 + 3
      const swing = Math.sin(time * 11 + i * Math.PI) * 15 * paddle
      limb(ctx, [x, 84], [x, 104], [x + swing, 124], rim ? 54 : 15, rim ? '#fff' : INK)
    }
    if (rim) s.rim(ctx, kind, -w / 2, -112)
    else s.part(ctx, kind, -w / 2, -112)
  }
  ctx.restore()
}

/** The soap bubble that carries a friend, or protects the flask. */
export function drawBubble(ctx: CanvasRenderingContext2D, r: number, time: number, tint: string, fill = 0.2) {
  const wobble = Math.sin(time * 4) * 0.025
  ctx.save()
  ctx.scale(1 + wobble, 1 - wobble)
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, 7)
  const alpha = ctx.globalAlpha
  ctx.globalAlpha = alpha * fill
  ctx.fillStyle = tint
  ctx.fill()
  ctx.globalAlpha = alpha
  ctx.lineCap = 'round'
  ctx.lineWidth = 3
  ctx.strokeStyle = '#fff'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 0, r - 8, Math.PI * 1.08, Math.PI * 1.4)
  ctx.lineWidth = 4
  ctx.stroke()
  ctx.restore()
}
