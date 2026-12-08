import { rng } from '@playground/game-sdk';

export const BROOK_ISLANDS = Object.freeze({
  size: 4,
  rounds: 3,
  roundScore: 400,
  limit: 180,
  transition: 0.65,
  boardX: 156,
  boardY: 78,
  cell: 72,
});

const BASE_PUZZLES = Object.freeze([
  Object.freeze({
    waterMask: 0x03e2,
    clues: Object.freeze([
      Object.freeze({ index: 4, size: 2 }),
      Object.freeze({ index: 3, size: 2 }),
      Object.freeze({ index: 13, size: 6 }),
    ]),
  }),
  Object.freeze({
    waterMask: 0x07d6,
    clues: Object.freeze([
      Object.freeze({ index: 0, size: 1 }),
      Object.freeze({ index: 3, size: 1 }),
      Object.freeze({ index: 5, size: 1 }),
      Object.freeze({ index: 13, size: 5 }),
    ]),
  }),
  Object.freeze({
    waterMask: 0x0f22,
    clues: Object.freeze([
      Object.freeze({ index: 4, size: 2 }),
      Object.freeze({ index: 6, size: 4 }),
      Object.freeze({ index: 14, size: 4 }),
    ]),
  }),
]);

const neighbors = (index) => {
  const row = Math.floor(index / BROOK_ISLANDS.size);
  const column = index % BROOK_ISLANDS.size;
  const cells = [];
  if (row > 0) cells.push(index - BROOK_ISLANDS.size);
  if (row < BROOK_ISLANDS.size - 1) cells.push(index + BROOK_ISLANDS.size);
  if (column > 0) cells.push(index - 1);
  if (column < BROOK_ISLANDS.size - 1) cells.push(index + 1);
  return cells;
};

function component(mask, water, start) {
  const queue = [start];
  const cells = new Set(queue);
  for (let cursor = 0; cursor < queue.length; cursor++) {
    for (const next of neighbors(queue[cursor])) {
      if (cells.has(next) || Boolean(mask & (1 << next)) !== water) continue;
      cells.add(next);
      queue.push(next);
    }
  }
  return cells;
}

function transformIndex(index, transform) {
  let row = Math.floor(index / BROOK_ISLANDS.size);
  let column = index % BROOK_ISLANDS.size;
  if (transform >= 4) column = BROOK_ISLANDS.size - 1 - column;
  for (let rotation = 0; rotation < transform % 4; rotation++)
    [row, column] = [column, BROOK_ISLANDS.size - 1 - row];
  return row * BROOK_ISLANDS.size + column;
}

function transformPuzzle(puzzle, transform, palette) {
  let waterMask = 0;
  for (let index = 0; index < 16; index++)
    if (puzzle.waterMask & (1 << index)) waterMask |= 1 << transformIndex(index, transform);
  return {
    waterMask,
    clues: puzzle.clues
      .map((entry) => ({ ...entry, index: transformIndex(entry.index, transform) }))
      .sort((left, right) => left.index - right.index),
    palette,
  };
}

export function generateRounds(seed) {
  const random = rng(`${seed}:brook-islands:v1`);
  const puzzles = [...BASE_PUZZLES];
  for (let index = puzzles.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [puzzles[index], puzzles[other]] = [puzzles[other], puzzles[index]];
  }
  return puzzles.map((puzzle) =>
    transformPuzzle(puzzle, Math.floor(random() * 8), Math.floor(random() * 4)),
  );
}

export const isWater = (puzzle, index) => Boolean(puzzle.waterMask & (1 << index));

export const clueAt = (puzzle, index) => puzzle.clues.find((entry) => entry.index === index);

export const cellPoint = (index) => ({
  x: BROOK_ISLANDS.boardX + ((index % BROOK_ISLANDS.size) + 0.5) * BROOK_ISLANDS.cell,
  y: BROOK_ISLANDS.boardY + (Math.floor(index / BROOK_ISLANDS.size) + 0.5) * BROOK_ISLANDS.cell,
});

export function validWaterMask(puzzle, mask) {
  for (const clue of puzzle.clues) if (mask & (1 << clue.index)) return false;
  for (let row = 0; row < BROOK_ISLANDS.size - 1; row++) {
    for (let column = 0; column < BROOK_ISLANDS.size - 1; column++) {
      const start = row * BROOK_ISLANDS.size + column;
      if ([start, start + 1, start + 4, start + 5].every((index) => mask & (1 << index)))
        return false;
    }
  }
  const waterCells = Array.from({ length: 16 }, (_, index) => index).filter(
    (index) => mask & (1 << index),
  );
  if (!waterCells.length || component(mask, true, waterCells[0]).size !== waterCells.length)
    return false;
  const visited = new Set();
  for (let index = 0; index < 16; index++) {
    if (mask & (1 << index) || visited.has(index)) continue;
    const island = component(mask, false, index);
    for (const cell of island) visited.add(cell);
    const clues = puzzle.clues.filter((entry) => island.has(entry.index));
    if (clues.length !== 1 || clues[0].size !== island.size) return false;
  }
  return true;
}

export function countSolutions(puzzle) {
  let count = 0;
  for (let mask = 0; mask < 1 << 16; mask++) if (validWaterMask(puzzle, mask)) count++;
  return count;
}

export function analyzeMarks(puzzle, marks) {
  if (!Array.isArray(marks) || marks.length !== 16)
    return { complete: false, correct: false, issue: '花圃标记不完整' };
  const unknown = marks.filter((mark, index) => !clueAt(puzzle, index) && mark === 0).length;
  if (unknown) return { complete: false, correct: false, issue: `还有 ${unknown} 格没有决定` };
  let mask = 0;
  for (let index = 0; index < marks.length; index++) if (marks[index] === 1) mask |= 1 << index;
  if (validWaterMask(puzzle, mask))
    return { complete: true, correct: true, issue: '花岛与溪水都刚刚好' };
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 3; column++) {
      const start = row * 4 + column;
      if ([start, start + 1, start + 4, start + 5].every((index) => mask & (1 << index)))
        return { complete: true, correct: false, issue: '溪水不能聚成 2×2 的方潭' };
    }
  }
  const waterCells = Array.from({ length: 16 }, (_, index) => index).filter(
    (index) => mask & (1 << index),
  );
  if (!waterCells.length || component(mask, true, waterCells[0]).size !== waterCells.length)
    return { complete: true, correct: false, issue: '所有溪水需要上下左右连成一片' };
  return { complete: true, correct: false, issue: '有花岛大小不对，或连到了另一块花牌' };
}
