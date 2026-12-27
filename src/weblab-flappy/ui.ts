/** Buttons, score and screens on top of the canvas. Knows no game rules. */
import css from './style.css?inline'
import type { Locale, Texts } from './i18n.ts'

const svg = (d: string, fill = false) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`
const ICON = {
  play: svg('<path d="M7 4l13 8-13 8z"/>', true),
  pause: svg('<path d="M8 5v14M16 5v14" stroke-width="5"/>'),
  back: svg('<path d="M19 12H5M11 5l-7 7 7 7"/>'),
  sound: svg('<path d="M4 9.5v5h4l5 4.5V5L8 9.5z"/><path d="M16.5 9a4.5 4.5 0 010 6M19 6.5a8 8 0 010 11"/>'),
  mute: svg('<path d="M4 9.5v5h4l5 4.5V5L8 9.5z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/>'),
}

const HTML = `
<div class="game" tabindex="-1" role="application">
  <canvas aria-hidden="true"></canvas>
  <div class="bar">
    <button class="btn icon" data-id="exit" data-label="games">${ICON.back}</button>
    <button class="btn icon" data-id="sound"></button>
    <div class="lang" data-id="lang"><button data-lang="sq" lang="sq">SQ</button><button data-lang="en" lang="en">EN</button></div>
    <button class="btn icon" data-id="pause" data-label="pause" hidden>${ICON.pause}</button>
  </div>
  <div class="score" data-id="hud" hidden>
    <div class="points outlined" data-id="points">0</div>
    <div class="hi outlined" data-id="hiLine"><span data-text="best"></span> <span data-id="hi">0</span></div>
  </div>
  <div class="toast outlined" data-id="toast"></div>
  <div class="ready" data-id="ready"><b class="outlined" data-text="ready"></b><span class="forTouch" data-text="readyTouch"></span><span class="forKeys" data-text="readyKeys"></span></div>
  <div class="count outlined" data-id="count" hidden></div>

  <section class="screen start" data-id="start"><div>
    <h1 class="outlined" aria-label="WebLab Flappy"><span>Web<em>Lab</em></span> <span>Flappy</span></h1>
    <p class="tag" data-text="tagline"></p>
    <div class="go">
      <button class="btn main" data-id="play"><span data-text="play"></span>${ICON.play}</button>
      <p class="bestline outlined" data-id="startBest" hidden><span data-text="best"></span> <span data-id="startBestValue"></span></p>
    </div>
    <ul class="keys">
      <li class="forKeys"><kbd>Space</kbd><kbd>↑</kbd><kbd data-text="click"></kbd> <span data-text="flap"></span></li>
      <li class="forKeys"><kbd>P</kbd> <span data-text="pause"></span></li>
      <li class="forTouch"><kbd data-text="tap"></kbd> <span data-text="flap"></span></li>
    </ul>
  </div></section>

  <section class="screen shade" data-id="paused"><div class="card" role="dialog" data-label="paused">
    <h2 data-text="paused"></h2>
    <div class="actions">
      <button class="btn main" data-id="resume"><span data-text="resume"></span>${ICON.play}</button>
      <div class="pair"><button class="btn" data-id="restart" data-text="restart"></button><button class="btn" data-id="exit2" data-text="games"></button></div>
    </div>
  </div></section>

  <section class="screen shade over" data-id="over"><div class="card" role="dialog" data-label="over">
    <h2 data-text="over"></h2>
    <p class="badge" data-id="badge" data-text="record" hidden></p>
    <p class="final" data-id="final">0</p>
    <p class="sub"><span data-text="best"></span> <b data-id="finalBest">0</b></p>
    <div class="actions">
      <button class="btn main" data-id="again"><span data-text="again"></span>${ICON.play}</button>
      <div class="pair"><button class="btn" data-id="share" data-text="share"></button><button class="btn" data-id="exit3" data-text="games"></button></div>
    </div>
  </div></section>
  <p class="sr" role="status" data-id="live"></p>
</div>`

type Screen = 'start' | 'paused' | 'over' | null
type Action = 'exit' | 'sound' | 'pause' | 'play' | 'resume' | 'restart' | 'again' | 'share'

export function createUi(host: HTMLElement, options: { canExit: boolean; languageSwitch: boolean; onAction: (a: Action) => void; onLocale: (l: Locale) => void }) {
  const shadow = host.attachShadow({ mode: 'open' })
  shadow.innerHTML = `<style>${css}</style>${HTML}`
  const el = <T extends HTMLElement = HTMLElement>(id: string) => shadow.querySelector<T>(`[data-id="${id}"]`)!
  const game = shadow.querySelector<HTMLElement>('.game')!
  const canvas = shadow.querySelector('canvas')!
  let t: Texts
  let muted = true
  let shownScore = -1
  let overTimer = 0

  for (const id of ['exit', 'exit2', 'exit3']) {
    el(id).hidden = !options.canExit
    el(id).addEventListener('click', () => options.onAction('exit'))
  }
  for (const id of ['sound', 'pause', 'play', 'resume', 'restart', 'again', 'share'] as const) el(id).addEventListener('click', () => options.onAction(id))
  el('lang').addEventListener('click', (e) => {
    const l = (e.target as HTMLElement).dataset.lang as Locale | undefined
    if (l) options.onLocale(l)
  })

  // Show touch help as soon as fingers are used, keyboard help otherwise
  const setTouch = (touch: boolean) => game.classList.toggle('touch', touch)
  setTouch(matchMedia('(hover: none), (pointer: coarse)').matches)
  game.addEventListener('pointerdown', (e) => setTouch(e.pointerType === 'touch'), true)

  function sound() {
    el('sound').innerHTML = muted ? ICON.mute : ICON.sound
    el('sound').setAttribute('aria-label', muted ? t.soundOn : t.soundOff)
    el('sound').title = muted ? t.soundOn : t.soundOff
  }
  const replay = (node: HTMLElement, name: string) => {
    node.classList.remove(name)
    void node.offsetWidth // restart the CSS animation
    node.classList.add(name)
  }

  const ui = {
    game,
    canvas,
    setTexts(next: Texts, locale: Locale) {
      t = next
      game.lang = locale
      game.setAttribute('aria-label', t.gameLabel)
      shadow.querySelectorAll<HTMLElement>('[data-text]').forEach((n) => (n.textContent = t[n.dataset.text as 'play']))
      shadow.querySelectorAll<HTMLElement>('[data-label]').forEach((n) => {
        n.setAttribute('aria-label', t[n.dataset.label as 'play'])
        if (n.tagName === 'BUTTON') n.title = t[n.dataset.label as 'play']
      })
      shadow.querySelectorAll<HTMLElement>('[data-lang]').forEach((n) => n.setAttribute('aria-pressed', String(n.dataset.lang === locale)))
      sound()
    },
    setMuted(value: boolean) {
      muted = value
      sound()
    },
    show(screen: Screen) {
      for (const id of ['start', 'paused', 'over'] as const) el(id).classList.toggle('on', id === screen)
      const playing = screen === null
      game.classList.toggle('playing', playing)
      el('pause').hidden = !playing
      el('hud').hidden = screen === 'start' || screen === 'over'
      el('lang').hidden = !options.languageSwitch || screen !== 'start'
      if (screen !== 'over') cancelAnimationFrame(overTimer)
    },
    /** "Ready? Tap to fly", while the flask hovers before the first flap */
    ready: (on: boolean) => { el('ready').classList.toggle('on', on) },
    setBest(best: number) {
      el('hi').textContent = el('startBestValue').textContent = String(best)
      el('startBest').hidden = el('hiLine').hidden = best === 0
    },
    setScore(score: number) {
      if (score === shownScore) return
      shownScore = score
      el('points').textContent = String(score)
    },
    popScore: () => replay(el('points'), 'pop'),
    goldScore: (on: boolean) => el('points').classList.toggle('gold', on),
    toast(text: string) {
      el('toast').textContent = text
      replay(el('toast'), 'show')
    },
    clearToast: () => el('toast').classList.remove('show'),
    count(n: number) {
      el('count').hidden = n === 0
      if (n) el('count').replaceChildren(Object.assign(document.createElement('span'), { textContent: String(n) }))
    },
    gameOver(score: number, best: number, isRecord: boolean) {
      el('over').classList.toggle('isRecord', isRecord)
      el('badge').hidden = !isRecord
      el('finalBest').textContent = String(best)
      el('share').textContent = t.share
      el('live').textContent = `${t.over}. ${t.score}: ${score}. ${isRecord ? t.record : `${t.best}: ${best}`}`
      ui.show('over')
      // count up to the final score
      const begin = performance.now()
      const tick = (now: number) => {
        const k = Math.min(1, Math.max(0, (now - begin) / 600))
        el('final').textContent = String(Math.round(score * (1 - (1 - k) ** 3)))
        if (k < 1) overTimer = requestAnimationFrame(tick)
      }
      overTimer = requestAnimationFrame(tick)
    },
    shared: () => { el('share').textContent = t.copied },
    focus: (id: 'play' | 'resume' | 'again' | null) => (id ? el(id) : game).focus({ preventScroll: true }),
    destroy() {
      cancelAnimationFrame(overTimer)
      shadow.replaceChildren()
    },
  }
  return ui
}
export type Ui = ReturnType<typeof createUi>
