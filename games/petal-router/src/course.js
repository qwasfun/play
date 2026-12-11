import { rng } from '@playground/game-sdk';

export const PETAL_ROUTER = Object.freeze({
  rounds: 16,
  score: 75,
  limit: 75,
  lives: 3,
  startY: 82,
  junctionY: 322,
  transition: 0.38,
  basketX: [154, 446],
});

export function generateCourse(seed) {
  const random = rng(`${seed}:petal-router:v1`);
  let previous = -1;
  let run = 0;
  return Array.from({ length: PETAL_ROUTER.rounds }, (_, index) => {
    let side = random() < 0.5 ? 0 : 1;
    if (side === previous) run++;
    else run = 1;
    if (run > 2) {
      side = 1 - previous;
      run = 1;
    }
    previous = side;
    return {
      side,
      speed: Number((101 + index * 3.25 + random() * 12).toFixed(3)),
      sway: Number((8 + random() * 15).toFixed(3)),
      phase: Number((random() * Math.PI * 2).toFixed(5)),
      turn: random() < 0.5 ? -1 : 1,
    };
  });
}

export function travelDuration(entry) {
  return (PETAL_ROUTER.junctionY - PETAL_ROUTER.startY) / entry.speed;
}

export function petalX(entry, y) {
  const progress = Math.max(
    0,
    Math.min(1, (y - PETAL_ROUTER.startY) / (PETAL_ROUTER.junctionY - PETAL_ROUTER.startY)),
  );
  return 300 + Math.sin(entry.phase + progress * Math.PI * 2) * entry.sway;
}
