/**
 * Tiny synthesiser: sounds are generated, so no audio files are downloaded.
 * The AudioContext is only created by unlock(), which must run inside a user gesture.
 */
export interface Tone {
  type?: OscillatorType
  from: number
  to?: number
  at?: number
  length: number
  volume?: number
}

export function createAudio() {
  let ctx: AudioContext | null = null
  let master: GainNode | null = null
  let noise: AudioBuffer | null = null
  let muted = false

  const envelope = (at: number, length: number, volume: number) => {
    const g = ctx!.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(volume, at + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, at + length)
    g.connect(master!)
    return g
  }
  const ready = () => ctx !== null && !muted && ctx.state === 'running'

  return {
    get muted() {
      return muted
    },
    setMuted(value: boolean) {
      muted = value
    },
    unlock() {
      try {
        if (!ctx) {
          ctx = new AudioContext()
          master = ctx.createGain()
          master.gain.value = 0.5
          master.connect(ctx.destination)
          noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate)
          const d = noise.getChannelData(0)
          for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
        }
        if (ctx.state !== 'running') void ctx.resume().catch(() => {})
      } catch {
        ctx = null // no Web Audio: the game stays silent
      }
    },
    suspend() {
      if (ctx?.state === 'running') void ctx.suspend().catch(() => {})
    },
    tones(list: Tone[]) {
      if (!ready()) return
      for (const t of list) {
        const at = ctx!.currentTime + (t.at ?? 0)
        const o = ctx!.createOscillator()
        o.type = t.type ?? 'sine'
        o.frequency.setValueAtTime(t.from, at)
        if (t.to) o.frequency.exponentialRampToValueAtTime(t.to, at + t.length)
        o.connect(envelope(at, t.length, t.volume ?? 0.25))
        o.start(at)
        o.stop(at + t.length + 0.02)
      }
    },
    noise(length: number, cutoff: number, volume = 0.25) {
      if (!ready()) return
      const at = ctx!.currentTime
      const s = ctx!.createBufferSource()
      s.buffer = noise
      const f = ctx!.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.setValueAtTime(cutoff, at)
      f.frequency.exponentialRampToValueAtTime(cutoff / 5, at + length)
      s.connect(f).connect(envelope(at, length, volume))
      s.start(at)
      s.stop(at + length + 0.02)
    },
    destroy() {
      void ctx?.close().catch(() => {})
      ctx = null
    },
  }
}
export type Audio = ReturnType<typeof createAudio>
