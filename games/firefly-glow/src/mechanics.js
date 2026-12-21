export const FIREFLY_GLOW = Object.freeze({
  rounds: 3,
  score: 400,
  limit: 75,
  transition: 0.48,
  rise: 0.92,
  fall: 0.72,
});

const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

const mix = (value) => {
  let x = value >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
};

export function generateGlowCourse(seed = 0) {
  const base = mix((Number(seed) || 0) ^ 0xf17ef1);
  return Array.from({ length: FIREFLY_GLOW.rounds }, (_, index) => {
    const value = mix(base + Math.imul(index + 1, 0x9e3779b1));
    return {
      phase: ((value & 0xffff) / 0xffff) * Math.PI * 2,
      speed: 0.46 + index * 0.08 + ((value >>> 17) % 7) / 100,
      amplitude: 0.16 + index * 0.025,
      width: 0.2 - index * 0.025,
      goal: 3.2 + index * 0.35,
    };
  });
}

export function targetWindow(entry, elapsed = 0) {
  const time = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
  const center = clamp(
    0.5 + Math.sin(entry.phase + time * entry.speed) * entry.amplitude,
    0.2,
    0.8,
  );
  return {
    center,
    low: clamp(center - entry.width / 2, 0.05, 0.95),
    high: clamp(center + entry.width / 2, 0.05, 0.95),
  };
}

export function adjustGlow(glow, holding, dt) {
  if (!Number.isFinite(dt) || dt <= 0) return clamp(Number(glow) || 0, 0, 1);
  return clamp((Number(glow) || 0) + (holding ? FIREFLY_GLOW.rise : -FIREFLY_GLOW.fall) * dt, 0, 1);
}

export const isMatched = (glow, window) => glow >= window.low && glow <= window.high;
