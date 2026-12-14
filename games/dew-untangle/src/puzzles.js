import { rng } from '@playground/game-sdk';

export const DEW_UNTANGLE = Object.freeze({
  rounds: 3,
  score: 400,
  limit: 150,
  transition: 0.65,
  radius: 25,
  keyboardStep: 14,
});

const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

export function segmentsCross(a, b, c, d) {
  if (![a, b, c, d].every((point) => Number.isFinite(point?.x) && Number.isFinite(point?.y)))
    return false;
  const abC = cross(a, b, c);
  const abD = cross(a, b, d);
  const cdA = cross(c, d, a);
  const cdB = cross(c, d, b);
  return abC * abD < -1e-7 && cdA * cdB < -1e-7;
}

export function crossingEdges(nodes, edges) {
  const crossed = new Set();
  for (let left = 0; left < edges.length; left++) {
    const [a, b] = edges[left];
    for (let right = left + 1; right < edges.length; right++) {
      const [c, d] = edges[right];
      if (a === c || a === d || b === c || b === d) continue;
      if (segmentsCross(nodes[a], nodes[b], nodes[c], nodes[d])) {
        crossed.add(left);
        crossed.add(right);
      }
    }
  }
  return crossed;
}

export const crossingCount = (nodes, edges) => crossingEdges(nodes, edges).size;

const circlePoints = (outer, radius) => [
  { x: 300, y: 228 },
  ...Array.from({ length: outer }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / outer;
    return { x: 300 + Math.cos(angle) * radius, y: 228 + Math.sin(angle) * radius };
  }),
];

const shuffle = (values, random) => {
  const next = [...values];
  for (let index = next.length - 1; index > 0; index--) {
    const target = Math.floor(random() * (index + 1));
    [next[index], next[target]] = [next[target], next[index]];
  }
  return next;
};

export function generatePuzzles(seed) {
  const random = rng(`${seed}:dew-untangle:v1`);
  return [5, 6, 7].map((outer, round) => {
    const solution = circlePoints(outer, 137);
    const edges = [];
    for (let index = 0; index < outer; index++) {
      const node = index + 1;
      edges.push([node, ((index + 1) % outer) + 1], [0, node]);
    }
    const starts = circlePoints(outer, 102).slice(1);
    let nodes;
    let attempts = 0;
    do {
      const order = shuffle(
        Array.from({ length: outer }, (_, index) => index),
        random,
      );
      nodes = [
        { x: 112 + round * 25, y: 102 + round * 18 },
        ...order.map((index) => ({
          x: starts[index].x + Math.round((random() - 0.5) * 16),
          y: starts[index].y + Math.round((random() - 0.5) * 16),
        })),
      ];
      attempts++;
    } while (crossingCount(nodes, edges) < 3 + round && attempts < 80);
    return { round, nodes, solution, edges };
  });
}

export function nodeAt(nodes, point, radius = DEW_UNTANGLE.radius + 8) {
  if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return -1;
  let best = -1;
  let distance = radius;
  nodes.forEach((node, index) => {
    const current = Math.hypot(node.x - point.x, node.y - point.y);
    if (current <= distance) {
      best = index;
      distance = current;
    }
  });
  return best;
}

export function clampNode(point) {
  if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return null;
  return {
    x: Math.max(48, Math.min(552, point.x)),
    y: Math.max(82, Math.min(374, point.y)),
  };
}
