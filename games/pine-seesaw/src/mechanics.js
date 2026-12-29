import { rng } from '@playground/game-sdk';

export const LIMIT = 60;
export const ROUNDS = 6;
export const POINTS = 200;
export const CHANCES = 3;
export const EDGE = 218;
export const DWELL = 0.65;
export const ROUND_LIMIT = 9;
export const CONTROLS = { top: 355, bottom: 435, left: [42, 282], right: [318, 558] };

const DRAG = 2.5;
const DRIVE = 390;

export function courseFor(seed) {
  const random = rng(seed);
  const first = random() < 0.5 ? -1 : 1;
  return Array.from({ length: ROUNDS }, (_, index) => ({
    center: first * (index % 2 === 0 ? 1 : -1) * (74 + 9 * index + Math.floor(random() * 21)),
    halfWidth: 27 - 2 * index,
  }));
}

export function tiltAt({ x, y }) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || y < CONTROLS.top || y > CONTROLS.bottom)
    return 0;
  if (x >= CONTROLS.left[0] && x <= CONTROLS.left[1]) return -1;
  if (x >= CONTROLS.right[0] && x <= CONTROLS.right[1]) return 1;
  return 0;
}

export const coastTo = ({ x, velocity }) => x + velocity / DRAG;

export function roll({ x, velocity }, tilt, dt) {
  const terminal = (DRIVE * tilt) / DRAG;
  const decay = -Math.expm1(-DRAG * dt);
  return {
    x: x + terminal * dt + ((velocity - terminal) * decay) / DRAG,
    velocity: velocity + (terminal - velocity) * decay,
  };
}

export function resting({ x, velocity }, { center, halfWidth }) {
  return Math.abs(x - center) <= halfWidth && Math.abs(velocity) <= 24;
}
