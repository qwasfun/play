import { rng } from '@playground/game-sdk';

export const STOPS = 12;
export const CHANCES = 3;
export const POINTS = 100;
export const LIMIT = 75;
export const REST = 0.55;
export const START_X = 57;
export const BRAKE_PAD = { left: 164, right: 436, top: 358, bottom: 428 };

export function makeRoute(seed = 0) {
  const random = rng(seed);
  return Array.from({ length: STOPS }, (_, index) => {
    const stage = Math.floor(index / 4);
    const ice = random() < (stage + 1) / 4;
    return {
      ice,
      speed: 135 + 22 * stage + Math.floor(random() * 16),
      grip: ice ? 145 : 215,
      center: 330 + Math.floor(random() * 115),
      width: 52 - 8 * stage,
    };
  });
}

export function stoppingDistance(speed, grip) {
  return (speed * speed) / (2 * grip);
}

export function inStation(position, { center, width }) {
  return Math.abs(position - center) <= width / 2;
}
