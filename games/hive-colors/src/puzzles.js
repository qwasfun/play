import { rng } from '@playground/game-sdk';

export const HIVE_COLORS = Object.freeze({
  rounds: 3,
  score: 400,
  limit: 150,
  transition: 0.62,
  size: 33,
});

const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, -1],
  [-1, 1],
];

const templates = [
  [
    [0, 0],
    [1, 0],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [0, -1],
    [1, -1],
  ],
  [
    [0, 0],
    [1, 0],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [0, -1],
    [1, -1],
    [2, 0],
    [2, -1],
    [1, -2],
  ],
  [
    [0, 0],
    [1, 0],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [0, -1],
    [1, -1],
    [2, 0],
    [2, -1],
    [1, -2],
    [-2, 0],
    [-2, 1],
    [-1, 2],
  ],
];

const key = ({ q, r }) => `${q},${r}`;

function buildEdges(cells) {
  const lookup = new Map(cells.map((cell, index) => [key(cell), index]));
  const edges = [];
  for (let index = 0; index < cells.length; index++) {
    for (const [dq, dr] of directions) {
      const neighbor = lookup.get(`${cells[index].q + dq},${cells[index].r + dr}`);
      if (neighbor > index) edges.push([index, neighbor]);
    }
  }
  return edges;
}

function shuffled(values, random) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export function countSolutions(puzzle, limit = 2) {
  const colors = Array(puzzle.cells.length).fill(-1);
  for (const index of puzzle.fixed) colors[index] = puzzle.solution[index];
  const neighbors = Array.from({ length: colors.length }, () => []);
  for (const [left, right] of puzzle.edges) {
    neighbors[left].push(right);
    neighbors[right].push(left);
  }
  let total = 0;
  function search() {
    if (total >= limit) return;
    let chosen = -1;
    let options = null;
    for (let index = 0; index < colors.length; index++) {
      if (colors[index] !== -1) continue;
      const used = new Set(
        neighbors[index].map((other) => colors[other]).filter((value) => value >= 0),
      );
      const available = [0, 1, 2].filter((color) => !used.has(color));
      if (!available.length) return;
      if (!options || available.length < options.length) {
        chosen = index;
        options = available;
      }
    }
    if (chosen === -1) {
      total++;
      return;
    }
    for (const color of options) {
      colors[chosen] = color;
      search();
      colors[chosen] = -1;
    }
  }
  search();
  return total;
}

export function validColoring(puzzle, colors) {
  return (
    Array.isArray(colors) &&
    colors.length === puzzle.cells.length &&
    colors.every((color) => Number.isInteger(color) && color >= 0 && color < 3) &&
    puzzle.fixed.every((index) => colors[index] === puzzle.solution[index]) &&
    puzzle.edges.every(([left, right]) => colors[left] !== colors[right])
  );
}

export function generatePuzzles(seed) {
  const random = rng(`${seed}:hive-colors:v1`);
  return templates.map((coordinates, round) => {
    const cells = coordinates.map(([q, r]) => ({ q, r }));
    const edges = buildEdges(cells);
    const palette = shuffled([0, 1, 2], random);
    const solution = cells.map(({ q, r }) => palette[(((q - r) % 3) + 3) % 3]);
    const candidates = shuffled(
      cells.map((_, index) => index),
      random,
    );
    const fixed = [];
    const draft = { cells, edges, solution, fixed };
    for (const index of candidates) {
      fixed.push(index);
      if (fixed.length >= 2 && countSolutions(draft) === 1) break;
    }
    const colors = solution.map((color, index) =>
      fixed.includes(index) ? color : Math.floor(random() * 3),
    );
    if (validColoring(draft, colors)) {
      const editable = cells.findIndex((_, index) => !fixed.includes(index));
      colors[editable] =
        colors[
          edges
            .find(([a, b]) => a === editable || b === editable)
            ?.find((value) => value !== editable) ?? 0
        ];
    }
    return {
      round,
      cells,
      edges,
      solution,
      fixed: [...fixed].sort((a, b) => a - b),
      colors,
    };
  });
}

export function cellPoint(puzzle, index) {
  const cell = puzzle.cells[index];
  return {
    x: 300 + HIVE_COLORS.size * Math.sqrt(3) * (cell.q + cell.r / 2),
    y: 247 + HIVE_COLORS.size * 1.5 * cell.r,
  };
}
