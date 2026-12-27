/** Obstacle pairs: which kinds exist, their exact shapes, and collision detection. No drawing here. */
import { FIELD, HERO_CIRCLES, PAIR_WIDTH, WIDE_EXTRA } from './config.ts'

export type PairKind = 'tube' | 'pipe' | 'server' | 'code' | 'drum'
export const KINDS: PairKind[] = ['tube', 'pipe', 'server', 'code', 'drum']

export interface Pair {
  /** 0, 1, 2 … also the number of points the player has when reaching it */
  index: number
  kind: PairKind
  /** Left edge */
  x: number
  /** Centre of the opening right now, and the centre it glides around */
  y: number
  baseY: number
  gap: number
  /** How far the opening glides (0: it stands still) */
  glide: number
  phase: number
  /** 0..1 widened by the blue friend */
  open: number
  passed: boolean
  /** Broken through with the shield: no longer solid */
  ghost: boolean
}

export const openTop = (p: Pair) => p.y - (p.gap + WIDE_EXTRA * p.open) / 2
export const openBottom = (p: Pair) => p.y + (p.gap + WIDE_EXTRA * p.open) / 2

/**
 * Outline of each kind: the shaft is `inset` narrower than the pair on both sides, the cap at the opening has
 * full width and is `cap` high. `round`: the upper half ends in a half circle, like a hanging test tube.
 */
export const SHAPES: Record<PairKind, { inset: number; cap: number; round?: boolean }> = {
  tube: { inset: 9, cap: 17, round: true },
  pipe: { inset: 12, cap: 24 },
  server: { inset: 0, cap: 0 },
  code: { inset: 0, cap: 0 },
  drum: { inset: 5, cap: 13 },
}

const FAR = 4000 // the upper half continues above the screen: nobody flies over it

const circleInRect = (cx: number, cy: number, r: number, left: number, top: number, right: number, bottom: number) => {
  const dx = cx - Math.max(left, Math.min(right, cx))
  const dy = cy - Math.max(top, Math.min(bottom, cy))
  return dx * dx + dy * dy < r * r
}

function circleHitsPair(p: Pair, cx: number, cy: number, r: number) {
  const { inset, cap, round } = SHAPES[p.kind]
  const left = p.x, right = p.x + PAIR_WIDTH
  if (cx + r < left || cx - r > right) return false
  const top = openTop(p), bottom = openBottom(p)
  if (circleInRect(cx, cy, r, left + inset, bottom, right - inset, FIELD + 100)) return true
  if (cap && circleInRect(cx, cy, r, left, bottom, right, bottom + cap)) return true
  if (round) {
    const end = PAIR_WIDTH / 2 - inset
    return circleInRect(cx, cy, r, left + inset, -FAR, right - inset, top - end) || Math.hypot(cx - left - PAIR_WIDTH / 2, cy - (top - end)) < r + end
  }
  return circleInRect(cx, cy, r, left + inset, -FAR, right - inset, top) || (cap > 0 && circleInRect(cx, cy, r, left, top - cap, right, top))
}

/** The hitbox circles of a hero at this position and angle. */
export function heroCircles(x: number, y: number, angle: number): [x: number, y: number, r: number][] {
  const c = Math.cos(angle), s = Math.sin(angle)
  return HERO_CIRCLES.map(([hx, hy, r]) => [x + hx * c - hy * s, y + hx * s + hy * c, r])
}

export const heroHitsPair = (circles: [number, number, number][], p: Pair) => !p.ghost && circles.some(([x, y, r]) => circleHitsPair(p, x, y, r))
