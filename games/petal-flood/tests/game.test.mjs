import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PETAL_FLOOD,
  connectedRegion,
  createGame,
  floodBoard,
  generatePuzzles,
  isFlooded,
  palettePoint,
} from '../src/index.js';
import { rules } from '../src/rules.js';

function solveRound(game, keyboard = false) {
  const puzzle = game.getState().puzzle;
  for (const color of puzzle.solution) {
    if (keyboard) game.input('key-down', { key: String(color + 1), repeat: false });
    else game.input('primary-down', palettePoint(color));
    if (game.getState().phase !== 'play' || game.getState().finished) break;
  }
}

test('seeded flower rugs are deterministic, varied and solvable within every budget', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 240; seed++) {
    const puzzles = generatePuzzles(seed);
    assert.deepEqual(puzzles, generatePuzzles(seed));
    assert.equal(puzzles.length, PETAL_FLOOD.rounds);
    for (const [round, puzzle] of puzzles.entries()) {
      assert.equal(puzzle.board.length, 25);
      assert.ok(new Set(puzzle.board).size >= 3);
      assert.equal(isFlooded(puzzle.board), false);
      assert.equal(puzzle.solution.length, 5 + round);
      assert.equal(puzzle.maxMoves, puzzle.solution.length + 2);
      let board = [...puzzle.board];
      for (const color of puzzle.solution) board = floodBoard(board, color);
      assert.equal(isFlooded(board), true);
      signatures.add(`${puzzle.board.join('')}:${puzzle.solution.join('')}`);
    }
  }
  assert.ok(signatures.size > 600);
  assert.notDeepEqual(generatePuzzles(12), generatePuzzles(13));
});

test('real pointer flower dyes fill all three gardens and finish once', () => {
  const results = [];
  const game = createGame({ seed: 42, onFinish: (result) => results.push(result) });
  for (let round = 0; round < PETAL_FLOOD.rounds; round++) {
    solveRound(game);
    assert.equal(game.getState().score, (round + 1) * PETAL_FLOOD.score);
    if (round < PETAL_FLOOD.rounds - 1) game.update(PETAL_FLOOD.transition + 0.02);
  }
  assert.equal(results.length, 1);
  assert.equal(results[0].won, true);
  assert.equal(results[0].score, 1200);
  assert.equal(results[0].failed, 0);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('keyboard number choices complete the same seeded flower rugs', () => {
  const game = createGame({ seed: 17 });
  for (let round = 0; round < PETAL_FLOOD.rounds; round++) {
    solveRound(game, true);
    if (round < PETAL_FLOOD.rounds - 1) game.update(PETAL_FLOOD.transition + 0.02);
  }
  assert.equal(game.getState().won, true);
  assert.equal(game.getState().score, 1200);
});

test('selection, direct keys and undo preserve an honest move history', () => {
  const game = createGame({ seed: 7 });
  const before = game.getState();
  const color = before.puzzle.solution[0];
  game.input('key-down', { key: 'ArrowRight', repeat: false });
  assert.equal(game.getState().selected, 1);
  game.input('key-down', { key: String(color + 1), repeat: false });
  assert.equal(game.getState().moves, 1);
  assert.notDeepEqual(game.getState().board, before.board);
  game.input('undo');
  assert.deepEqual(game.getState().board, before.board);
  assert.equal(game.getState().roundMoves, 0);
  assert.equal(game.getState().moves, 1);
  assert.match(game.getState().hint, /退回/);
});

test('invalid points, current color, repeated and unrelated keys remain harmless', () => {
  const game = createGame({ seed: 8 });
  const current = game.getState().board[0];
  for (const payload of [{}, { x: NaN, y: 20 }, { x: -1, y: 30 }, { x: 300, y: 200 }])
    game.input('primary-down', payload);
  game.input('primary-down', palettePoint(current));
  game.input('key-down', { key: '2', repeat: true });
  game.input('key-down', { key: 'q', repeat: false });
  assert.equal(game.getState().moves, 0);
  assert.deepEqual(game.getState().board, game.getState().puzzle.board);
});

test('step budget can end a run while solved transitions lock input', () => {
  const losing = [];
  const game = createGame({ seed: 29, onFinish: (result) => losing.push(result) });
  while (!game.getState().finished) {
    const state = game.getState();
    const size = connectedRegion(state.board).size;
    const color = [0, 1, 2, 3].find(
      (candidate) =>
        candidate !== state.board[0] &&
        connectedRegion(floodBoard(state.board, candidate)).size === size,
    );
    game.input('key-down', { key: String((color ?? (state.board[0] + 1) % 4) + 1) });
  }
  assert.equal(losing.length, 1);
  assert.equal(losing[0].failed, 1);
  assert.equal(losing[0].won, false);
  assert.deepEqual(rules.validate(losing[0]), []);

  const locked = createGame({ seed: 19 });
  solveRound(locked);
  const state = locked.getState();
  locked.input('key-down', { key: '1' });
  locked.input('undo');
  assert.deepEqual(locked.getState(), state);
  locked.update(PETAL_FLOOD.transition + 0.02);
  assert.equal(locked.getState().phase, 'play');
  assert.equal(locked.getState().puzzles, 1);
});

test('invalid time, timeout, snapshots, destroy and ranked rules stay honest', () => {
  const results = [];
  const game = createGame({ seed: 3, onFinish: (result) => results.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  const snapshot = game.getState();
  snapshot.board[0] = 99;
  snapshot.puzzle.board[0] = 99;
  snapshot.history.push({ board: [] });
  assert.notEqual(game.getState().board[0], 99);
  assert.notEqual(game.getState().puzzle.board[0], 99);
  assert.equal(game.getState().history.length, 0);
  game.update(999);
  assert.equal(results.length, 1);
  assert.equal(results[0].elapsed, PETAL_FLOOD.limit);
  assert.deepEqual(rules.validate(results[0]), []);

  const quiet = [];
  const destroyed = createGame({ seed: 4, onFinish: (result) => quiet.push(result) });
  destroyed.destroy();
  destroyed.update(999);
  assert.equal(quiet.length, 0);

  const good = { score: 1200, elapsed: 54, won: true, puzzles: 3, moves: 17, failed: 0 };
  const partial = { score: 400, elapsed: 38, won: false, puzzles: 1, moves: 10, failed: 1 };
  assert.deepEqual(rules.validate(good), []);
  assert.deepEqual(rules.validate(partial), []);
  for (const bad of [
    { ...good, score: 800 },
    { ...good, puzzles: 2 },
    { ...good, moves: 2 },
    { ...good, won: false },
    { ...partial, failed: 0 },
    { ...partial, score: 800 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'drop' }), good);
});
