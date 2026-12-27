import { rng } from '@playground/game-sdk';

export const PHOTOS = 12;
export const CHANCES = 3;
export const POINTS = 100;
export const LIMIT = 75;
export const REST = 0.46;
export const AXES = {
  x: { min: 91, max: 509, speeds: [176, 216, 258] },
  y: { min: 109, max: 331, speeds: [108, 129, 153] },
};
export const SHUTTER = { left: 172, right: 428, top: 368, bottom: 430 };

export function makeScenes(seed = 0) {
  const random = rng(seed);
  return Array.from({ length: PHOTOS }, (_, index) => {
    const level = Math.floor(index / 4);
    return {
      x: 154 + Math.floor(random() * 293),
      y: 150 + Math.floor(random() * 141),
      reverseX: random() < 0.5,
      reverseY: random() < 0.5,
      level,
      radius: [32, 26, 21][level],
    };
  });
}

export function cursorAt(axis, level, reverse, elapsed) {
  const { min, max, speeds } = AXES[axis];
  const span = max - min;
  const phase = (speeds[level] * elapsed) % (span * 2);
  const distance = phase <= span ? phase : span * 2 - phase;
  return reverse ? max - distance : min + distance;
}

export function aligned(cursor, target, radius) {
  return Math.abs(cursor - target) <= radius;
}
