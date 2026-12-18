import { rng } from '@playground/game-sdk';

export const PETAL_SYNC = Object.freeze({
  rounds: 3,
  score: 400,
  limit: 150,
  transition: 0.7,
  radius: 45,
});

const templates = [
  {
    points: [
      { x: 180, y: 244 },
      { x: 300, y: 244 },
      { x: 420, y: 244 },
    ],
    edges: [
      [0, 1],
      [1, 2],
    ],
    scrambles: 4,
  },
  {
    points: [
      { x: 300, y: 132 },
      { x: 190, y: 244 },
      { x: 410, y: 244 },
      { x: 300, y: 356 },
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 3],
    ],
    scrambles: 5,
  },
  {
    points: [
      { x: 300, y: 244 },
      { x: 300, y: 116 },
      { x: 428, y: 244 },
      { x: 300, y: 372 },
      { x: 172, y: 244 },
    ],
    edges: [
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 1],
    ],
    scrambles: 6,
  },
];

const copyTemplate = (template, round) => ({
  round,
  points: template.points.map((point) => ({ ...point })),
  edges: template.edges.map((edge) => [...edge]),
});

export function neighborsOf(puzzle, index) {
  const neighbors = [];
  for (const [left, right] of puzzle.edges) {
    if (left === index) neighbors.push(right);
    if (right === index) neighbors.push(left);
  }
  return neighbors;
}

export function rotateWheel(orientations, puzzle, index, direction = 1) {
  const next = [...orientations];
  if (!Number.isInteger(index) || index < 0 || index >= next.length) return next;
  const turn = direction >= 0 ? 1 : -1;
  next[index] = (next[index] + turn + 4) % 4;
  for (const neighbor of neighborsOf(puzzle, index))
    next[neighbor] = (next[neighbor] - turn + 4) % 4;
  return next;
}

export const isSolved = (orientations) =>
  Array.isArray(orientations) &&
  orientations.length > 0 &&
  orientations.every((value) => value === 0);

export function generatePuzzles(seed) {
  const random = rng(`${seed}:petal-sync:v1`);
  return templates.map((template, round) => {
    const puzzle = copyTemplate(template, round);
    const scramble = [];
    let previous = -1;
    while (scramble.length < template.scrambles) {
      const index = Math.floor(random() * puzzle.points.length);
      if (index === previous) continue;
      scramble.push(index);
      previous = index;
    }
    let orientations = Array(puzzle.points.length).fill(0);
    for (const index of scramble) orientations = rotateWheel(orientations, puzzle, index);
    if (isSolved(orientations)) {
      scramble.push(0);
      orientations = rotateWheel(orientations, puzzle, 0);
    }
    const solution = [];
    for (const index of [...scramble].reverse()) solution.push(index, index, index);
    return { ...puzzle, orientations, scramble, solution };
  });
}

export function wheelAt(puzzle, point) {
  if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return -1;
  let best = -1;
  let distance = PETAL_SYNC.radius ** 2;
  puzzle.points.forEach((center, index) => {
    const next = (center.x - point.x) ** 2 + (center.y - point.y) ** 2;
    if (next <= distance) {
      best = index;
      distance = next;
    }
  });
  return best;
}
