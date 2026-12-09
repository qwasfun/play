import { rng } from '@playground/game-sdk';

export const BUBBLE_BREATH = Object.freeze({
  rounds: 8,
  score: 150,
  limit: 75,
  lives: 3,
  startRadius: 16,
  inflateRate: 34,
  bandHalf: 4,
  popRadius: 61,
  startX: 300,
  startY: 388,
  gateY: 118,
  steerSpeed: 150,
  tapNudge: 22,
  transition: 0.48,
  slots: [140, 300, 460],
});

export function generateCourse(seed) {
  const random = rng(`${seed}:bubble-breath:v1`);
  let previous = -1;
  return Array.from({ length: BUBBLE_BREATH.rounds }, (_, index) => {
    let lane = Math.floor(random() * BUBBLE_BREATH.slots.length);
    if (lane === previous) lane = (lane + 1 + Math.floor(random() * 2)) % 3;
    previous = lane;
    return {
      targetRadius: Number((29 + random() * 19).toFixed(3)),
      lane,
      riseSpeed: Number((115 + random() * 18 + index * 1.2).toFixed(3)),
      wind: Number((-10 + random() * 20).toFixed(3)),
      palette: Math.floor(random() * 4),
    };
  });
}

export function inSizeBand(radius, entry) {
  return (
    Number.isFinite(radius) &&
    radius >= entry.targetRadius - BUBBLE_BREATH.bandHalf - 1e-9 &&
    radius <= entry.targetRadius + BUBBLE_BREATH.bandHalf + 1e-9
  );
}

export function inflateDuration(entry) {
  return (entry.targetRadius - BUBBLE_BREATH.startRadius) / BUBBLE_BREATH.inflateRate;
}

export function flightDuration(entry) {
  return (BUBBLE_BREATH.startY - BUBBLE_BREATH.gateY) / entry.riseSpeed;
}

export function targetX(entry) {
  return BUBBLE_BREATH.slots[entry.lane];
}
