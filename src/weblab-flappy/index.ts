/**
 * WebLab Flappy. Public entry:
 *
 *   const game = createGame(container, { locale: 'sq', gamesUrl: '/games' })
 *   game.start(); game.pause(); game.resume(); game.destroy()
 *
 * This file wires the parts together and owns the lifecycle; rules are in world.ts, drawing in render/.
 */
import { createAudio } from '../arcade/audio.ts'
import { createLoop } from '../arcade/loop.ts'
import { createStore } from '../arcade/store.ts'
import { createTapInput } from '../arcade/tapInput.ts'
import type { CreateGame, GameState } from '../arcade/types.ts'
import { texts, type Locale } from './i18n.ts'
import { createRenderer, type Renderer } from './render/renderer.ts'
import { loadSprites } from './render/sprites.ts'
import { createSounds } from './sounds.ts'
import { createUi } from './ui.ts'
import { createWorld, type WorldEvent } from './world.ts'

export type { CreateGame, GameHandle, GameOptions, GameState } from '../arcade/types.ts'

const STEP = 1 / 120
const COUNTDOWN = 0.5 // seconds per number after a pause
const OVER_DELAY = 0.65 // from the splash to the result
const NO_ACCIDENT = 450 // ms in which hectic taps cannot restart the game

export const createGame: CreateGame = (container, options = {}) => {
  const store = createStore('weblab-flappy')
  const audio = createAudio()
  const sounds = createSounds(audio)
  const world = createWorld(480)
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

  const host = document.createElement('div')
  host.style.cssText = 'display:block;position:relative;width:100%;height:100%'
  container.append(host)

  let state: GameState = 'ready'
  let locale: Locale = options.locale ?? (/^en/i.test(document.documentElement.lang) ? 'en' : 'sq')
  let best = store.getNumber('best')
  let bestBefore = best
  let muted = store.get('muted') === '1'
  let renderer: Renderer | null = null
  let destroyed = false
  /** The visitor has pressed something, so the speaker shows the real setting. */
  let touched = false
  let startWhenLoaded = false
  let onScreen = true
  let countdown = 0
  let overIn = 0
  let overSince = 0
  let playingSince = 0

  const ui = createUi(host, {
    canExit: Boolean(options.onExit || options.gamesUrl),
    languageSwitch: options.languageSwitch ?? false,
    onLocale(l) {
      locale = l
      applyTexts()
    },
    onAction(action) {
      // Any press is a user gesture, the only moment browsers allow sound to start
      if (action === 'sound') return api.setMuted(touched ? !muted : false)
      if (action === 'again' && performance.now() - overSince < NO_ACCIDENT) return
      unlock()
      sounds.button()
      if (action === 'exit') leave()
      else if (action === 'pause') pause()
      else if (action === 'resume') resume()
      else if (action === 'share') void share()
      else start()
    },
  })

  function applyTexts() {
    ui.setTexts(texts[locale], locale)
    renderer?.setLabels(texts[locale])
  }

  /** The speaker shows "muted" until the first interaction, because until then the game really is silent. */
  function unlock() {
    if (!touched) ui.setMuted(muted)
    touched = true
    audio.unlock()
  }

  function setState(next: GameState) {
    if (next === 'playing') playingSince = performance.now()
    if (next === state) return
    state = next
    options.onStateChange?.(next)
  }

  /* ---------------- Game flow ---------------- */

  /** The flask hovers in place until the first flap. */
  function start() {
    if (destroyed) return
    if (!renderer) {
      startWhenLoaded = true
      return
    }
    const again = state !== 'ready'
    saveBest()
    bestBefore = best
    world.reset(best)
    renderer.reset(again)
    countdown = overIn = 0
    ui.count(0)
    ui.clearToast()
    ui.goldScore(false)
    ui.setScore(0)
    ui.show(null)
    ui.ready(true)
    ui.focus(null)
    setState('playing')
    updateLoop()
  }

  function pause() {
    if (state !== 'playing' || world.dead) return
    // ask before the pressed pause button disappears and takes the focus with it
    const hadFocus = document.activeElement === host
    countdown = 0
    ui.count(0)
    ui.ready(false)
    saveBest()
    setState('paused')
    ui.show('paused')
    if (hadFocus) ui.focus('resume')
    updateLoop()
    audio.suspend()
  }

  function resume() {
    if (state !== 'paused') return
    audio.unlock()
    ui.show(null)
    ui.focus(null)
    if (world.waiting) ui.ready(true)
    else {
      countdown = 3
      ui.count(3)
    }
    setState('playing')
    updateLoop()
  }

  function flap() {
    if (state !== 'playing' || world.dead) return
    unlock()
    // a tap during the countdown means "I am ready"
    countdown = 0
    ui.count(0)
    ui.ready(false)
    world.flap()
  }

  /** Also called when a run is left early, so a record is never lost. */
  function saveBest() {
    if (state === 'ready' || world.score <= best) return
    // another tab may have set a higher record meanwhile
    best = Math.max(world.score, store.getNumber('best'))
    store.set('best', String(best))
    ui.setBest(best)
  }

  function finish() {
    const score = world.score
    const isRecord = score > bestBefore
    saveBest()
    if (isRecord) {
      renderer!.celebrate()
      sounds.record()
    }
    overSince = performance.now()
    setState('over')
    ui.gameOver(score, best, isRecord)
    ui.focus('again')
    options.onGameOver?.({ score, best, isRecord })
  }

  function leave() {
    saveBest()
    if (options.onExit) options.onExit()
    else if (options.gamesUrl) location.assign(options.gamesUrl)
  }

  async function share() {
    const text = texts[locale].shareText(world.score)
    const url = options.shareUrl ?? location.href.split('#')[0]
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'WebLab Flappy', text, url })
      else {
        await navigator.clipboard.writeText(`${text} ${url}`)
        ui.shared()
      }
    } catch {
      /* the visitor closed the share sheet, or copying is not allowed here */
    }
  }

  function onEvent(e: WorldEvent) {
    renderer!.onEvent(e)
    switch (e.type) {
      case 'flap': return sounds.flap()
      case 'score':
        sounds.score(e.score)
        ui.setScore(e.score)
        return ui.popScore()
      case 'record':
        sounds.bonus()
        ui.goldScore(true)
        return ui.toast(texts[locale].recordLive)
      case 'buddy': return sounds.bonus()
      case 'shieldUsed': return sounds.shield()
      case 'hit':
        sounds.hit()
        return ui.clearToast()
      case 'splash':
        sounds.splash()
        overIn = OVER_DELAY
    }
  }

  /* ---------------- Loop ---------------- */

  const loop = createLoop((dt) => {
    if (!renderer) return
    if (state === 'playing' && countdown > 0) {
      const before = Math.ceil(countdown)
      countdown = Math.max(0, countdown - dt / COUNTDOWN)
      const now = Math.ceil(countdown)
      if (now !== before) ui.count(now)
      renderer.draw()
      return
    }
    if (state === 'playing') {
      // equal small steps: exact collisions without stutter
      const steps = Math.max(1, Math.ceil(dt / STEP - 1e-6))
      for (let i = 0; i < steps; i++) world.step(dt / steps)
      for (const e of world.events) onEvent(e)
      world.events.length = 0
    }
    renderer.step(dt, state !== 'ready')
    renderer.draw()
    if (overIn > 0 && (overIn -= dt) <= 0) finish()
  })

  /** Runs only while there is something to see: not in background tabs, off screen, or on pause. */
  function updateLoop() {
    loop.set(!destroyed && renderer !== null && onScreen && !document.hidden && state !== 'paused')
  }

  /* ---------------- Input and page events ---------------- */

  const input = createTapInput(ui.canvas, { capturing: () => state === 'playing', tap: flap, pause })

  const off = new AbortController()
  const { signal } = off
  // Outside of play, keys work only while the game has focus, so several games can share a page.
  ui.game.addEventListener('keydown', (e) => {
    if (state === 'playing') return
    const onButton = (e.target as HTMLElement).tagName === 'BUTTON'
    if (e.repeat && (e.code === 'Space' || e.code === 'Enter')) return e.preventDefault() // key still held from the last flap
    if (state === 'paused' && (e.code === 'KeyP' || e.code === 'Escape')) {
      e.preventDefault()
      e.stopPropagation()
      unlock()
      resume()
    } else if (!onButton && (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowUp') && state === 'ready') {
      e.preventDefault()
      e.stopPropagation()
      unlock()
      start()
    }
  }, { signal })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
    updateLoop()
  }, { signal })
  window.addEventListener('blur', pause, { signal })
  window.addEventListener('pagehide', saveBest, { signal })

  let lastW = 0, lastH = 0
  const measure = () => {
    const { clientWidth: w, clientHeight: h } = host
    if (!renderer || !w || !h || (w === lastW && h === lastH)) return
    lastW = w
    lastH = h
    // turning the phone mid-run would surprise the player
    if (state === 'playing' && !world.waiting) pause()
    renderer.resize(w, h)
    renderer.draw() // resizing clears the canvas
  }
  const sizes = new ResizeObserver(measure)
  sizes.observe(host)
  const seen = new IntersectionObserver((entries) => {
    const entry = entries[entries.length - 1]
    onScreen = entry.isIntersecting
    if (entry.intersectionRatio < 0.35) {
      if (entry.time > playingSince) pause()
      else {
        // possibly a late report from before the start, while the page was still scrolling: look again
        seen.unobserve(host)
        seen.observe(host)
      }
    }
    updateLoop()
  }, { threshold: [0, 0.35] })
  seen.observe(host)

  /* ---------------- Start ---------------- */

  applyTexts()
  ui.setBest(best)
  ui.show('start')
  if (options.autoFocus) ui.focus(null)
  loadSprites().then((sprites) => {
    if (destroyed) return
    renderer = createRenderer(ui.canvas, sprites, world, reducedMotion)
    renderer.setLabels(texts[locale])
    measure()
    ui.game.classList.add('loaded')
    updateLoop()
    if (startWhenLoaded) start()
  }).catch((error) => console.error('WebLab Flappy could not load its pictures', error))

  const api = {
    get state() {
      return state
    },
    start,
    pause,
    resume,
    setMuted(value: boolean) {
      touched = true
      muted = value
      audio.setMuted(value)
      store.set('muted', value ? '1' : '0')
      audio.unlock()
      ui.setMuted(value)
      sounds.button()
    },
    destroy() {
      if (destroyed) return
      saveBest()
      destroyed = true
      loop.set(false)
      off.abort()
      sizes.disconnect()
      seen.disconnect()
      input.destroy()
      audio.destroy()
      renderer?.destroy()
      ui.destroy()
      host.remove()
    },
  }
  audio.setMuted(muted)
  // development only (removed from the build): lets the browser tests look inside
  if (import.meta.env.DEV) Object.assign(host, { debug: { world } })
  return api
}
export default createGame
