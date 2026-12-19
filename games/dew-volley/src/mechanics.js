export const DEW_VOLLEY = Object.freeze({
  total: 12,
  perStage: 4,
  score: 100,
  lives: 3,
  limit: 60,
  rest: 0.24,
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
  Math.min(2, Math.floor(Math.max(0, cleared) / DEW_VOLLEY.perStage));

export function generateRallies(seed = 0) {
  const base = mix((Number(seed) || 0) ^ 0xd3a71e);
  const firstSide = base & 1 ? 'left' : 'right';
  return Array.from({ length: DEW_VOLLEY.total }, (_, index) => {
    const value = mix(base + Math.imul(index + 1, 0x9e3779b1));
    const stage = stageFor(index);
    return {
      side: (index + (firstSide === 'right' ? 1 : 0)) % 2 === 0 ? 'left' : 'right',
      flight: 1.18 + ((value >>> 5) % 25) / 100 - stage * 0.12,
      window: 0.58 - stage * 0.08 + ((value >>> 18) % 5) / 100,
      height: 128 + ((value >>> 23) % 47),
    };
  });
}
