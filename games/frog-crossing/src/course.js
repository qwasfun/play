export const FROG_CROSSING = {
  crossings: 3,
  lanes: 4,
  crossingScore: 400,
  limit: 75,
  maxSplashes: 3,
  transition: 0.65,
  jumpCooldown: 0.12,
  padHalf: 50,
  padCount: 3,
  padMin: 40,
  padMax: 560,
  padSpacing: 520 / 3,
  rowYs: [337, 274, 216, 158, 100, 48],
  controlY: 435,
};

function hashSeed(seed) {
  let value = 2166136261;
  for (const character of String(seed)) {
    value ^= character.codePointAt(0);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

export function generateCrossings(seed) {
  let value = hashSeed(seed) || 1;
  return Array.from({ length: FROG_CROSSING.crossings }, (_, crossing) => ({
    lanes: Array.from({ length: FROG_CROSSING.lanes }, (_, lane) => {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      const magnitude = 20 + (value % 13) + crossing * 2;
      const direction = (lane + crossing) % 2 ? 1 : -1;
      return { speed: magnitude * direction };
    }),
  }));
}

const wrap = (value) => {
  const span = FROG_CROSSING.padMax - FROG_CROSSING.padMin;
  return ((((value - FROG_CROSSING.padMin) % span) + span) % span) + FROG_CROSSING.padMin;
};

export function padX(config, lane, pad, time) {
  return wrap(300 + pad * FROG_CROSSING.padSpacing + config.lanes[lane].speed * Math.max(0, time));
}
