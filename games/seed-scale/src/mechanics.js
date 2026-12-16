export const SEED_SCALE = Object.freeze({
  sizes: [4, 6, 8],
  rounds: 3,
  weighsPerRound: 2,
  score: 400,
  limit: 150,
  transition: 0.8,
  bagRadius: 25,
});

const hashSeed = (seed) => {
  const text = String(seed ?? 0);
  let value = 2166136261;
  for (let index = 0; index < text.length; index++) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
};

const random = (state) => {
  let next = (state + 0x6d2b79f5) >>> 0;
  let value = next;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return { state: next, value: ((value ^ (value >>> 14)) >>> 0) / 4294967296 };
};

export function generateRounds(seed) {
  let state = hashSeed(seed);
  return SEED_SCALE.sizes.map((count, index) => {
    const sample = random(state);
    state = sample.state;
    return { count, heavy: Math.floor(sample.value * count), round: index + 1 };
  });
}

export function weighBags(round, zones) {
  if (!round || !Array.isArray(zones) || zones.length !== round.count) return 'invalid';
  const left = [];
  const right = [];
  zones.forEach((zone, index) => {
    if (zone === 'left') left.push(index);
    if (zone === 'right') right.push(index);
  });
  if (!left.length || left.length !== right.length) return 'invalid';
  if (left.includes(round.heavy)) return 'left';
  if (right.includes(round.heavy)) return 'right';
  return 'balanced';
}

export function bagLayout(count, zones = []) {
  const positions = Array.from({ length: count }, () => ({ x: 0, y: 0 }));
  const shelf = [];
  const left = [];
  const right = [];
  for (let index = 0; index < count; index++) {
    const zone = zones[index];
    (zone === 'left' ? left : zone === 'right' ? right : shelf).push(index);
  }
  shelf.forEach((index, order) => {
    positions[index] = {
      x: 54 + (order * 492) / Math.max(1, shelf.length - 1),
      y: shelf.length === 1 ? 112 : 108,
    };
  });
  const onPan = (indices, center) => {
    indices.forEach((index, order) => {
      const columns = Math.min(4, indices.length);
      positions[index] = {
        x: center + ((order % columns) - (columns - 1) / 2) * 31,
        y: 268 - Math.floor(order / 4) * 43,
      };
    });
  };
  onPan(left, 168);
  onPan(right, 432);
  return positions;
}

export function bagAt(positions, point) {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return -1;
  let closest = -1;
  let distance = SEED_SCALE.bagRadius ** 2;
  positions.forEach((position, index) => {
    const next = (position.x - point.x) ** 2 + (position.y - point.y) ** 2;
    if (next <= distance) {
      closest = index;
      distance = next;
    }
  });
  return closest;
}

export const inRect = (point, rect) =>
  Boolean(
    point &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height,
  );
