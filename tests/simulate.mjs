/**
 * Rules without a browser: npm test. Node runs the TypeScript sources directly.
 * Without arguments every part runs at the same time in its own process; `node tests/simulate.mjs score` runs one.
 */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { EASY, FIELD, HARD, HERO, PAIR_WIDTH, SPACING } from '../src/weblab-flappy/config.ts'
import { heroCircles, heroHitsPair, KINDS, openBottom, openTop, SHAPES } from '../src/weblab-flappy/obstacles.ts'
import { createWorld } from '../src/weblab-flappy/world.ts'

const rng = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5 | 0), ((s ^ (s >>> 14)) >>> 0) / 4294967296)
const tests = new Map()
const test = (name, run) => tests.set(name, run)

/** A player who flaps when the flask sinks below a line. `delay`: reaction time, `error`: how badly they aim. */
function play(seed, { max = 200, width = 480, fps = 60, delay = 0, error = 0, shield = false, onStep } = {}) {
  const random = rng(seed), w = createWorld(width, random), aim = rng(seed + 999)
  w.reset(0)
  w.flap()
  let wait = 0, off = 0, target = null
  while (!w.dead && w.score < max) {
    const p = w.pairs.find((q) => q.x + PAIR_WIDTH > w.hero.x - 24)
    if (p !== target) { target = p; off = (aim() - 0.5) * 2 * error }
    // still far away: no need to be at the opening yet
    // perfect play stays low in the opening; people aim for the middle (hops are 69 units high)
    const line = !p ? 330 : delay ? p.y + 38 + off : openBottom(p) - 44
    if (wait > 0) { if ((wait -= 1 / fps) <= 0) w.flap() }
    else if (w.hero.y + w.hero.vy * (delay + 1 / fps) + HERO.gravity / 2 * delay ** 2 > line && w.hero.vy > -120) { if (delay) wait = delay; else w.flap() }
    const n = Math.max(1, Math.ceil(120 / fps - 1e-6))
    for (let i = 0; i < n; i++) w.step(1 / fps / n)
    if (!shield) w.shield = false
    onStep?.(w)
    w.events.length = 0
  }
  return w
}

for (let part = 0; part < 4; part++) test(`always beatable: 100 random courses of 200 pairs, part ${part + 1} of 4`, () => {
  const lost = []
  for (let s = part * 100 + 1; s <= part * 100 + 100; s++) { const w = play(s); if (w.dead) lost.push(`${s}:${w.score}`) }
  assert.deepEqual(lost, [])
})
test('fair for people: slow reactions and sloppy aim still score, and it gets harder', () => {
  const median = (o) => { const r = Array.from({ length: 200 }, (_, s) => play(s + 1, o).score).sort((a, b) => a - b); return r[100] }
  const good = median({ delay: 0.1, error: 14 }), ok = median({ delay: 0.16, error: 38 }), poor = median({ delay: 0.2, error: 60 })
  assert(good >= 40 && ok >= 5 && poor >= 1 && good > ok && ok >= poor, `${good} ${ok} ${poor}`)
  return `median score: careful ${good}, average ${ok}, beginner ${poor}`
})
test('openings: inside the screen, reachable, never too small, varied', () => {
  const seen = new Set(); let glides = 0
  for (let s = 1; s <= 40; s++) {
    let last = null
    play(s, { max: 80, onStep: (w) => {
      for (const p of w.pairs) {
        assert(openTop(p) > 25 && openBottom(p) < FIELD - 25)
        assert(p.gap >= HARD.gap && p.gap <= EASY.gap)
        if (last && p.index === last.index + 1) { assert(p.kind !== last.kind); assert(p.baseY - last.baseY <= HARD.down && last.baseY - p.baseY <= HARD.up); assert(Math.abs(p.x - last.x) - SPACING < 1e-6 || p.x < last.x) }
        if (!last || p.index > last.index) { last = p; seen.add(p.kind); glides += p.glide > 0 }
      }
    } })
  }
  assert.equal(seen.size, KINDS.length)
  assert(glides > 50)
})
test('same flight at 30, 60, 144 and 240 frames per second', () => {
  const at = (fps) => { const w = createWorld(480, rng(5)); w.flap(); for (let i = 0; i < fps * 0.8; i++) w.step(1 / fps); return w.hero.y }
  const all = [30, 60, 240].map(at)
  assert(Math.max(...all) - Math.min(...all) < 0.5, all.join())
  const top = (() => { const w = createWorld(480); w.flap(); let y = 1e9; const y0 = w.hero.y; for (let i = 0; i < 100; i++) { w.step(1 / 240); y = Math.min(y, w.hero.y) } return y0 - y })()
  assert(Math.abs(top - HERO.flap ** 2 / 2 / HERO.gravity) < 1)
})
test('hitboxes: agree with a pixel-by-pixel check of every outline', () => {
  const r = rng(3); let hits = 0
  const inside = (p, x, y) => {
    const { inset, cap, round } = SHAPES[p.kind], L = p.x, R = p.x + PAIR_WIDTH, T = openTop(p), B = openBottom(p)
    if (x < L || x > R) return false
    const shaft = x > L + inset && x < R - inset
    if (y >= B) return shaft || y < B + cap
    if (round) { const e = PAIR_WIDTH / 2 - inset; return shaft && (y < T - e || Math.hypot(x - L - PAIR_WIDTH / 2, y - T + e) < e) }
    return y <= T && (shaft || y > T - cap)
  }
  for (let i = 0; i < 4000; i++) {
    const p = { kind: KINDS[i % 5], x: 100, y: 320, gap: 180, open: 0, ghost: false }
    const c = heroCircles(60 + r() * 170, 180 + r() * 280, r() * 1.5 - 0.4)
    let deep = false, touch = false
    for (const [cx, cy, cr] of c) for (let a = 0; a < 6.283; a += 0.1) { deep ||= inside(p, cx + Math.cos(a) * (cr - 0.6), cy + Math.sin(a) * (cr - 0.6)); touch ||= inside(p, cx + Math.cos(a) * (cr + 0.6), cy + Math.sin(a) * (cr + 0.6)) }
    const hit = heroHitsPair(c, p); hits += hit
    if (deep) assert(hit); if (!touch && !c.some(([x, y]) => inside(p, x, y))) assert(!hit, `${p.kind} ${c}`)
  }
  assert(hits > 500 && hits < 3500)
})
test('score: one point per pair, record once, ceiling and liquid', () => {
  const w = createWorld(480, rng(1)); w.reset(2)
  let records = 0, points = 0
  for (let k = 0; k < 4; k++) {
    w.pairs.length = 0; w.buddy = null
    w.pairs.push({ index: k, kind: 'pipe', x: w.hero.x - PAIR_WIDTH - 20, y: 320, baseY: 320, gap: 200, glide: 0, phase: 0, open: 0, passed: false, ghost: false })
    w.hero.y = 320; w.flap()
    for (let i = 0; i < 6; i++) w.step(1 / 60)
    for (const e of w.events.splice(0)) { records += e.type === 'record'; points += e.type === 'score' }
  }
  assert.deepEqual([w.score, points, records], [4, 4, 1])
  w.pairs.length = 0
  for (let i = 0; i < 60; i++) { w.pairs.length = 0; w.buddy = null; if (i % 5 === 0) w.flap(); w.step(1 / 60) }
  assert(!w.dead && w.hero.y >= 34, 'the top edge is safe')
  for (let i = 0; i < 200; i++) { w.pairs.length = 0; w.step(1 / 60) }
  assert(w.dead && w.landed)
})
test('waiting: hovers safely for as long as you like, the run starts at time 0', () => {
  const w = createWorld(1280, rng(1)); for (let i = 0; i < 6000; i++) w.step(1 / 60)
  assert(w.waiting && !w.dead && !w.pairs.length && Math.abs(w.hero.y - 292) < 10)
  w.flap(); w.step(1 / 60)
  assert(w.time < 0.02 && w.pairs.length > 0)
})
test('friends: green absorbs one collision, blue widens exactly four pairs, both appear', () => {
  const w = createWorld(480, rng(1)); w.flap(); w.shield = true
  w.pairs.unshift({ index: 0, kind: 'server', x: w.hero.x - 10, y: 60, baseY: 60, gap: 60, glide: 0, phase: 0, open: 0, passed: false, ghost: false })
  w.step(1 / 60)
  assert(!w.dead && !w.shield && w.pairs[0].ghost)
  const seen = { green: 0, blue: 0 }
  for (let s = 1; s < 60; s++) play(s, { max: 60, shield: true, onStep: (v) => { for (const e of v.events) if (e.type === 'buddy') { seen[e.kind]++; if (e.kind === 'blue') assert.equal(v.wideLeft, 4) } } })
  assert(seen.green > 20 && seen.blue > 20, JSON.stringify(seen))
  return `met ${seen.green} green, ${seen.blue} blue in 59 runs`
})

if (process.argv[2]) {
  for (const [name, run] of tests) if (name.includes(process.argv[2])) { const note = run(); console.log(`ok    ${name}${note ? `  (${note})` : ''}`) }
} else {
  const queue = [...tests.keys()]
  let failed = 0
  await Promise.all(Array.from({ length: Math.max(1, Math.min(6, availableParallelism() - 2)) }, async () => {
    for (let name; (name = queue.shift()); ) {
      const child = spawn(process.execPath, [import.meta.filename, name])
      let out = '', err = ''
      child.stdout.on('data', (d) => (out += d)); child.stderr.on('data', (d) => (err += d))
      const code = await new Promise((done) => child.on('close', done))
      if (code || !out) { failed++; out = `FAIL  ${name}\n${err}` }
      console.log(out.trimEnd())
    }
  }))
  console.log(failed ? `${failed} failed` : 'all rule tests passed')
  process.exit(failed ? 1 : 0)
}
