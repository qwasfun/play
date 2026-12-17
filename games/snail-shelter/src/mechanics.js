export const SNAIL_SHELTER = Object.freeze({
  total: 12,
  perStage: 4,
  score: 100,
  lives: 3,
  limit: 60,
  rest: 0.32,
});

const mix = (value) => {
  let x = value >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
};

export const stageFor = (cleared) =>
  Math.min(2, Math.floor(Math.max(0, cleared) / SNAIL_SHELTER.perStage));

export function generateCourse(seed = 0) {
  const base = mix((Number(seed) || 0) ^ 0x51a17e1);
  return Array.from({ length: SNAIL_SHELTER.total }, (_, index) => {
    const value = mix(base + Math.imul(index + 1, 0x9e3779b1));
    const stage = stageFor(index);
    return {
      kind: value & 1 ? 'dew' : 'shadow',
      approach: 1.1 + ((value >>> 4) % 36) / 100 - stage * 0.08,
      warning: 0.72 - stage * 0.09 + ((value >>> 12) % 7) / 100,
      danger: 0.38 + ((value >>> 20) % 11) / 100,
    };
  });
}
