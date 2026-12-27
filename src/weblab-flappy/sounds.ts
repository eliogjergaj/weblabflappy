import type { Audio } from '../arcade/audio.ts'

/** Every sound of the game, described as notes for the arcade synthesiser. */
export const createSounds = (a: Audio) => ({
  button: () => a.tones([{ type: 'triangle', from: 520, to: 780, length: 0.08, volume: 0.2 }]),
  // a small liquid "bloop", never twice exactly the same
  flap: () => { const f = 300 + Math.random() * 40; a.tones([{ from: f, to: f * 2.1, length: 0.1, volume: 0.2 }]); a.noise(0.06, 1500, 0.05) },
  score: (n: number) => { const f = n % 10 ? 880 : 1047; a.tones([{ type: 'triangle', from: f, length: 0.1, volume: 0.18 }, { type: 'triangle', from: f * 1.5, at: 0.07, length: 0.2, volume: 0.18 }]) },
  bonus: () => a.tones([523, 659, 784, 1047].map((from, i) => ({ type: 'triangle' as const, from, at: i * 0.06, length: 0.18, volume: 0.18 }))),
  shield: () => { a.noise(0.22, 2600, 0.22); a.tones([{ type: 'square', from: 420, to: 160, length: 0.2, volume: 0.08 }]) },
  hit: () => { a.noise(0.3, 1800, 0.4); a.tones([{ type: 'sawtooth', from: 340, to: 60, length: 0.35, volume: 0.16 }, { type: 'triangle', from: 1400, to: 900, at: 0.03, length: 0.2, volume: 0.1 }]) },
  splash: () => { a.noise(0.45, 1100, 0.32); a.tones([{ from: 190, to: 70, length: 0.25, volume: 0.25 }, { from: 320, to: 640, at: 0.2, length: 0.09, volume: 0.1 }, { from: 420, to: 820, at: 0.32, length: 0.08, volume: 0.08 }]) },
  record: () => a.tones([523, 659, 784, 1047, 784, 1047, 1319].map((from, i) => ({ type: 'triangle' as const, from, at: i * 0.1, length: 0.3, volume: 0.2 }))),
})
