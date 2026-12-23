export const DRAGONFLY_RIPPLES = Object.freeze({
  total: 20,
  perStage: 7,
  score: 60,
  lives: 3,
  limit: 70,
  startRadius: 20,
  rest: 0.38,
  speeds: Object.freeze([64, 77, 90]),
  tolerances: Object.freeze([15, 13, 11]),
});

export const PAD_POINTS = Object.freeze([
  Object.freeze({ x: 190, y: 176 }),
  Object.freeze({ x: 302, y: 146 }),
  Object.freeze({ x: 414, y: 184 }),
  Object.freeze({ x: 408, y: 304 }),
  Object.freeze({ x: 296, y: 330 }),
  Object.freeze({ x: 184, y: 294 }),
]);

const mix = (value) => {
  let x = value >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
};

export const stageFor = (jumps) =>
  Math.min(
    DRAGONFLY_RIPPLES.speeds.length - 1,
    Math.floor(Math.max(0, jumps) / DRAGONFLY_RIPPLES.perStage),
  );

export const tapQuality = (radius, target, tolerance) => {
  if (![radius, target, tolerance].every(Number.isFinite) || tolerance <= 0) return 'miss';
  const distance = Math.abs(radius - target);
  if (distance <= tolerance * 0.35) return 'perfect';
  if (distance <= tolerance) return 'good';
  return 'miss';
};

export function generateCourse(seed = 0) {
  const base = mix((Number(seed) || 0) ^ 0xd2a90f1);
  let pad = base % PAD_POINTS.length;
  return Array.from({ length: DRAGONFLY_RIPPLES.total }, (_, index) => {
    const value = mix(base + Math.imul(index + 1, 0x9e3779b1));
    const current = pad;
    pad = (pad + 1 + ((value >>> 7) % (PAD_POINTS.length - 1))) % PAD_POINTS.length;
    return {
      pad: current,
      nextPad: pad,
      target: 74 + ((value >>> 17) % 43),
      sparkle: (value >>> 27) % 4,
    };
  });
}
