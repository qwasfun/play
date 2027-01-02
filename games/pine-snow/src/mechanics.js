import { rng } from '@playground/game-sdk';

export const LIMIT = 45;
export const BRANCHES = 4;
export const TARGET = 12;
export const POINTS = 100;
export const CHANCES = 3;
export const READY = 3;
export const OVERLOAD = 5;

export const branchX = (index) => 93 + index * 138;

export function branchAt(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || y < 113 || y > 407) return -1;
  for (let index = 0; index < BRANCHES; index++) {
    if (Math.abs(x - branchX(index)) <= 61) return index;
  }
  return -1;
}

export function makeBranches(seed = 0) {
  const random = rng(seed);
  const first = Math.floor(random() * BRANCHES);
  return Array.from({ length: BRANCHES }, (_, index) => ({
    snow: 0,
    next: 0.3 + ((index + BRANCHES - first) % BRANCHES) * 0.29,
    interval: 1.34 + random() * 0.21,
  }));
}

export function snowInterval(branch, cleared) {
  return branch.interval - Math.min(2, Math.floor(cleared / 4)) * 0.16;
}
