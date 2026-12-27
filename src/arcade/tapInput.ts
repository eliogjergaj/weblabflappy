/** Keyboard, mouse and touch for one-button games. Reports intentions; knows nothing about the game. */
export interface TapInput {
  /** True while the game should own the keyboard and touch gestures. */
  capturing: () => boolean
  tap: () => void
  pause: () => void
}

const TAP = new Set(['Space', 'ArrowUp', 'KeyW'])

export function createTapInput(surface: HTMLElement, on: TapInput) {
  const off = new AbortController()
  const { signal } = off

  // The real target is hidden behind shadow roots, so look at the full path.
  const isTyping = (e: Event) => {
    const t = e.composedPath()[0]
    return t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
  }

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e) || !on.capturing()) return
    if (TAP.has(e.code)) {
      e.preventDefault() // no page scrolling, no accidental button press
      if (!e.repeat) on.tap()
    } else if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) {
      e.preventDefault()
      on.pause()
    }
  }, { signal })
  window.addEventListener('keyup', (e) => {
    if (on.capturing() && e.code === 'Space' && !isTyping(e)) e.preventDefault()
  }, { signal })

  // On press, not on release: the answer must be immediate. Every finger counts.
  surface.addEventListener('pointerdown', (e) => {
    if (e.button === 0 && on.capturing()) on.tap()
  }, { signal })

  // touch-action covers modern browsers; this covers older iOS versions
  surface.addEventListener('touchmove', (e) => {
    if (on.capturing() && e.cancelable) e.preventDefault()
  }, { signal, passive: false })
  surface.addEventListener('contextmenu', (e) => {
    if (on.capturing()) e.preventDefault()
  }, { signal })

  return { destroy: () => off.abort() }
}
