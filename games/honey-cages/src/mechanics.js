import { rng } from '@playground/game-sdk';

export const HONEY_CAGES = Object.freeze({
  rounds: 3,
  score: 400,
  limit: 150,
  transition: 0.65,
  boardSize: 336,
  boardX: 132,
  boardY: 78,
});

const sizes = [3, 4, 4];

const shuffle = (values, random) => {
  const next = [...values];
  for (let index = next.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [next[index], next[other]] = [next[other], next[index]];
  }
  return next;
};

const neighbors = (index, size) => {
  const row = Math.floor(index / size);
  const column = index % size;
  return [
    row > 0 ? index - size : -1,
    row < size - 1 ? index + size : -1,
    column > 0 ? index - 1 : -1,
    column < size - 1 ? index + 1 : -1,
  ].filter((value) => value >= 0);
};

function buildSolution(size, random) {
  const rows = shuffle(
    Array.from({ length: size }, (_, index) => index),
    random,
  );
  const columns = shuffle(
    Array.from({ length: size }, (_, index) => index),
    random,
  );
  const symbols = shuffle(
    Array.from({ length: size }, (_, index) => index + 1),
    random,
  );
  return rows.flatMap((row) => columns.map((column) => symbols[(row + column) % size]));
}

function makeCage(cells, solution, random) {
  const values = cells.map((cell) => solution[cell]);
  if (cells.length === 1) return { cells, operation: '=', target: values[0] };
  if (cells.length === 2) {
    const high = Math.max(...values);
    const low = Math.min(...values);
    const choices = [
      { operation: '−', target: high - low },
      { operation: '+', target: high + low },
      { operation: '×', target: high * low },
    ];
    if (high % low === 0) choices.push({ operation: '÷', target: high / low });
    const choice = choices[Math.floor(random() * choices.length)];
    return { cells, ...choice };
  }
  const product = values.reduce((total, value) => total * value, 1);
  if (product <= 48 && random() > 0.48) return { cells, operation: '×', target: product };
  return { cells, operation: '+', target: values.reduce((total, value) => total + value, 0) };
}

function buildCages(size, solution, random, round) {
  const open = new Set(Array.from({ length: size * size }, (_, index) => index));
  const cages = [];
  while (open.size) {
    const first = [...open][0];
    open.delete(first);
    const desired = Math.min(round === 0 ? 2 : 3, random() < 0.18 ? 1 : random() < 0.7 ? 2 : 3);
    const cells = [first];
    while (cells.length < desired) {
      const edge = shuffle(
        [...new Set(cells.flatMap((cell) => neighbors(cell, size)))].filter((cell) =>
          open.has(cell),
        ),
        random,
      );
      if (!edge.length) break;
      const selected = edge[0];
      open.delete(selected);
      cells.push(selected);
    }
    cages.push(
      makeCage(
        cells.sort((a, b) => a - b),
        solution,
        random,
      ),
    );
  }
  return cages;
}

export function cageSatisfied(cage, values, complete = true) {
  if (!cage || !Array.isArray(values) || values.some((value) => !Number.isInteger(value)))
    return false;
  const filled = values.filter((value) => value > 0);
  if (!filled.length) return !complete;
  if (cage.operation === '=')
    return complete ? values[0] === cage.target : values[0] <= cage.target;
  if (cage.operation === '+') {
    const total = filled.reduce((sum, value) => sum + value, 0);
    return complete
      ? filled.length === values.length && total === cage.target
      : total <= cage.target;
  }
  if (cage.operation === '×') {
    const total = filled.reduce((product, value) => product * value, 1);
    return complete
      ? filled.length === values.length && total === cage.target
      : total <= cage.target && cage.target % total === 0;
  }
  if (!complete || filled.length < values.length) return true;
  const high = Math.max(...values);
  const low = Math.min(...values);
  if (cage.operation === '−') return high - low === cage.target;
  if (cage.operation === '÷') return low > 0 && high / low === cage.target;
  return false;
}

export function isSolved(puzzle, state) {
  if (!puzzle || !Array.isArray(state) || state.length !== puzzle.size * puzzle.size) return false;
  const required = Array.from({ length: puzzle.size }, (_, index) => index + 1).join(',');
  for (let row = 0; row < puzzle.size; row++) {
    if (
      [...state.slice(row * puzzle.size, (row + 1) * puzzle.size)]
        .sort((a, b) => a - b)
        .join(',') !== required
    )
      return false;
  }
  for (let column = 0; column < puzzle.size; column++) {
    const values = Array.from(
      { length: puzzle.size },
      (_, row) => state[row * puzzle.size + column],
    );
    if (values.sort((a, b) => a - b).join(',') !== required) return false;
  }
  return puzzle.cages.every((cage) =>
    cageSatisfied(
      cage,
      cage.cells.map((cell) => state[cell]),
    ),
  );
}

const cagePossible = (cage, state) =>
  cageSatisfied(
    cage,
    cage.cells.map((cell) => state[cell]),
    cage.cells.every((cell) => state[cell] > 0),
  );

export function countSolutions(puzzle, maximum = 2) {
  if (!puzzle?.size || !Array.isArray(puzzle.cages)) return 0;
  const state = Array(puzzle.size * puzzle.size).fill(0);
  let count = 0;
  const visit = (index) => {
    if (count >= maximum) return;
    if (index === state.length) {
      if (isSolved(puzzle, state)) count++;
      return;
    }
    const row = Math.floor(index / puzzle.size);
    const column = index % puzzle.size;
    const cage = puzzle.cages.find((entry) => entry.cells.includes(index));
    for (let value = 1; value <= puzzle.size; value++) {
      if (state.slice(row * puzzle.size, index).includes(value)) continue;
      let duplicate = false;
      for (let other = column; other < index; other += puzzle.size)
        if (state[other] === value) duplicate = true;
      if (duplicate) continue;
      state[index] = value;
      if (cagePossible(cage, state)) visit(index + 1);
      state[index] = 0;
    }
  };
  visit(0);
  return count;
}

function makePuzzle(random, size, round) {
  for (let attempt = 0; attempt < 320; attempt++) {
    const solution = buildSolution(size, random);
    const puzzle = { round, size, solution, cages: buildCages(size, solution, random, round) };
    if (countSolutions(puzzle) === 1) return puzzle;
  }
  throw Error(`无法生成第 ${round + 1} 盘蜂房算格`);
}

export function generatePuzzles(seed = 0) {
  const random = rng(`${seed}:honey-cages:v1`);
  return sizes.map((size, round) => makePuzzle(random, size, round));
}

export function cellAt(puzzle, point) {
  if (!puzzle || !Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return -1;
  const cellSize = HONEY_CAGES.boardSize / puzzle.size;
  const column = Math.floor((point.x - HONEY_CAGES.boardX) / cellSize);
  const row = Math.floor((point.y - HONEY_CAGES.boardY) / cellSize);
  if (row < 0 || row >= puzzle.size || column < 0 || column >= puzzle.size) return -1;
  return row * puzzle.size + column;
}

export const cellCenter = (puzzle, index) => {
  const cellSize = HONEY_CAGES.boardSize / puzzle.size;
  return {
    x: HONEY_CAGES.boardX + ((index % puzzle.size) + 0.5) * cellSize,
    y: HONEY_CAGES.boardY + (Math.floor(index / puzzle.size) + 0.5) * cellSize,
  };
};
