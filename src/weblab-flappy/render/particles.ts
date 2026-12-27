import { star } from './mascots.ts'

type Kind = 'puff' | 'bubble' | 'splash' | 'star' | 'confetti' | 'ring' | 'text'
interface Particle { kind: Kind; x: number; y: number; vx: number; vy: number; g: number; life: number; age: number; size: number; color: string; spin: number; text: string }

const LIMIT = 130

/** Fixed-size pool: no garbage while playing. */
export function createParticles() {
  const pool: Particle[] = Array.from({ length: LIMIT }, () => ({ kind: 'puff', x: 0, y: 0, vx: 0, vy: 0, g: 0, life: 0, age: 1, size: 0, color: '', spin: 0, text: '' }))
  let next = 0
  const add = (p: Partial<Particle> & Pick<Particle, 'kind' | 'x' | 'y' | 'life' | 'size'>) => {
    Object.assign(pool[next], { vx: 0, vy: 0, g: 0, color: '#fff', spin: 0, text: '', age: 0 }, p)
    next = (next + 1) % LIMIT
  }
  const r = (a: number, b: number) => a + Math.random() * (b - a)

  return {
    clear: () => pool.forEach((p) => (p.age = p.life = 0)),
    /** The push of a flap: little bubbles shot downwards */
    flap(x: number, y: number) {
      for (let i = 0; i < 6; i++) add({ kind: i % 2 ? 'bubble' : 'puff', x: x + r(-16, 12), y: y + r(-4, 6), vx: r(-90, -10), vy: r(70, 190), g: -160, life: r(0.35, 0.65), size: r(2.5, 6) })
    },
    bubble: (x: number, y: number, size: number) => add({ kind: 'bubble', x, y, vx: r(-14, 14), vy: r(-60, -30), life: r(0.6, 1.1), size }),
    burst(kind: 'splash' | 'star' | 'confetti', x: number, y: number, count: number, colors: string[], power = 1) {
      for (let i = 0; i < count; i++) {
        const a = r(-Math.PI, 0), v = r(120, 380) * power
        add({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: kind === 'confetti' ? 420 : 900, life: r(0.5, 1.1) * (kind === 'confetti' ? 1.6 : 1), size: r(3, 7), color: colors[i % colors.length], spin: r(-9, 9) })
      }
    },
    /** Sparks flying to all sides, for a point */
    sparkle(x: number, y: number, count: number, colors: string[]) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * 6.283 + r(-0.3, 0.3), v = r(90, 190)
        add({ kind: 'star', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 120, life: r(0.35, 0.6), size: r(2.5, 4.5), color: colors[i % colors.length] })
      }
    },
    rain(width: number, y: number, count: number, colors: string[]) {
      for (let i = 0; i < count; i++) add({ kind: 'confetti', x: r(0, width), y: y - r(0, 160), vx: r(-40, 40), vy: r(60, 150), g: 60, life: r(1.8, 2.8), size: r(4, 7), color: colors[i % colors.length], spin: r(-8, 8) })
    },
    ring: (x: number, y: number, size: number, color = '#fff') => add({ kind: 'ring', x, y, size, color, life: 0.45 }),
    text: (x: number, y: number, text: string, color = '#fff', size = 20) => add({ kind: 'text', x, y, text, color, size, vy: -62, life: 0.95 }),
    step(dt: number, scroll: number) {
      for (const p of pool) {
        if (p.age >= p.life) continue
        p.age += dt
        p.vy += p.g * dt
        p.x += p.vx * dt - (p.kind === 'text' || p.kind === 'ring' ? 0 : scroll * 0.35 * dt)
        p.y += p.vy * dt
      }
    },
    draw(ctx: CanvasRenderingContext2D) {
      for (const p of pool) {
        if (p.age >= p.life) continue
        const k = p.age / p.life
        ctx.globalAlpha = Math.min(1, (1 - k) * 2.2)
        ctx.fillStyle = ctx.strokeStyle = p.color
        if (p.kind === 'star') star(ctx, p.x, p.y, p.size * 1.4, p.color, 1.6)
        else if (p.kind === 'text') {
          ctx.font = `800 ${p.size}px "Inter Tight Variable","Inter Tight",system-ui,sans-serif`
          ctx.textAlign = 'center'
          ctx.lineJoin = 'round'
          ctx.lineWidth = p.size * 0.28
          ctx.strokeStyle = '#0b0c16'
          ctx.strokeText(p.text, p.x, p.y)
          ctx.fillText(p.text, p.x, p.y)
        } else if (p.kind === 'confetti') {
          ctx.save()
          ctx.translate(p.x, p.y)
          ctx.rotate(p.spin * p.age)
          ctx.scale(1, Math.cos(p.spin * p.age * 1.3))
          ctx.fillRect(-p.size, -p.size / 2, p.size * 2, p.size)
          ctx.restore()
        } else {
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.size * (p.kind === 'ring' ? 0.3 + 0.7 * Math.sqrt(k) : p.kind === 'splash' ? 1 - k * 0.5 : 1 + k * 0.6), 0, 7)
          if (p.kind === 'ring' || p.kind === 'bubble') {
            ctx.lineWidth = p.kind === 'ring' ? 7 * (1 - k) : 1.8
            ctx.stroke()
          } else ctx.fill()
        }
      }
      ctx.globalAlpha = 1
    },
  }
}
