/** Turns what happens in the world into the flask's pose: floating, flapping, falling, collision, game over. */
import type { World } from '../world.ts'
import type { Face, HeroPose } from './mascots.ts'

const toward = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt))

export function createHeroAnimator() {
  const pose: HeroPose = { wing: 0, rise: 0, stretch: 1, slosh: 0, wave: 1, dazed: 0, fly: 0, face: 'happy', time: 0 }
  let stretchV = 0
  let sloshV = 0
  let sinceFlap = 9
  let faceTimer = 0
  let faceOverride: Face = 'happy'

  return {
    pose,
    show(face: Face, seconds: number) {
      faceOverride = face
      faceTimer = seconds
    },
    flap() {
      sinceFlap = 0
      stretchV += 2.6
      sloshV -= 1.5
    },
    hit() {
      stretchV = -6
      sloshV += 9
    },
    splash() {
      stretchV = -5
      sloshV -= 6
    },
    reset() {
      pose.dazed = faceTimer = 0
      sinceFlap = 9
    },
    /** @param playing false on the start screen */
    step(dt: number, w: World, playing: boolean) {
      pose.time += dt
      sinceFlap += dt
      const flying = playing && !w.waiting && !w.dead
      const rise = flying ? Math.max(-1, Math.min(1, -w.hero.vy / 430)) : 0
      pose.rise = toward(pose.rise, rise, 16, dt)
      pose.fly = toward(pose.fly, playing ? 1 : 0, 6, dt)
      pose.wave = toward(pose.wave, !playing && pose.time % 4.2 < 2.8 ? 1 : 0, 8, dt)
      pose.dazed = toward(pose.dazed, w.landed ? 1 : 0, 9, dt)

      // one flap: arms push down fast, then rise again; hovering: gentle strokes
      const wing = !flying ? Math.sin(pose.time * 6.8) * 0.75 : sinceFlap < 0.1 ? -1 : rise < -0.2 ? 1 : 0.55
      pose.wing = toward(pose.wing, w.dead ? 0.8 : wing, sinceFlap < 0.1 ? 42 : 11, dt)

      // squash and stretch, and the liquid, are springs
      stretchV += ((1 + Math.max(0, -rise) * 0.05 - pose.stretch) * 420 - stretchV * 19) * dt
      pose.stretch = Math.max(0.65, Math.min(1.3, pose.stretch + stretchV * dt))
      // the surface tries to stay level while the glass tilts
      const level = -Math.tan(Math.max(-0.5, Math.min(0.5, w.landed ? 0 : w.hero.angle))) * 0.45
      sloshV += ((level + Math.sin(pose.time * 4) * 0.02 - pose.slosh) * 130 - sloshV * 6) * dt
      pose.slosh = Math.max(-0.3, Math.min(0.3, pose.slosh + sloshV * dt))

      faceTimer -= dt
      if (w.dead) pose.face = w.landed || w.freeze <= 0 ? 'dizzy' : 'squeeze'
      else if (faceTimer > 0) pose.face = faceOverride
      else if (flying && rise < -0.8) pose.face = 'wow'
      else if (flying && w.score >= 20) pose.face = 'focused'
      // start screen: a short look around between greetings
      else if (!playing && pose.time % 4.2 > 3.1 && pose.time % 4.2 < 3.9) pose.face = 'wow'
      else pose.face = 'happy'
    },
  }
}
