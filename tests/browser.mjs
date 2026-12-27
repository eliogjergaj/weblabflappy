/**
 * Browser tests, run in the installed Edge or Chrome: npm run test:browser
 * Starts its own dev server. All tests are independent and run side by side in separate contexts.
 * One test: node tests/browser.mjs pause
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, firefox, webkit } from 'playwright-core'
import { createServer } from 'vite'

const root = resolve(import.meta.dirname, '..')
const server = await createServer({ root, logLevel: 'error', cacheDir: resolve(tmpdir(), `weblab-flappy-test-${process.pid}`), optimizeDeps: { noDiscovery: true }, server: { host: '127.0.0.1', port: 5320 + (process.pid % 5000) } })
await server.listen()
const URL_ = server.resolvedUrls.local[0]
// BROWSER=msedge | chrome | firefox | webkit (the last two need: npx playwright-core install firefox webkit)
const engine = process.env.BROWSER ?? 'msedge'
const isChromium = !['firefox', 'webkit'].includes(engine)
const browser = await (isChromium ? chromium.launch({ channel: engine, args: ['--autoplay-policy=user-gesture-required'] }) : { firefox, webkit }[engine].launch())

async function open({ w = 1280, h = 720, touch = false, path = '?lang=en', url, context } = {}) {
  context ??= await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, ...(engine !== 'firefox' && { isMobile: touch }), deviceScaleFactor: touch ? 2 : 1 })
  const page = await context.newPage()
  page.setDefaultTimeout(9000)
  const problems = []
  // the dev server's own reload connection is not part of the game
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/@vite\/client|\[vite\]|to Vite server/.test(m.text()) && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(e.message))
  await page.addInitScript(() => {
    window.frames_ = 0
    const raf = window.requestAnimationFrame
    window.requestAnimationFrame = (f) => raf((t) => { window.frames_++; f(t) })
    window.audio_ = []
    const Real = window.AudioContext
    if (Real) window.AudioContext = class extends Real { constructor() { super(); audio_.push(this); this.notes = 0 } createOscillator() { this.notes++; return super.createOscillator() } }
    window.G = () => document.querySelector('#weblab-flappy > div')
    window.at = (id) => G().shadowRoot.querySelector(`[data-id="${id}"]`)
    window.shown = () => ['start', 'paused', 'over'].filter((id) => at(id).classList.contains('on')).join() || 'playing'
  })
  await page.goto(url ?? URL_ + path)
  await page.waitForFunction(() => G()?.shadowRoot.querySelector('.loaded'))
  const world = (body, arg) => page.evaluate(([b, a]) => new Function('w', 'a', b)(G().debug.world, a), [body, arg])
  return { page, context, problems, world, shown: () => page.evaluate(() => shown()), click: (id) => page.locator(`[data-id="${id}"]`).first().click(), wait: (ms) => page.waitForTimeout(ms), until: (f, arg) => page.waitForFunction(f, arg) }
}
/** A pair standing just behind (score) or right on (crash) the flask */
const PAIR = 'const pair = (x, y) => { w.waiting = false; w.buddy = null; w.shield = false; w.pairs.length = 0; w.pairs.push({ index: w.score, kind: "server", x, y, baseY: y, gap: 200, glide: 0, phase: 0, open: 0, passed: false, ghost: false }) };'
const PASS = PAIR + 'pair(w.hero.x - 92 - 22, w.hero.y)'
const CRASH = PAIR + 'pair(w.hero.x - 10, w.hero.y < 320 ? 520 : 120)'

const tests = {
  async 'keyboard: start, SPACE and UP flap, held key flaps once, no page scroll'() {
    const t = await open()
    assert.equal(await t.shown(), 'start')
    await t.page.keyboard.press('Space')
    assert.equal(await t.shown(), 'playing')
    assert.equal(await t.world('return w.waiting'), true, 'hovers until the first flap')
    for (const key of ['Space', 'ArrowUp']) {
      await t.world('w.reset(0); w.events.length = 0')
      const r = await t.page.evaluate((code) => {
        const send = (repeat) => { const e = new KeyboardEvent('keydown', { code, repeat, bubbles: true, cancelable: true, composed: true }); document.body.dispatchEvent(e); return e.defaultPrevented }
        const w = G().debug.world, prevented = send(false), vy = w.hero.vy
        w.hero.vy = 77
        const heldPrevented = send(true)
        return { prevented, vy, heldPrevented, after: w.hero.vy }
      }, key)
      assert.deepEqual(r, { prevented: true, vy: -455, heldPrevented: true, after: 77 }, key)
    }
    await t.world('w.reset(0)')
    await t.page.keyboard.press('Space')
    await t.until(() => G().debug.world.hero.y < 285)
    return t
  },
  async 'mouse: click flaps at once, right click does not'() {
    const t = await open()
    await t.click('play')
    await t.page.mouse.move(700, 300)
    await t.page.mouse.down({ button: 'right' })
    await t.page.mouse.up({ button: 'right' })
    assert.equal(await t.world('return w.waiting'), true)
    await t.page.mouse.down()
    assert.equal(await t.world('return w.waiting'), false, 'on press, before release')
    await t.page.mouse.up()
    return t
  },
  async 'touch: tap flaps, every finger counts, gestures do not scroll'() {
    const t = await open({ w: 390, h: 844, touch: true })
    await t.page.locator('[data-id=play]').tap()
    assert.equal(await t.page.evaluate(() => getComputedStyle(G().shadowRoot.querySelector('.ready .forTouch')).display !== 'none'), true, 'touch help')
    assert.equal(await t.page.evaluate(() => getComputedStyle(G().shadowRoot.querySelector('canvas')).touchAction), 'none')
    await t.page.touchscreen.tap(200, 500)
    assert.equal(await t.world('return w.waiting'), false)
    const n = await t.page.evaluate(() => {
      const c = G().shadowRoot.querySelector('canvas'), w = G().debug.world
      let n = 0
      for (const id of [11, 12]) { w.hero.vy = 0; c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: id, pointerType: 'touch', button: 0, isPrimary: id === 11, bubbles: true })); n += w.hero.vy < 0 }
      const move = new Event('touchmove', { cancelable: true, bubbles: true }); c.dispatchEvent(move)
      return [n, move.defaultPrevented]
    })
    assert.deepEqual(n, [2, true])
    return t
  },
  async 'score, record and personal best survive a reload'() {
    const t = await open()
    await t.page.evaluate(() => localStorage.setItem('weblab-arcade:weblab-flappy:best', '1'))
    await t.page.reload()
    await t.until(() => G()?.shadowRoot.querySelector('.loaded'))
    assert.equal(await t.page.evaluate(() => at('startBestValue').textContent), '1')
    await t.click('play')
    for (const n of [1, 2]) {
      await t.world('w.hero.y = 320; w.hero.vy = -200;' + PASS)
      await t.until((n) => at('points').textContent === String(n), n)
    }
    assert.equal(await t.page.evaluate(() => at('points').classList.contains('gold') && at('toast').classList.contains('show')), true, 'record is celebrated live')
    await t.world(CRASH)
    await t.until(() => shown() === 'over')
    await t.until(() => at('final').textContent === '2')
    assert.deepEqual(await t.page.evaluate(() => [at('finalBest').textContent, at('badge').hidden]), ['2', false])
    await t.page.reload()
    await t.until(() => G()?.shadowRoot.querySelector('.loaded'))
    assert.equal(await t.page.evaluate(() => at('startBestValue').textContent), '2')
    // a new tab of the same browser
    const u = await open({ context: t.context })
    assert.equal(await u.page.evaluate(() => at('startBestValue').textContent), '2')
    // a run without a record says so
    await u.click('play')
    await u.world(CRASH)
    await u.until(() => shown() === 'over')
    assert.equal(await u.page.evaluate(() => at('badge').hidden), true)
    t.problems.push(...u.problems)
    return t
  },
  async 'game over: flask floats, hectic keys do not restart, PLAY AGAIN does'() {
    const t = await open()
    await t.click('play')
    await t.world(CRASH)
    await t.until(() => G().debug.world.landed)
    assert.equal(await t.shown(), 'playing', 'first the fall, then the result')
    // pressed in the very moment the result appears
    await t.until(() => shown() === 'over' && (at('again').click(), true))
    assert.equal(await t.shown(), 'over')
    assert.equal(await t.world('return Math.round(w.hero.y)'), 620)
    await t.wait(600)
    await t.page.keyboard.press('Space')
    assert.equal(await t.shown(), 'playing')
    assert.deepEqual(await t.world('return [w.score, w.dead, w.waiting]'), [0, false, true])
    return t
  },
  async 'pause: freezes world and loop; countdown or a tap resumes; restart'() {
    const t = await open()
    await t.click('play')
    await t.page.keyboard.press('Space')
    await t.click('pause')
    assert.equal(await t.shown(), 'paused')
    await t.wait(100)
    const look = () => t.page.evaluate(() => [G().debug.world.hero.y, frames_])
    const before = await look()
    await t.wait(400)
    const after = await look()
    assert.equal(after[0], before[0])
    assert(after[1] - before[1] <= 1, 'no animation frames while paused')
    await t.page.keyboard.press('Escape')
    assert.equal(await t.page.evaluate(() => at('count').hidden), false)
    assert.equal((await look())[0], before[0], 'countdown first')
    await t.until((y) => G().debug.world.hero.y !== y, before[0])
    await t.page.evaluate(() => { const w = G().debug.world; w.reset(0); w.flap(); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP' })) })
    assert.equal(await t.shown(), 'paused')
    await t.click('resume')
    await t.page.keyboard.press('Space')
    assert.equal(await t.page.evaluate(() => at('count').hidden), true, 'a flap ends the countdown')
    // at once: on a busy computer the flask could fall into the liquid first
    await t.world('w.reset(0); w.flap(); w.hero.y = 100')
    await t.page.evaluate(() => at('pause').click())
    await t.click('restart')
    assert.deepEqual(await t.world('return [w.score, w.waiting]'), [0, true])
    return t
  },
  async 'hidden tab, lost focus and rotation pause the run'() {
    const t = await open({ w: 390, h: 844, touch: true })
    const run = async () => { if (await t.shown() === 'paused') await t.click('restart'); else await t.click('play'); await t.page.touchscreen.tap(200, 500) }
    await run()
    await t.page.evaluate(() => window.dispatchEvent(new Event('blur')))
    assert.equal(await t.shown(), 'paused')
    await run()
    await t.page.setViewportSize({ width: 844, height: 390 })
    await t.until(() => shown() === 'paused')
    await run()
    const frames = await t.page.evaluate(async () => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true })
      document.dispatchEvent(new Event('visibilitychange'))
      const f = frames_
      await new Promise((r) => setTimeout(r, 300))
      return frames_ - f
    })
    assert.equal(await t.shown(), 'paused')
    assert(frames <= 1)
    return t
  },
  async 'sound: silent until the first press, switch works and is remembered'() {
    const t = await open()
    assert.deepEqual(await t.page.evaluate(() => [audio_.length, at('sound').ariaLabel]), [0, 'Turn sound on'])
    await t.click('play')
    assert.equal(await t.page.evaluate(() => at('sound').ariaLabel), 'Turn sound off')
    if (await t.page.evaluate(() => typeof AudioContext === 'undefined')) return t // WebKit for Windows has no sound; the game must simply go on
    await t.until(() => audio_[0]?.state === 'running')
    await t.page.keyboard.press('Space')
    await t.until(() => audio_[0].notes > 0)
    await t.click('sound')
    const n = await t.page.evaluate(() => audio_[0].notes)
    await t.page.keyboard.press('Space')
    await t.wait(150)
    assert.equal(await t.page.evaluate(() => audio_[0].notes), n, 'muted')
    await t.page.reload()
    await t.until(() => G()?.shadowRoot.querySelector('.loaded'))
    await t.click('play')
    assert.equal(await t.page.evaluate(() => at('sound').ariaLabel), 'Turn sound on', 'stays off after a reload')
    return t
  },
  async 'languages and leaving'() {
    const t = await open({ path: '' })
    assert.equal(await t.page.evaluate(() => at('play').textContent.trim()), 'Luaj')
    await t.page.locator('[data-lang=en]').click()
    assert.equal(await t.page.evaluate(() => at('play').textContent.trim()), 'Play')
    const left = t.page.waitForURL('**/games')
    await t.click('exit')
    await left
    t.problems.length = 0 // the dev server has no /games page
    return t
  },
  async 'embedding: two games in a normal page with hostile styles, callbacks, clean disposal'() {
    const t = await open({ path: 'tests/embed.html', w: 1000, h: 800 })
    assert.deepEqual(await t.page.evaluate(() => { const g = document.querySelector('#a > div').getBoundingClientRect(), e = document.querySelector('#a'); return [Math.round(g.width) - e.clientWidth, Math.round(g.height) - e.clientHeight] }), [0, 0], 'fills its container exactly')
    assert.equal(await t.page.evaluate(() => getComputedStyle(document.querySelector('#site')).color), 'rgb(200, 0, 0)', 'site styles untouched')
    assert.equal(await t.page.evaluate(() => getComputedStyle(at('play')).textTransform), 'none', 'site styles stay out')
    await t.page.locator('#site').click()
    await t.page.keyboard.press('Space')
    await t.until(() => scrollY > 50) // SPACE still scrolls the page while nobody plays
    await t.page.evaluate(async () => { for (let y = -1; y !== scrollY; ) { y = scrollY; await new Promise((r) => setTimeout(r, 200)) } }) // smooth scrolling has ended
    await t.page.evaluate(() => { scrollTo(0, 0); a.start() })
    await t.wait(400)
    assert.deepEqual(await t.page.evaluate(() => [a.state, b.state]), ['playing', 'ready'])
    // started in the moment the page scrolls back to the game: a late "out of sight" report must not pause it
    const late = await t.page.evaluate(async () => {
      let paused = 0
      for (let k = 0; k < 5; k++) {
        await new Promise((done) => requestAnimationFrame(() => { scrollTo(0, 5000); const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); scrollTo(0, 0); a.start(); done() }; c.port2.postMessage(0) }))
        await new Promise((r) => setTimeout(r, 120))
        paused += a.state === 'paused'
      }
      log.splice(1)
      return paused
    })
    assert.equal(late, 0)
    const y = await t.page.evaluate(() => scrollY)
    await t.page.keyboard.press('Space')
    await t.wait(200)
    assert.equal(await t.page.evaluate(() => scrollY), y, 'no scrolling during play')
    await t.page.evaluate(() => { a.pause(); a.resume() })
    assert.equal(await t.page.evaluate(() => a.state), 'playing')
    await t.world(CRASH)
    await t.page.keyboard.press('Space') // ends the countdown; the crash follows
    await t.until(() => a.state === 'over')
    assert.deepEqual(await t.page.evaluate(() => log), ['playing', 'paused', 'playing', 'over', { score: 0, best: 0, isRecord: false }])
    await t.page.evaluate(() => { a.start(); G().debug.world.flap(); scrollTo(0, 5000) })
    await t.until(() => a.state === 'paused')
    await t.wait(150)
    const quiet = async (why) => { const f = await t.page.evaluate(() => frames_); await t.wait(300); assert(await t.page.evaluate((f) => frames_ - f, f) <= 1, why) }
    await quiet('no frames off screen')
    await t.page.evaluate(() => { scrollTo(0, 0); a.destroy(); a.destroy(); b.destroy() })
    await t.wait(150)
    await quiet('no frames after destroy')
    assert.equal(await t.page.evaluate(() => document.querySelector('#a').childElementCount), 0)
    assert.equal(await t.page.evaluate(() => audio_.every((c) => c.state === 'closed')), true, 'audio released')
    // opening and closing again and again (single-page site), also before loading has finished
    await t.page.evaluate(async () => { for (let i = 0; i < 15; i++) { const g = make('#a'); g.start(); await new Promise((r) => setTimeout(r, i * 5)); g.destroy() } })
    assert.equal(await t.page.evaluate(() => document.querySelector('#a').childElementCount), 0)
    return t
  },
  async 'production files: index.html from disk, no debug access'() {
    const file = resolve(root, 'dist/weblab-flappy/index.html')
    assert(existsSync(file), 'run npm run build first')
    assert(!readFileSync(resolve(root, 'dist/weblab-flappy/weblab-flappy.js'), 'utf8').includes('debug:'))
    const t = await open({ url: pathToFileURL(file).href })
    await t.page.keyboard.press('Space')
    await t.wait(300)
    assert.equal(await t.shown(), 'playing')
    assert(await t.page.evaluate(() => document.fonts.check('800 20px "Inter Tight Variable"')))
    return t
  },
}

// Layout: nothing overlaps or is cut off, the flask keeps its proportions, on every screen
for (const [w, h, touch] of [[320, 568, 1], [360, 480, 1], [390, 844, 1], [430, 932, 1], [568, 320, 1], [844, 390, 1], [820, 1180, 1], [600, 340, 0], [1024, 768, 0], [1920, 1080, 0], [2560, 900, 0]])
  tests[`layout ${w}x${h}`] = async () => {
    const t = await open({ w, h, touch: !!touch, path: '' }) // Albanian: the longer texts
    const check = async (label) => {
      // the previous screen has finished fading out
      await t.until(() => ['start', 'paused', 'over'].every((id) => at(id).classList.contains('on') || getComputedStyle(at(id)).visibility === 'hidden'))
      const bad = await t.page.evaluate(() => {
        const boxes = [...G().shadowRoot.querySelectorAll('button, h1, .points, .final, h2, .keys li, .bestline, .ready.on b, .ready.on span')].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => ({ n: e.dataset.id || e.className || e.tagName, r: e.getBoundingClientRect(), up: !!e.closest('.card'), e }))
        const open = boxes.some((b) => b.up)
        for (const b of boxes) if (b.n.startsWith('points')) { const q = document.createRange(); q.selectNodeContents(b.e); b.r = q.getBoundingClientRect() }
        const out = boxes.filter((b) => b.r.left < -1 || b.r.top < -1 || b.r.right > innerWidth + 1 || b.r.bottom > innerHeight + 1).map((b) => 'cut off: ' + b.n)
        for (const a of boxes) for (const b of boxes) if (a.e !== b.e && !a.e.contains(b.e) && !b.e.contains(a.e) && (!open || (a.up && b.up)) && a.r.left < b.r.right - 2 && b.r.left < a.r.right - 2 && a.r.top < b.r.bottom - 2 && b.r.top < a.r.bottom - 2) out.push(`overlap: ${a.n} / ${b.n}`)
        const c = G().shadowRoot.querySelector('canvas'), q = c.getBoundingClientRect()
        if (Math.abs(c.width / c.height - q.width / q.height) > 0.01) out.push('canvas is stretched')
        return out
      })
      assert.deepEqual(bad, [], label)
    }
    await t.page.evaluate(() => { at('startBest').hidden = false; at('startBestValue').textContent = '128' })
    await t.wait(400)
    await check('start')
    await t.click('play')
    await t.wait(700)
    await check('ready')
    await t.world('w.score = 127; w.hero.y = 320; w.hero.vy = -200;' + PASS)
    await t.until(() => at('points').textContent === '128' && (at('pause').click(), true))
    await t.wait(450)
    await check('paused')
    await t.click('restart')
    await t.world('w.score = 128;' + CRASH)
    await t.until(() => shown() === 'over')
    await t.wait(800)
    await check('over')
    return t
  }

const wanted = process.argv[2]
const queue = Object.entries(tests).filter(([n]) => !wanted || n.includes(wanted))
let failed = 0
// four at a time: more would starve the frames that some tests measure
await Promise.all(Array.from({ length: engine === 'firefox' ? 3 : 4 }, async () => {
  for (let job; (job = queue.shift()); ) {
    const [name, run] = job
    try {
      const t = await run()
      assert.deepEqual(t.problems, [], 'console must stay clean')
      await t.context.close()
      console.log(`ok    ${name}`)
    } catch (e) {
      failed++
      console.log(`FAIL  ${name}\n      ${e.message.split('\n').slice(0, 14).join('\n      ')}`)
    }
  }
}))
await browser.close()
await server.close()
console.log(failed ? `${failed} failed` : 'all browser tests passed')
process.exit(failed ? 1 : 0)
