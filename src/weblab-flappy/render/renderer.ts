/** Draws one frame of the world. Reads the world, never changes it. */
import { FIELD } from '../config.ts'
import type { Buddy, World, WorldEvent } from '../world.ts'
import { createBackground } from './background.ts'
import { createHeroAnimator } from './heroAnimator.ts'
import { BUDDY_SCALE, HERO_SCALE, drawBubble, drawBuddy, drawHero, drawStars } from './mascots.ts'
import { drawPair } from './obstacleArt.ts'
import { createParticles } from './particles.ts'
import type { Sprites } from './sprites.ts'

const TRAIL = 64 // remembered hero heights, so the friends follow a moment later
const CONFETTI = ['#1677f2', '#6dc4fc', '#ffffff', '#7ad489', '#ff9eb0', '#ffd34d']
const TINT: Record<Buddy, string> = { green: '#7ad489', blue: '#6dc4fc' }
/** The scenery changes every this many points */
const STAGE = 15
const ease = (k: number) => k * k * (3 - 2 * k)

export interface Labels { shield: string; wide: string }

export function createRenderer(canvas: HTMLCanvasElement, sprites: Sprites, world: World, reducedMotion: boolean) {
  const ctx = canvas.getContext('2d', { alpha: false })!
  const back = createBackground(reducedMotion)
  const hero = createHeroAnimator()
  const particles = createParticles()
  const trail = { y: new Float32Array(TRAIL).fill(world.hero.y), t: 0, i: 0 }
  const friends: Record<Buddy, number> = { green: 0, blue: 0 }
  /** World units; `top` is the upper edge of the view (0 or negative), `bottom` its lower edge */
  const view = { w: 480, top: 0, bottom: 720, scale: 1, dpr: 1, portrait: true }
  let intro = 0 // 0 start screen, 1 playing
  let shake = 0
  let fade = 0
  let flash = 0
  let labels: Labels = { shield: '', wide: '' }

  function resize(cssW: number, cssH: number) {
    view.dpr = Math.min(2, window.devicePixelRatio || 1)
    // The air is always 640 units high. At least 360 units of width, and 48 of liquid.
    const scale = Math.min(cssH / (FIELD + 48), cssW / 360)
    const h = cssH / scale
    view.portrait = cssW < cssH * 1.05
    const pool = Math.min(h - FIELD, Math.max(48, h * 0.17))
    view.scale = scale
    view.w = cssW / scale
    view.bottom = FIELD + pool
    view.top = view.bottom - h
    canvas.width = Math.round(cssW * view.dpr)
    canvas.height = Math.round(cssH * view.dpr)
    world.resize(view.w)
  }

  /** Where the flask is; glides from the start screen to its place in the game. */
  function stage() {
    const k = ease(intro)
    const height = FIELD - view.top
    const big = view.portrait ? Math.min(4, height / 235, view.w / 116) : Math.min(5, height / 160, view.w / 210)
    const x = view.w * (view.portrait ? 0.5 : 0.74), y = view.top + height * (view.portrait ? 0.53 : 0.55)
    // start screen: large, slow floating
    const float = Math.sin(hero.pose.time * 2) * 3 * big
    return { x: x + (world.hero.x - x) * k, y: y + float + (world.hero.y - y - float) * k, zoom: big + (1 - big) * k, k }
  }

  function onEvent(e: WorldEvent) {
    const { x, y } = world.hero
    switch (e.type) {
      case 'flap':
        hero.flap()
        particles.flap(x - 4, y + 30)
        break
      case 'score':
        particles.ring(x, y, 52)
        particles.sparkle(x, y, 8, ['#fff', '#6dc4fc', '#ffd34d'])
        particles.text(x + 40, y - 34, '+1', '#fff', 26)
        if (e.score % STAGE === 0) {
          back.setStage(e.score / STAGE)
          particles.rain(view.w, view.top, 40, CONFETTI)
        }
        break
      case 'record':
        hero.show('happy', 2)
        particles.rain(view.w, view.top, 50, CONFETTI)
        particles.burst('star', x, y - 30, 14, ['#ffd34d', '#fff'])
        break
      case 'buddy':
        hero.show('happy', 1.2)
        particles.ring(e.x, e.y, 60, TINT[e.kind])
        particles.burst('star', e.x, e.y, 9, [TINT[e.kind], '#fff'], 0.8)
        particles.text(Math.max(x + 20, 100), y - 58, e.kind === 'green' ? labels.shield : labels.wide, '#fff', 21)
        break
      case 'shieldUsed':
        hero.show('wow', 0.8)
        shake = 0.5
        flash = 0.35
        particles.ring(x, y, 90, TINT.green)
        particles.burst('star', e.x, e.y, 14, [TINT.green, '#fff', '#ffd34d'])
        break
      case 'hit':
        hero.hit()
        shake = 1
        flash = 0.75
        particles.ring(e.x, e.y, 80)
        particles.burst('star', e.x, e.y, 10, ['#ffd34d', '#fff'])
        particles.burst('splash', x, y - 30, 14, ['#1677f2', '#6dc4fc'], 0.8)
        break
      case 'splash':
        hero.splash()
        shake = Math.max(shake, 0.4)
        particles.ring(e.x, FIELD, 70)
        particles.burst('splash', e.x, FIELD, 26, ['#1677f2', '#6dc4fc', '#fff'], 1.15)
    }
  }

  function step(dt: number, playing: boolean) {
    const moving = playing && !world.dead
    intro = playing ? Math.min(1, intro + dt / 0.6) : 0
    shake = Math.max(0, shake - dt * 2.6)
    fade = Math.max(0, fade - dt * 3.2)
    flash = Math.max(0, flash - dt * 2.4)
    const speed = moving ? world.speed : playing ? 0 : 40
    if (world.freeze <= 0) {
      back.step(dt, speed)
      hero.step(dt, world, playing)
    }
    particles.step(dt, speed)
    if (world.landed && Math.random() < dt * 5) particles.bubble(world.hero.x + Math.random() * 40 - 20, FIELD - 4, 2 + Math.random() * 3)

    trail.t += dt
    while (trail.t > 1 / 120) {
      trail.t -= 1 / 120
      trail.i = (trail.i + 1) % TRAIL
      trail.y[trail.i] = world.hero.y
    }
    for (const kind of ['green', 'blue'] as const) {
      const here = moving && (kind === 'green' ? world.shield : world.wideLeft > 0)
      friends[kind] += ((here ? 1 : 0) - friends[kind]) * (1 - Math.exp(-7 * dt))
    }
  }

  /** The friends fly along behind the flask while their help lasts. */
  function drawFriends(time: number) {
    let slot = 0
    for (const kind of ['green', 'blue'] as const) {
      const on = friends[kind]
      if (on < 0.02) continue
      slot++
      const y = trail.y[(trail.i - slot * 14 + TRAIL) % TRAIL]
      ctx.save()
      ctx.translate(world.hero.x - 18 - slot * 38 - (1 - on) * 200, y + 8)
      drawBuddy(ctx, sprites, kind, time + slot, 1, 1, 0.1)
      ctx.restore()
    }
  }

  function draw() {
    const { w, top, bottom, scale, dpr } = view
    const time = hero.pose.time
    const s = stage()
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, -top * scale * dpr)
    if (shake > 0 && !reducedMotion) {
      // a little enlarged, so the edges never show
      const a = shake * shake * 7, z = 1 + (2 * a) / Math.min(w, bottom - top)
      ctx.translate(w / 2 + Math.sin(time * 71) * a * 0.9, FIELD / 2 + Math.cos(time * 83) * a * 0.9)
      ctx.scale(z, z)
      ctx.translate(-w / 2, -FIELD / 2)
    }
    ctx.imageSmoothingQuality = 'high'
    back.drawSky(ctx, w, top - 10)

    // pairs that are already in view slide in when the run begins
    const away = 1 - ease(Math.min(1, world.time / 0.55))
    if (!world.waiting) for (const p of world.pairs) if (p.x < w && p.x > -100) drawPair(ctx, p, top - 10, world.score || world.dead ? 0 : away, time)
    back.drawPool(ctx, w, bottom + 10)

    const b = world.buddy
    sprites.setScale(BUDDY_SCALE * scale * dpr)
    if (b) {
      ctx.save()
      ctx.translate(b.x, b.y + Math.sin(b.phase * 3) * 5)
      drawBuddy(ctx, sprites, b.kind, b.phase, 0.6)
      drawBubble(ctx, 33, b.phase, TINT[b.kind])
      ctx.restore()
    }
    drawFriends(time)

    // The start screen shows the whole team
    if (s.k < 0.7) {
      const out = s.k * 420
      sprites.setScale(BUDDY_SCALE * s.zoom * scale * dpr)
      for (const [kind, side] of [['green', -1], ['blue', 1]] as const) {
        ctx.save()
        ctx.translate(s.x + side * ((view.portrait ? 40 : 52) * s.zoom + out), s.y + (17 + Math.sin(time * 2.3 + side * 1.3) * 4) * s.zoom)
        ctx.scale(s.zoom * 0.72, s.zoom * 0.72)
        drawBuddy(ctx, sprites, kind, time * 0.7 + side, 0.6, 1, side * 0.07)
        ctx.restore()
      }
    }

    // Flask
    sprites.setScale(HERO_SCALE * s.zoom * scale * dpr)
    const rest = hero.pose.dazed
    const drawFlask = () => {
      ctx.save()
      ctx.translate(s.x, s.y + (world.landed ? back.wave(s.x) - FIELD + Math.sin(time * 2.2) * 2 : 0))
      ctx.scale(s.zoom, s.zoom)
      ctx.save()
      // floating upright again after the tumble
      const turn = world.hero.angle
      ctx.rotate(world.landed ? (turn - Math.round(turn / 6.2832) * 6.2832) * (1 - rest) + Math.sin(time * 2.2) * 0.1 * rest : turn * s.k)
      drawHero(ctx, sprites, hero.pose)
      ctx.restore()
      if (world.shield && !world.dead) drawBubble(ctx, 48, time, TINT.green, 0.05)
      drawStars(ctx, time, rest, -50)
      ctx.restore()
    }
    if (world.landed) {
      // half under the surface, seen through the liquid
      for (const above of [false, true]) {
        ctx.save()
        back.clipAtSurface(ctx, s.x, above)
        if (!above) ctx.globalAlpha = 0.3
        drawFlask()
        ctx.restore()
      }
    } else drawFlask()

    particles.draw(ctx)
    if ((flash > 0 && !reducedMotion) || fade > 0) {
      ctx.fillStyle = `rgba(255,255,255,${Math.max(reducedMotion ? 0 : flash * flash, fade)})`
      ctx.fillRect(-20, top - 20, w + 40, bottom - top + 40)
    }
  }

  return {
    view,
    resize,
    step,
    draw,
    onEvent,
    setLabels: (l: Labels) => { labels = l },
    /** A fresh run. `soft` covers the jump from the last run with a short white fade. */
    reset(soft: boolean) {
      hero.reset()
      particles.clear()
      trail.y.fill(world.hero.y)
      friends.green = friends.blue = shake = flash = 0
      back.setStage(0, true)
      if (soft) fade = intro = 1
    },
    celebrate: () => particles.rain(view.w, view.top, 80, CONFETTI),
    destroy() {
      canvas.width = canvas.height = 0 // frees the bitmap immediately
    },
  }
}
export type Renderer = ReturnType<typeof createRenderer>
