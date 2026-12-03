import { rng } from '@playground/game-sdk';

export const PANCAKE_FLIP = Object.freeze({
  rounds: 8,
  score: 150,
  limit: 75,
  zoneHalf: 0.09,
  transition: 0.5,
  slots: [150, 300, 450],
});

export function generateCourse(seed) {
  const random = rng(`${seed}:pancake-flip:v1`);
  let previous = -1;
  return Array.from({ length: PANCAKE_FLIP.rounds }, (_, index) => {
    let slot = Math.floor(random() * 3);
    if (slot === previous) slot = (slot + 1 + Math.floor(random() * 2)) % 3;
    previous = slot;
    return {
      center: Number((0.44 + random() * 0.28).toFixed(3)),
      rate: Number((0.66 + random() * 0.22 + Math.min(index, 6) * 0.008).toFixed(3)),
      slot,
      flight: Number((0.84 + random() * 0.16 - Math.min(index, 6) * 0.008).toFixed(3)),
    };
  });
}

export function inGoldenZone(power, entry) {
  return (
    Number.isFinite(power) &&
    power >= entry.center - PANCAKE_FLIP.zoneHalf - 1e-9 &&
    power <= entry.center + PANCAKE_FLIP.zoneHalf + 1e-9
  );
}

export function panPoint(slot) {
  return { x: PANCAKE_FLIP.slots[slot], y: 420 };
}
