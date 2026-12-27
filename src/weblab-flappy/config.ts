/** Game balance. Distances are world units (the air is always 640 high, on every screen), times are seconds. */

/** Height of the air between the top edge and the liquid. */
export const FIELD = 640

export const HERO = {
  gravity: 1500,
  /** Upward speed of one flap: rises about 69 units, roughly the flask's own height. */
  flap: 455,
  maxFall: 640,
}

/**
 * Hitbox: three circles [x, y, radius] around the hero's centre that follow the flask shape and turn with it.
 * A little smaller than the drawing, in the player's favour: hands, shoes and rim never cost a life.
 */
export const HERO_CIRCLES = [[0, 7.5, 18.5], [0, -13, 11.5], [0, -26, 8.5]] as const

/** Every obstacle pair is this wide at its opening. */
export const PAIR_WIDTH = 92

/** Difficulty goes from `easy` to `hard` with the number of passed pairs. */
/** `up` and `down`: how far the next opening may be from the last. Falling takes time, so drops stay smaller than climbs. */
export const EASY = { speed: 195, gap: 222, up: 150, down: 125 }
export const HARD = { speed: 282, gap: 170, up: 210, down: 138 }
/** Pairs until about two thirds of the way from easy to hard. */
export const RAMP = 26
export const SPACING = 336
/** Distance from the hero to the first pair. */
export const RUN_UP = 540
/** From this pair on, some openings glide up and down. */
export const MOVING_FROM = 14
export const MOVING_RANGE = 24

/** The blue friend opens the next pairs wider. */
export const WIDE_PAIRS = 4
export const WIDE_EXTRA = 58
