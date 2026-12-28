import { rng } from '@playground/game-sdk';

export const BOARDS = 3;
export const LIMIT = 160;
export const POINTS = 400;
export const REST = 0.48;
const SIZES = [
  [3, 2, 3],
  [3, 3, 5],
  [4, 3, 8],
];

function shuffle(values, random) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

export function countDrops(size, edges, flow) {
  const counts = Array(size).fill(0);
  for (const [i, edge] of edges.entries()) counts[flow[i] ? edge.b : edge.a]++;
  return counts;
}

export function makeTrays(seed = 0) {
  const random = rng(seed);
  return SIZES.map(([cols, rows, changes]) => {
    const size = cols * rows;
    const order = shuffle(
      Array.from({ length: size }, (_, i) => i),
      random,
    );
    const edges = [];
    for (let a = 0; a < size; a++) {
      if (a % cols < cols - 1) edges.push({ a, b: a + 1 });
      if (a + cols < size) edges.push({ a, b: a + cols });
    }
    const answer = edges.map(({ a, b }) => order[a] < order[b]);
    const target = countDrops(size, edges, answer);
    const flow = [...answer];
    const flipped = shuffle(
      edges.map((_, i) => i),
      random,
    ).slice(0, changes);
    for (const index of flipped) flow[index] = !flow[index];
    return { cols, rows, size, edges, answer, target, flow };
  });
}

export function cupPoint(tray, index) {
  return {
    x: 300 + ((index % tray.cols) - (tray.cols - 1) / 2) * 123,
    y: 232 + (Math.floor(index / tray.cols) - (tray.rows - 1) / 2) * 112,
  };
}

export function edgePoint(tray, index) {
  const { a, b } = tray.edges[index];
  const from = cupPoint(tray, a);
  const to = cupPoint(tray, b);
  return { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, across: a + 1 === b };
}

export function edgeAt(tray, x, y) {
  return tray.edges.findIndex((_, index) => {
    const p = edgePoint(tray, index);
    return Math.abs(x - p.x) <= (p.across ? 34 : 23) && Math.abs(y - p.y) <= (p.across ? 23 : 30);
  });
}
