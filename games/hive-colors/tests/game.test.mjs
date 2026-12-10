import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HIVE_COLORS,
  cellPoint,
  countSolutions,
  createGame,
  generatePuzzles,
  validColoring,
} from '../src/index.js';
import { rules } from '../src/rules.js';

const directionFor = (from, to) => {
  const dq = to.q - from.q;
  const dr = to.r - from.r;
  if (dq === 1 && dr === 0) return 'ArrowRight';
  if (dq === -1 && dr === 0) return 'ArrowLeft';
  if (dq === 0 && dr === 1) return 'ArrowDown';
  if (dq === 0 && dr === -1) return 'ArrowUp';
  if (dq === 1 && dr === -1) return ['ArrowUp', 'ArrowRight'];
  return ['ArrowDown', 'ArrowLeft'];
};

function pathBetween(puzzle, start, target) {
  const paths = [[start]];
  const seen = new Set([start]);
  while (paths.length) {
    const path = paths.shift();
    const current = path.at(-1);
    if (current === target) return path;
    for (const edge of puzzle.edges) {
      const next = edge[0] === current ? edge[1] : edge[1] === current ? edge[0] : -1;
      const from = puzzle.cells[current];
      const orthogonal =
        next >= 0 && (from.q === puzzle.cells[next].q || from.r === puzzle.cells[next].r);
      if (orthogonal && !seen.has(next)) {
        seen.add(next);
        paths.push([...path, next]);
      }
    }
  }
  throw Error('蜂巢花房不连通');
}

function moveCursor(game, puzzle, start, target) {
  const path = pathBetween(puzzle, start, target);
  for (let index = 1; index < path.length; index++) {
    const keys = directionFor(puzzle.cells[path[index - 1]], puzzle.cells[path[index]]);
    for (const key of Array.isArray(keys) ? keys : [keys]) game.input('key-down', { key });
  }
}

function solveRound(game, keyboard = false) {
  const state = game.getState();
  const puzzle = state.puzzle;
  let cursor = state.cursor;
  for (let index = 0; index < puzzle.cells.length; index++) {
    if (puzzle.fixed.includes(index)) continue;
    const cycles = (puzzle.solution[index] - game.getState().colors[index] + 3) % 3;
    if (keyboard) {
      moveCursor(game, puzzle, cursor, index);
      cursor = index;
      for (let count = 0; count < cycles; count++) game.input('key-down', { key: ' ' });
    } else {
      const point = cellPoint(puzzle, index);
      for (let count = 0; count < cycles; count++) game.input('primary-down', point);
    }
  }
}

test('seeded hives are deterministic, varied, connected and uniquely colorable', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 180; seed++) {
    const puzzles = generatePuzzles(seed);
    assert.deepEqual(puzzles, generatePuzzles(seed));
    assert.deepEqual(
      puzzles.map(({ cells }) => cells.length),
      [7, 10, 13],
    );
    for (const puzzle of puzzles) {
      assert.equal(countSolutions(puzzle), 1);
      assert.equal(validColoring(puzzle, puzzle.solution), true);
      assert.equal(validColoring(puzzle, puzzle.colors), false);
      assert.ok(puzzle.fixed.length >= 2 && puzzle.fixed.length < puzzle.cells.length);
      assert.ok(puzzle.edges.length >= puzzle.cells.length);
      signatures.add(
        `${puzzle.fixed.join(',')}:${puzzle.solution.join('')}:${puzzle.colors.join('')}`,
      );
    }
  }
  assert.ok(signatures.size > 300);
  assert.notDeepEqual(generatePuzzles(21), generatePuzzles(22));
});

test('real pointer changes solve all three hives and finish once', () => {
  const results = [];
  const game = createGame({ seed: 42, onFinish: (result) => results.push(result) });
  for (let round = 0; round < HIVE_COLORS.rounds; round++) {
    solveRound(game);
    assert.equal(game.getState().score, (round + 1) * HIVE_COLORS.score);
    if (round < HIVE_COLORS.rounds - 1) game.update(HIVE_COLORS.transition + 0.02);
  }
  assert.equal(results.length, 1);
  assert.equal(results[0].won, true);
  assert.equal(results[0].score, 1200);
  assert.equal(results[0].puzzles, 3);
  assert.deepEqual(rules.validate(results[0]), []);
  const end = game.getState();
  game.input('primary-down', { x: 300, y: 247 });
  game.update(999);
  assert.deepEqual(game.getState(), end);
});

test('keyboard navigation and color changes solve the same seeded hives', () => {
  const game = createGame({ seed: 17 });
  for (let round = 0; round < HIVE_COLORS.rounds; round++) {
    solveRound(game, true);
    if (round < HIVE_COLORS.rounds - 1) game.update(HIVE_COLORS.transition + 0.02);
  }
  assert.equal(game.getState().won, true);
  assert.equal(game.getState().score, 1200);
});

test('colors cycle, undo restores a copy and fixed flowers stay unchanged', () => {
  const game = createGame({ seed: 7 });
  const puzzle = game.getState().puzzle;
  const editable = puzzle.cells.findIndex((_, index) => !puzzle.fixed.includes(index));
  const before = game.getState().colors[editable];
  game.input('primary-down', cellPoint(puzzle, editable));
  assert.equal(game.getState().colors[editable], (before + 1) % 3);
  game.input('undo');
  assert.equal(game.getState().colors[editable], before);
  assert.equal(game.getState().moves, 1);
  const fixed = puzzle.fixed[0];
  const fixedColor = game.getState().colors[fixed];
  game.input('primary-down', cellPoint(puzzle, fixed));
  assert.equal(game.getState().colors[fixed], fixedColor);
  assert.match(game.getState().hint, /固定提示/);
});

test('invalid points, repeated keys and blocked directions remain harmless', () => {
  const game = createGame({ seed: 8 });
  for (const payload of [{}, { x: NaN, y: 20 }, { x: -1, y: 30 }, { x: 599, y: 479 }])
    game.input('primary-down', payload);
  game.input('key-down', { key: ' ', repeat: true });
  game.input('key-down', { key: 'q' });
  for (let count = 0; count < 8; count++) game.input('key-down', { key: 'ArrowUp' });
  assert.equal(game.getState().moves, 0);
  assert.ok(game.getState().cursor >= 0 && game.getState().cursor < 7);
});

test('solved transition locks input and opens the next larger hive', () => {
  const game = createGame({ seed: 19 });
  solveRound(game);
  const locked = game.getState();
  game.input('key-down', { key: ' ' });
  game.input('undo');
  assert.deepEqual(game.getState(), locked);
  game.update(HIVE_COLORS.transition + 0.02);
  assert.equal(game.getState().phase, 'play');
  assert.equal(game.getState().puzzle.cells.length, 10);
  assert.equal(game.getState().history.length, 0);
});

test('invalid time, timeout, snapshots and destroy remain isolated', () => {
  const results = [];
  const game = createGame({ seed: 3, onFinish: (result) => results.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  const snapshot = game.getState();
  snapshot.colors[0] = 99;
  snapshot.puzzle.cells[0].q = 99;
  snapshot.history.push([]);
  assert.notEqual(game.getState().colors[0], 99);
  assert.notEqual(game.getState().puzzle.cells[0].q, 99);
  assert.equal(game.getState().history.length, 0);
  game.update(999);
  assert.equal(results.length, 1);
  assert.equal(results[0].elapsed, HIVE_COLORS.limit);
  assert.deepEqual(rules.validate(results[0]), []);

  const quiet = [];
  const destroyed = createGame({ seed: 4, onFinish: (result) => quiet.push(result) });
  destroyed.destroy();
  destroyed.update(999);
  assert.equal(quiet.length, 0);
});

test('ranked rules reject forged scores, counters, wins and early losses', () => {
  const good = { score: 1200, elapsed: 72, won: true, puzzles: 3, moves: 22 };
  const partial = { score: 400, elapsed: 150, won: false, puzzles: 1, moves: 8 };
  assert.deepEqual(rules.validate(good), []);
  assert.deepEqual(rules.validate(partial), []);
  for (const bad of [
    { ...good, score: 800 },
    { ...good, puzzles: 2 },
    { ...good, moves: 2 },
    { ...good, won: false },
    { ...partial, elapsed: 40 },
    { ...partial, score: 800 },
    { ...partial, moves: 0 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'drop' }), good);
});
