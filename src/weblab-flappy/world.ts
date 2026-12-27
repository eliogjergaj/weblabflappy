/** The rules: physics, spawning, difficulty, collisions, score. No drawing, no DOM, so it can be simulated in tests. */
import { EASY, FIELD, HARD, HERO, MOVING_FROM, MOVING_RANGE, PAIR_WIDTH, RAMP, RUN_UP, SPACING, WIDE_PAIRS } from './config.ts'
import { heroCircles, heroHitsPair, KINDS, type Pair, type PairKind } from './obstacles.ts'

/** The square mascots. Green protects from one collision, blue opens the next pairs wider. */
export type Buddy = 'green' | 'blue'

export type WorldEvent =
  | { type: 'flap' }
  | { type: 'score'; score: number }
  | { type: 'record' }
  | { type: 'buddy'; kind: Buddy; x: number; y: number }
  | { type: 'wideEnd' }
  | { type: 'shieldUsed'; x: number; y: number }
  | { type: 'hit'; x: number; y: number }
  | { type: 'splash'; x: number }

const START_Y = 292
const FLOAT_Y = FIELD - 20 // floating in the liquid after a crash
const HERO_LEFT = 23 // a pair counts once the whole flask is through
const toward = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** 0 at the first pair, close to 1 later */
export const difficulty = (pairs: number) => 1 - Math.exp(-pairs / RAMP)

export function createWorld(width: number, random: () => number = Math.random) {
  let nextX = 0
  let nextIndex = 0
  let buddyAt = 0
  let lastKind: PairKind | null = null
  let wideUntil = 0
  let recordToBeat = 0

  const heroPlace = (w: number) => Math.max(98, Math.min(330, w * 0.29))

  const world = {
    width,
    /** Seconds since the first flap (while waiting: since the start) */
    time: 0,
    hero: { x: heroPlace(width), y: START_Y, vy: 0, angle: 0 },
    pairs: [] as Pair[],
    buddy: null as { kind: Buddy; x: number; y: number; phase: number } | null,
    speed: EASY.speed,
    score: 0,
    /** Hovering until the first flap */
    waiting: true,
    shield: false,
    dead: false,
    /** Fell into the liquid */
    landed: false,
    /** Seconds the world stands still after a collision, to make it felt */
    freeze: 0,
    /** What happened since the caller last emptied this list */
    events: [] as WorldEvent[],

    get wideLeft() {
      return Math.max(0, wideUntil - world.score)
    },

    reset(best: number) {
      Object.assign(world, { time: 0, speed: EASY.speed, score: 0, waiting: true, shield: false, dead: false, landed: false, freeze: 0, buddy: null })
      Object.assign(world.hero, { x: heroPlace(world.width), y: START_Y, vy: 0, angle: 0 })
      world.pairs.length = world.events.length = 0
      nextX = world.hero.x + RUN_UP
      nextIndex = wideUntil = 0
      lastKind = null
      buddyAt = 6 + Math.floor(random() * 4)
      recordToBeat = best
    },

    /** The visible width changed. Everything keeps its distance to the hero. */
    resize(w: number) {
      const shift = heroPlace(w) - world.hero.x
      world.width = w
      world.hero.x += shift
      nextX += shift
      for (const p of world.pairs) p.x += shift
      if (world.buddy) world.buddy.x += shift
    },

    /** Acts at once, not on the next frame. */
    flap() {
      if (world.dead) return
      if (world.waiting) world.time = 0 // the run begins now, however long the flask was hovering
      world.waiting = false
      world.hero.vy = -HERO.flap
      world.events.push({ type: 'flap' })
    },

    step(dt: number) {
      if (world.freeze > 0) {
        world.freeze -= dt
        return
      }
      world.time += dt
      const h = world.hero
      if (world.waiting) {
        h.y = START_Y + Math.sin(world.time * 3.4) * 9
        h.angle = Math.sin(world.time * 3.4 + 1) * 0.05
        return
      }
      fly(dt)
      if (world.dead) return
      const d = difficulty(world.score)
      world.speed = toward(world.speed, mix(EASY.speed, HARD.speed, d), 1.5, dt)
      const move = world.speed * dt
      for (const p of world.pairs) {
        p.x -= move
        if (p.glide) p.y = p.baseY + Math.sin(p.phase + world.time * 1.5) * p.glide
        p.open = toward(p.open, p.index < wideUntil ? 1 : 0, 6, dt)
        if (!p.passed && p.x + PAIR_WIDTH < h.x - HERO_LEFT) pass(p)
      }
      nextX -= move
      while (nextX < world.width + 60) spawn()
      if (world.pairs.length && world.pairs[0].x < -PAIR_WIDTH - 60) world.pairs.shift()
      meetBuddy(move, dt)
      collide()
    },
  }

  function fly(dt: number) {
    if (world.landed) return
    const h = world.hero
    // exact for constant gravity, so the flight is the same at 30, 60 or 144 frames per second
    const v = Math.min(HERO.maxFall, h.vy + HERO.gravity * dt)
    h.y += ((h.vy + v) / 2) * dt
    h.vy = v
    if (h.y < 34 && !world.dead) {
      h.y = 34
      h.vy = Math.max(0, h.vy)
    }
    if (world.dead) {
      h.x -= 34 * dt
      h.angle += 5.2 * dt
      if (h.y > FLOAT_Y) land()
      return
    }
    // up at once, then slowly nose over into the fall
    const target = h.vy < 60 ? -0.36 : Math.min(1.05, -0.36 + ((h.vy - 60) / 520) * 1.41)
    h.angle = toward(h.angle, target, h.vy < 60 ? 22 : 7, dt)
  }

  function land() {
    world.landed = true
    world.hero.y = FLOAT_Y
    world.hero.vy = 0
    world.events.push({ type: 'splash', x: world.hero.x })
  }

  function pass(p: Pair) {
    p.passed = true
    world.score++
    world.events.push({ type: 'score', score: world.score })
    if (wideUntil && world.score === wideUntil) world.events.push({ type: 'wideEnd' })
    if (recordToBeat > 0 && world.score === recordToBeat + 1) world.events.push({ type: 'record' })
  }

  function spawn() {
    const d = difficulty(nextIndex)
    const gap = mix(EASY.gap, HARD.gap, d)
    const glide = nextIndex >= MOVING_FROM && random() < 0.28 ? MOVING_RANGE : 0
    const margin = gap / 2 + 62 + glide
    const last = world.pairs.at(-1)
    const lastY = last?.baseY ?? START_Y
    // never further from the last opening than the flask can comfortably fly
    const sway = glide + (last?.glide ?? 0)
    const up = nextIndex === 0 ? 60 : mix(EASY.up, HARD.up, d) - sway
    const down = nextIndex === 0 ? 60 : mix(EASY.down, HARD.down, d) - sway
    const low = Math.max(margin, lastY - up), high = Math.max(low, Math.min(FIELD - margin, lastY + down))
    const baseY = low + random() * (high - low)
    const choice = KINDS.filter((k) => k !== lastKind)
    const kind = nextIndex === 0 ? 'tube' : choice[Math.floor(random() * choice.length)]
    lastKind = kind
    const pair: Pair = { index: nextIndex, kind, x: nextX, y: baseY, baseY, gap, glide, phase: random() * 6.28, open: nextIndex < wideUntil ? 1 : 0, passed: false, ghost: false }
    if (last && nextIndex >= buddyAt && !world.buddy) {
      // on the way from one opening to the next
      world.buddy = { kind: random() < 0.5 && !world.shield ? 'green' : 'blue', x: (last.x + PAIR_WIDTH + nextX) / 2, y: (last.baseY + baseY) / 2, phase: 0 }
      buddyAt = nextIndex + 9 + Math.floor(random() * 6)
    }
    world.pairs.push(pair)
    nextIndex++
    nextX += SPACING
  }

  function meetBuddy(move: number, dt: number) {
    const b = world.buddy
    if (!b) return
    b.x -= move
    b.phase += dt
    if (Math.hypot(b.x - world.hero.x, b.y - world.hero.y) < 58) {
      world.buddy = null
      if (b.kind === 'green') world.shield = true
      else wideUntil = world.score + WIDE_PAIRS
      world.events.push({ type: 'buddy', kind: b.kind, x: b.x, y: b.y })
    } else if (b.x < -60) world.buddy = null
  }

  function collide() {
    const h = world.hero
    const circles = heroCircles(h.x, h.y, h.angle)
    const inLiquid = circles.some(([, y, r]) => y + r > FIELD + 3)
    const pair = world.pairs.find((p) => heroHitsPair(circles, p))
    if (!inLiquid && !pair) return
    const x = pair ? Math.max(h.x, Math.min(h.x + 20, pair.x)) : h.x
    const y = h.y
    if (world.shield) {
      world.shield = false
      world.freeze = 0.07
      if (pair) pair.ghost = true
      if (inLiquid) h.vy = -HERO.flap * 1.35
      world.events.push({ type: 'shieldUsed', x, y })
      return
    }
    world.dead = true
    world.freeze = 0.09
    world.events.push({ type: 'hit', x, y })
    h.vy = -330
    if (inLiquid) h.vy = -260
  }

  world.reset(0)
  return world
}
export type World = ReturnType<typeof createWorld>
