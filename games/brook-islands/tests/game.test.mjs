import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeMarks,
  BROOK_ISLANDS,
  cellPoint,
  clueAt,
  countSolutions,
  createGame,
  generateRounds,
  isWater,
  validWaterMask,
} from '../src/index.js';
import { rules } from '../src/rules.js';

function moveCursor(game, from, to) {
  let row = Math.floor(from / 4);
  let column = from % 4;
  const targetRow = Math.floor(to / 4);
  const targetColumn = to % 4;
  while (row < targetRow) (game.input('key-down', { key: 'ArrowDown' }), row++);
  while (row > targetRow) (game.input('key-down', { key: 'ArrowUp' }), row--);
  while (column < targetColumn) (game.input('key-down', { key: 'ArrowRight' }), column++);
  while (column > targetColumn) (game.input('key-down', { key: 'ArrowLeft' }), column--);
}

function solveRound(game, keyboard = false) {
  const puzzle = game.getState().puzzle;
  let cursor = game.getState().cursor;
  for (let index = 0; index < 16; index++) {
    if (clueAt(puzzle, index)) continue;
    const cycles = isWater(puzzle, index) ? 1 : 2;
    if (keyboard) {
      moveCursor(game, cursor, index);
      cursor = index;
      for (let count = 0; count < cycles; count++) game.input('key-down', { key: ' ' });
    } else {
      const point = cellPoint(index);
      for (let count = 0; count < cycles; count++) game.input('primary-down', point);
    }
  }
}

test('seeded brook puzzles are deterministic, varied, valid and uniquely solvable', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 200; seed++) {
    const rounds = generateRounds(seed);
    assert.deepEqual(rounds, generateRounds(seed));
    assert.equal(rounds.length, BROOK_ISLANDS.rounds);
    assert.equal(new Set(rounds.map(({ waterMask }) => waterMask)).size, 3);
    for (const puzzle of rounds) {
      assert.equal(validWaterMask(puzzle, puzzle.waterMask), true);
      assert.ok(puzzle.clues.length >= 3 && puzzle.clues.length <= 4);
      assert.equal(new Set(puzzle.clues.map(({ index }) => index)).size, puzzle.clues.length);
      signatures.add(`${puzzle.waterMask}:${puzzle.clues.map(({ index }) => index).join(',')}`);
    }
  }
  assert.ok(signatures.size >= 20);
  for (let seed = 0; seed < 8; seed++)
    for (const puzzle of generateRounds(seed)) assert.equal(countSolutions(puzzle), 1);
});

test('real pointer and keyboard marks solve three gardens and finish once', () => {
  const results = [];
  const game = createGame({ seed: 42, onFinish: (result) => results.push(result) });
  solveRound(game, true);
  assert.equal(game.getState().score, 400);
  game.update(BROOK_ISLANDS.transition);
  solveRound(game, false);
  assert.equal(game.getState().score, 800);
  game.update(BROOK_ISLANDS.transition);
  solveRound(game, true);
  assert.equal(results.length, 1);
  assert.equal(results[0].score, 1200);
  assert.equal(results[0].puzzles, 3);
  assert.equal(results[0].won, true);
  assert.ok(results[0].moves >= 30);
  assert.deepEqual(rules.validate(results[0]), []);
  const end = game.getState();
  game.input('key-down', { key: ' ' });
  game.update(999);
  assert.deepEqual(game.getState(), end);
});

test('marks cycle through water, flower and unknown while undo restores a copy', () => {
  const game = createGame({ seed: 7 });
  const puzzle = game.getState().puzzle;
  const index = Array.from({ length: 16 }, (_, value) => value).find(
    (value) => !clueAt(puzzle, value),
  );
  const point = cellPoint(index);
  game.input('primary-down', point);
  assert.equal(game.getState().marks[index], 1);
  game.input('primary-down', point);
  assert.equal(game.getState().marks[index], 2);
  game.input('undo');
  assert.equal(game.getState().marks[index], 1);
  game.input('key-down', { key: 'z' });
  assert.equal(game.getState().marks[index], 0);
  assert.equal(game.getState().moves, 2);
  game.input('primary-down', { x: -1, y: 20 });
  game.input('primary-down', { x: NaN, y: 20 });
  game.input('key-down', { key: ' ', repeat: true });
  assert.equal(game.getState().moves, 2);
});

test('keyboard navigation is bounded and number flowers stay fixed', () => {
  const game = createGame({ seed: 12 });
  for (let count = 0; count < 8; count++) {
    game.input('key-down', { key: 'ArrowUp' });
    game.input('key-down', { key: 'ArrowLeft' });
  }
  assert.equal(game.getState().cursor, 0);
  const clue = game.getState().puzzle.clues[0].index;
  moveCursor(game, 0, clue);
  game.input('key-down', { key: 'Enter' });
  assert.equal(game.getState().marks[clue], 2);
  assert.equal(game.getState().moves, 0);
  assert.match(game.getState().hint, /数字花牌/);
});

test('analysis reports unfinished, square pools, disconnected water and island errors', () => {
  const puzzle = generateRounds(1)[0];
  const start = Array(16).fill(0);
  for (const clue of puzzle.clues) start[clue.index] = 2;
  assert.match(analyzeMarks(puzzle, start).issue, /没有决定/);
  const square = Array(16).fill(2);
  for (const index of [0, 1, 4, 5]) square[index] = 1;
  for (const clue of puzzle.clues) square[clue.index] = 2;
  const squareAnalysis = analyzeMarks(puzzle, square);
  assert.equal(squareAnalysis.complete, true);
  assert.ok(/2×2|溪水|花岛/.test(squareAnalysis.issue));
  const solved = Array.from({ length: 16 }, (_, index) => (isWater(puzzle, index) ? 1 : 2));
  assert.deepEqual(analyzeMarks(puzzle, solved), {
    complete: true,
    correct: true,
    issue: '花岛与溪水都刚刚好',
  });
});

test('timeout produces one honest partial result', () => {
  const results = [];
  const game = createGame({ seed: 3, onFinish: (result) => results.push(result) });
  solveRound(game);
  game.update(BROOK_ISLANDS.transition);
  game.update(BROOK_ISLANDS.limit);
  assert.equal(results.length, 1);
  assert.equal(results[0].score, 400);
  assert.equal(results[0].puzzles, 1);
  assert.equal(results[0].won, false);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('invalid time, state copies and destroy remain isolated', () => {
  const results = [];
  const game = createGame({ seed: 9, onFinish: (result) => results.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  const snapshot = game.getState();
  snapshot.marks[0] = 99;
  snapshot.puzzle.clues[0].size = 99;
  snapshot.history.push([]);
  assert.notEqual(game.getState().marks[0], 99);
  assert.notEqual(game.getState().puzzle.clues[0].size, 99);
  assert.equal(game.getState().history.length, 0);
  game.destroy();
  game.update(999);
  assert.equal(results.length, 0);
});

test('ranked rules reject forged score, counters and early losses', () => {
  const good = { score: 1200, elapsed: 88, won: true, puzzles: 3, moves: 61 };
  const partial = { score: 400, elapsed: 180, won: false, puzzles: 1, moves: 22 };
  assert.deepEqual(rules.validate(good), []);
  assert.deepEqual(rules.validate(partial), []);
  for (const bad of [
    { ...good, score: 800 },
    { ...good, puzzles: 2 },
    { ...good, moves: 20 },
    { ...good, won: false },
    { ...partial, elapsed: 40 },
    { ...partial, score: 800 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'drop' }), good);
});
