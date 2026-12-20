import { rng } from '@playground/game-sdk';

export const SEED_SOWING = Object.freeze({
  rounds: 3,
  score: 400,
  limit: 150,
  transition: 0.65,
  potRadius: 36,
});

const templates = [
  { pots: 5, target: 2, scramble: 5, minimum: 2, maximum: 10 },
  { pots: 6, target: 2, scramble: 7, minimum: 3, maximum: 13 },
  { pots: 7, target: 2, scramble: 9, minimum: 4, maximum: 16 },
];

const keyOf = (state) => state.join(',');

export const isBalanced = (state) =>
  Array.isArray(state) &&
  state.length > 1 &&
  state.every((value) => Number.isInteger(value) && value === state[0]);

export function sowSeeds(state, index) {
  if (!Array.isArray(state)) return [];
  const next = [...state];
  if (!Number.isInteger(index) || index < 0 || index >= next.length) return next;
  const seeds = next[index];
  if (!Number.isInteger(seeds) || seeds <= 0) return next;
  next[index] = 0;
  for (let step = 1; step <= seeds; step++) next[(index + step) % next.length]++;
  return next;
}

export function solveSowing(initial, maximum = 18) {
  if (!Array.isArray(initial) || initial.length < 2 || initial.some((value) => value < 0))
    return null;
  if (isBalanced(initial)) return [];
  const queue = [{ state: [...initial], path: [] }];
  const visited = new Set([keyOf(initial)]);
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const current = queue[cursor];
    if (current.path.length >= maximum) continue;
    for (let index = 0; index < current.state.length; index++) {
      if (current.state[index] === 0) continue;
      const state = sowSeeds(current.state, index);
      const key = keyOf(state);
      if (visited.has(key)) continue;
      const path = [...current.path, index];
      if (isBalanced(state)) return path;
      visited.add(key);
      queue.push({ state, path });
    }
  }
  return null;
}

function potPoints(count) {
  const radius = count === 5 ? 132 : 145;
  return Array.from({ length: count }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / count;
    return {
      x: 300 + Math.cos(angle) * radius,
      y: 244 + Math.sin(angle) * radius,
    };
  });
}

function buildPuzzle(random, template, round) {
  const solved = Array(template.pots).fill(template.target);
  for (let attempt = 0; attempt < 240; attempt++) {
    let state = [...solved];
    let previous = -1;
    for (let move = 0; move < template.scramble; move++) {
      const available = state
        .map((seeds, index) => ({ seeds, index }))
        .filter(({ seeds, index }) => seeds > 0 && index !== previous);
      const selected = available[Math.floor(random() * available.length)].index;
      state = sowSeeds(state, selected);
      previous = selected;
    }
    const solution = solveSowing(state, template.maximum);
    if (solution && solution.length >= template.minimum)
      return {
        round,
        target: template.target,
        state,
        solution,
        points: potPoints(template.pots),
      };
  }
  throw Error(`无法生成第 ${round + 1} 组花籽匀盘`);
}

export function generatePuzzles(seed = 0) {
  const random = rng(`${seed}:seed-sowing:v1`);
  return templates.map((template, round) => buildPuzzle(random, template, round));
}

export function potAt(puzzle, point) {
  if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return -1;
  let closest = -1;
  let distance = SEED_SOWING.potRadius ** 2;
  puzzle.points.forEach((center, index) => {
    const next = (center.x - point.x) ** 2 + (center.y - point.y) ** 2;
    if (next <= distance) {
      closest = index;
      distance = next;
    }
  });
  return closest;
}
