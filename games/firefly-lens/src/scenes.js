import { rng } from '@playground/game-sdk';

export const FIREFLY_LENS = Object.freeze({
  total: 8,
  score: 150,
  lives: 3,
  limit: 75,
  focusNeeded: 0.6,
  focusRadius: 48,
  lensRadius: 58,
  speed: 190,
  shutter: { x: 300, y: 442 },
});

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function generateScenes(seed) {
  const random = rng(`${seed}:firefly-lens:v1`);
  const scenes = [];
  for (let index = 0; index < FIREFLY_LENS.total; index++) {
    let target;
    do {
      target = {
        x: 105 + Math.floor(random() * 391),
        y: 112 + Math.floor(random() * 213),
      };
    } while (scenes.length && distance(target, scenes.at(-1).target) < 118);
    const decoys = [];
    while (decoys.length < 3) {
      const point = {
        x: 82 + Math.floor(random() * 437),
        y: 96 + Math.floor(random() * 247),
        phase: random() * Math.PI * 2,
      };
      if (distance(point, target) > 92 && decoys.every((other) => distance(point, other) > 62))
        decoys.push(point);
    }
    scenes.push({
      index,
      target,
      decoys,
      phase: random() * Math.PI * 2,
      flower: Math.floor(random() * 4),
    });
  }
  return scenes;
}

export function targetPoint(scene, elapsed) {
  if (!scene || !Number.isFinite(elapsed)) return null;
  return {
    x: scene.target.x + Math.cos(elapsed * 1.35 + scene.phase) * 17,
    y: scene.target.y + Math.sin(elapsed * 1.7 + scene.phase) * 13,
  };
}

export function lensPoint(point) {
  if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return null;
  if (point.x < 48 || point.x > 552 || point.y < 72 || point.y > 372) return null;
  return { x: point.x, y: point.y };
}

export function isShutterPoint(point) {
  if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return false;
  return Math.hypot(point.x - FIREFLY_LENS.shutter.x, point.y - FIREFLY_LENS.shutter.y) <= 56;
}
