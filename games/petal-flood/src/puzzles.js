import { rng } from '@playground/game-sdk';

export const PETAL_FLOOD = Object.freeze({
  rows: 5,
  columns: 5,
  colors: 4,
  rounds: 3,
  score: 400,
  limit: 150,
  transition: 0.55,
  cell: 57,
  gap: 5,
  originX: 147,
  originY: 79,
  paletteY: 412,
  paletteX: [132, 244, 356, 468],
});

const neighbors = (index) => {
  const row = Math.floor(index / PETAL_FLOOD.columns);
  const column = index % PETAL_FLOOD.columns;
  const result = [];
  if (row > 0) result.push(index - PETAL_FLOOD.columns);
  if (row < PETAL_FLOOD.rows - 1) result.push(index + PETAL_FLOOD.columns);
  if (column > 0) result.push(index - 1);
  if (column < PETAL_FLOOD.columns - 1) result.push(index + 1);
  return result;
};

const shuffled = (values, random) => {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
};

export function connectedRegion(board) {
  const color = board[0];
  const region = new Set([0]);
  const queue = [0];
  while (queue.length) {
    const index = queue.shift();
    for (const next of neighbors(index)) {
      if (region.has(next) || board[next] !== color) continue;
      region.add(next);
      queue.push(next);
    }
  }
  return region;
}

export function floodBoard(board, color) {
  if (!Array.isArray(board) || board.length !== PETAL_FLOOD.rows * PETAL_FLOOD.columns)
    return board;
  if (!Number.isInteger(color) || color < 0 || color >= PETAL_FLOOD.colors) return board;
  if (color === board[0]) return [...board];
  const result = [...board];
  for (const index of connectedRegion(board)) result[index] = color;
  return result;
}

export const isFlooded = (board) => board.every((color) => color === board[0]);

export function cellPoint(index) {
  const row = Math.floor(index / PETAL_FLOOD.columns);
  const column = index % PETAL_FLOOD.columns;
  return {
    x: PETAL_FLOOD.originX + column * (PETAL_FLOOD.cell + PETAL_FLOOD.gap) + PETAL_FLOOD.cell / 2,
    y: PETAL_FLOOD.originY + row * (PETAL_FLOOD.cell + PETAL_FLOOD.gap) + PETAL_FLOOD.cell / 2,
  };
}

export function palettePoint(color) {
  return { x: PETAL_FLOOD.paletteX[color], y: PETAL_FLOOD.paletteY };
}

function makePuzzle(random, round) {
  const length = 5 + round;
  const start = Math.floor(random() * PETAL_FLOOD.colors);
  const sequence = [
    ...shuffled(
      [0, 1, 2, 3].filter((color) => color !== start),
      random,
    ),
    start,
  ];
  while (sequence.length < length) {
    const choices = [0, 1, 2, 3].filter((color) => color !== sequence.at(-1));
    sequence.push(choices[Math.floor(random() * choices.length)]);
  }

  const order = [0];
  const captured = new Set(order);
  const frontier = new Set(neighbors(0));
  while (order.length < PETAL_FLOOD.rows * PETAL_FLOOD.columns) {
    const choices = [...frontier];
    const index = choices[Math.floor(random() * choices.length)];
    frontier.delete(index);
    captured.add(index);
    order.push(index);
    for (const next of neighbors(index)) if (!captured.has(next)) frontier.add(next);
  }

  const board = Array(PETAL_FLOOD.rows * PETAL_FLOOD.columns).fill(start);
  for (let position = 1; position < order.length; position++) {
    const step = Math.min(length - 1, Math.floor(((position - 1) * length) / (order.length - 1)));
    board[order[position]] = sequence[step];
  }
  return { board, solution: sequence, maxMoves: length + 2 };
}

export function generatePuzzles(seed) {
  const random = rng(`${seed}:petal-flood:v1`);
  return Array.from({ length: PETAL_FLOOD.rounds }, (_, round) => makePuzzle(random, round));
}
