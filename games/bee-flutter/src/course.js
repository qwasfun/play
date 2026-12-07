import { rng } from '@playground/game-sdk';

export const BEE_FLUTTER = Object.freeze({
  total: 12,
  lives: 3,
  limit: 75,
  score: 100,
  beeX: 150,
  beeRadius: 14,
  gateWidth: 36,
  gateStart: 642,
  gravity: 430,
  flapSpeed: -178,
  transition: 0.55,
  resetTime: 0.72,
  ceiling: 80,
  floor: 410,
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function generateGates(seed) {
  const random = rng(`${seed}:bee-flutter:v1`);
  const gates = [];
  let center = 170 + random() * 140;
  for (let index = 0; index < BEE_FLUTTER.total; index++) {
    if (index) {
      let offset = (random() * 2 - 1) * 92;
      if (Math.abs(offset) < 34) offset = Math.sign(offset || 1) * (34 + random() * 24);
      let next = clamp(center + offset, 150, 330);
      if (Math.abs(next - center) < 30)
        next = clamp(center - Math.sign(offset) * (54 + random() * 24), 150, 330);
      center = next;
    }
    gates.push({
      index,
      center: Math.round(center),
      gap: Math.max(132, 172 - index * 3.5),
      speed: 116 + index * 2.4,
      palette: Math.floor(random() * 4),
    });
  }
  return gates;
}

export function isInsideGate(y, gate, radius = BEE_FLUTTER.beeRadius) {
  if (!Number.isFinite(y) || !gate) return false;
  const half = gate.gap / 2 - radius - 4;
  return Math.abs(y - gate.center) <= half;
}
