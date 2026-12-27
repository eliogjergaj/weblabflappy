/** requestAnimationFrame loop that costs nothing while stopped. */
export function createLoop(frame: (dt: number) => void) {
  let id = 0
  let last = 0
  const tick = (now: number) => {
    id = requestAnimationFrame(tick)
    // long gaps (tab switch, slow phone) never turn into one huge step
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
    last = now
    frame(dt)
  }
  return {
    get running() {
      return id !== 0
    },
    set(run: boolean) {
      if (run === (id !== 0)) return
      if (run) {
        last = performance.now()
        id = requestAnimationFrame(tick)
      } else {
        cancelAnimationFrame(id)
        id = 0
      }
    },
  }
}
