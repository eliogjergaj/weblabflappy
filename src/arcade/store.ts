/** Small per-game localStorage wrapper. Keeps working (in memory) when storage is blocked. */
export function createStore(game: string) {
  const memory = new Map<string, string>()
  const key = (k: string) => `weblab-arcade:${game}:${k}`
  return {
    get(k: string): string | null {
      try {
        return localStorage.getItem(key(k)) ?? memory.get(k) ?? null
      } catch {
        return memory.get(k) ?? null
      }
    },
    set(k: string, value: string) {
      memory.set(k, value)
      try {
        localStorage.setItem(key(k), value)
      } catch {
        /* private mode or storage full: the value lives until the page closes */
      }
    },
    getNumber(k: string) {
      const n = Number(this.get(k))
      return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
    },
  }
}
export type Store = ReturnType<typeof createStore>
