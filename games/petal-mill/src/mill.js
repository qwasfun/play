import { rng } from '@playground/game-sdk';

export const PETAL_MILL = Object.freeze({
  rounds: 3,
  quarterTurns: 12,
  roundScore: 400,
  limit: 90,
  transition: 0.7,
  centerX: 300,
  centerY: 242,
  radius: 112,
  ringInner: 70,
  ringOuter: 150,
});

const PALETTES = [
  ['#d99a78', '#f0c96d'],
  ['#82a88e', '#e8b75f'],
  ['#8e9fc0', '#e7a783'],
  ['#be8ca4', '#e9c36e'],
];

export function normalizeQuadrant(value) {
  return ((value % 4) + 4) % 4;
}

export function nextQuadrant(quadrant, direction) {
  return normalizeQuadrant(quadrant + (direction < 0 ? -1 : 1));
}

export function millPoint(quadrant, radius = PETAL_MILL.radius) {
  const angle = -Math.PI / 2 + normalizeQuadrant(quadrant) * (Math.PI / 2);
  return {
    x: PETAL_MILL.centerX + Math.cos(angle) * radius,
    y: PETAL_MILL.centerY + Math.sin(angle) * radius,
  };
}

export function quadrantAt(point) {
  if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return null;
  const dx = point.x - PETAL_MILL.centerX;
  const dy = point.y - PETAL_MILL.centerY;
  const distance = Math.hypot(dx, dy);
  if (distance < PETAL_MILL.ringInner || distance > PETAL_MILL.ringOuter) return null;
  const turns = (Math.atan2(dy, dx) + Math.PI / 2) / (Math.PI / 2);
  return normalizeQuadrant(Math.round(turns));
}

export function generateRounds(seed) {
  const random = rng(`${seed}:petal-mill:v1`);
  let direction = random() < 0.5 ? 1 : -1;
  let previous = -1;
  return Array.from({ length: PETAL_MILL.rounds }, (_, index) => {
    let palette = Math.floor(random() * PALETTES.length);
    if (palette === previous) palette = (palette + 1 + Math.floor(random() * 3)) % PALETTES.length;
    previous = palette;
    if (index) direction *= -1;
    return {
      direction,
      palette,
      colors: [...PALETTES[palette]],
      minGap: 0.07,
      maxGap: 0.72 - index * 0.08,
    };
  });
}
