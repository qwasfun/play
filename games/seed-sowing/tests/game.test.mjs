import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SEED_SOWING,
  createGame,
  generatePuzzles,
  isBalanced,
  potAt,
  solveSowing,
  sowSeeds,
} from '../src/index.js';
import { manifest } from '../src/manifest.js';
import { rules } from '../src/rules.js';

const drawingContext = new Proxy(
  {},
  {
    get: (_target, property) =>
      property === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {},
  },
);

const key = (game, value, repeat = false) => game.input('key-down', { key: value, repeat });

function solve(game, puzzle) {
  for (const index of puzzle.solution) game.input('primary-down', puzzle.points[index]);
}

test('seeded sowing puzzles are deterministic, varied and solver-confirmed', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 40; seed++) {
    const puzzles = generatePuzzles(seed);
    assert.deepEqual(puzzles, generatePuzzles(seed));
    assert.deepEqual(
      puzzles.map((puzzle) => puzzle.state.length),
      [5, 6, 7],
    );
    for (const puzzle of puzzles) {
      assert.equal(isBalanced(puzzle.state), false);
      assert.equal(
        puzzle.state.reduce((sum, value) => sum + value, 0),
        puzzle.state.length * puzzle.target,
      );
      let state = [...puzzle.state];
      for (const index of puzzle.solution) state = sowSeeds(state, index);
      assert.equal(isBalanced(state), true);
      assert.deepEqual(solveSowing(puzzle.state, 18), puzzle.solution);
    }
    signatures.add(puzzles.map((puzzle) => puzzle.state.join('.')).join('|'));
  }
  assert.ok(signatures.size > 30);
});

test('sowing empties one pot, wraps clockwise and preserves every seed', () => {
  assert.deepEqual(sowSeeds([5, 0, 0, 0], 0), [1, 2, 1, 1]);
  assert.equal(
    sowSeeds([3, 2, 1], 1).reduce((sum, value) => sum + value, 0),
    6,
  );
  assert.deepEqual(sowSeeds([1, 2, 3], -1), [1, 2, 3]);
  assert.deepEqual(sowSeeds([1, 2, 3], 8), [1, 2, 3]);
  assert.deepEqual(sowSeeds(null, 0), []);
});

test('real pointer sowing solves all three rings and emits a ranked result', () => {
  const results = [];
  const game = createGame({ seed: 17, onFinish: (result) => results.push(result) });
  const puzzles = generatePuzzles(17);
  puzzles.forEach((puzzle, index) => {
    solve(game, puzzle);
    assert.doesNotThrow(() => game.draw(drawingContext));
    if (index < puzzles.length - 1) game.update(SEED_SOWING.transition + 0.05);
  });
  assert.equal(results.length, 1);
  assert.equal(results[0].score, 1200);
  assert.equal(results[0].won, true);
  assert.equal(results[0].gardens, 3);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('keyboard selection, direct numbers, undo and repeat handling share one move path', () => {
  const game = createGame({ seed: 8 });
  const before = game.getState();
  const index = before.state.findIndex((value) => value > 0);
  key(game, String(index + 1), true);
  assert.deepEqual(game.getState().state, before.state);
  key(game, String(index + 1));
  assert.equal(game.getState().moves, 1);
  key(game, 'z');
  assert.deepEqual(game.getState().state, before.state);
  assert.equal(game.getState().undos, 1);
  key(game, 'ArrowRight');
  assert.equal(game.getState().cursor, (index + 1) % before.state.length);
  key(game, 'ArrowLeft');
  assert.equal(game.getState().cursor, index);
});

test('empty pots, invalid points and transition input never add moves', () => {
  const game = createGame({ seed: 3 });
  const first = game.getState();
  const empty = first.state.findIndex((value) => value === 0);
  if (empty >= 0) game.input('primary-down', first.puzzle.points[empty]);
  game.input('primary-down', { x: -50, y: -50 });
  game.input('primary-down', { x: NaN, y: 0 });
  assert.equal(game.getState().moves, 0);
  solve(game, first.puzzle);
  const after = game.getState().moves;
  game.input('primary-down', first.puzzle.points[0]);
  key(game, ' ');
  assert.equal(game.getState().moves, after);
});

test('pot hit testing finds finite nearby pots only', () => {
  const puzzle = generatePuzzles(5)[2];
  assert.equal(potAt(puzzle, puzzle.points[4]), 4);
  assert.equal(potAt(puzzle, { x: 300, y: 244 }), -1);
  assert.equal(potAt(puzzle, { x: Infinity, y: 0 }), -1);
});

test('timeout keeps honest partial score while invalid time and destroy stay inert', () => {
  const results = [];
  const game = createGame({ seed: 11, onFinish: (result) => results.push(result) });
  const puzzles = generatePuzzles(11);
  solve(game, puzzles[0]);
  game.update(SEED_SOWING.transition + 0.05);
  for (const value of [NaN, Infinity, -1, 0]) game.update(value);
  game.update(999);
  assert.equal(results[0].score, 400);
  assert.equal(results[0].gardens, 1);
  assert.equal(results[0].elapsed, SEED_SOWING.limit);
  assert.deepEqual(rules.validate(results[0]), []);

  const silent = [];
  const stopped = createGame({ seed: 2, onFinish: (result) => silent.push(result) });
  stopped.destroy();
  stopped.update(999);
  key(stopped, ' ');
  assert.deepEqual(silent, []);
});

test('state snapshots are isolated and ranked rules reject forged results', () => {
  const game = createGame({ seed: 4 });
  const snapshot = game.getState();
  snapshot.state[0] = 999;
  snapshot.puzzle.points[0].x = -999;
  assert.notEqual(game.getState().state[0], 999);
  assert.notEqual(game.getState().puzzle.points[0].x, -999);

  const good = { score: 1200, elapsed: 40, won: true, gardens: 3, moves: 22, undos: 2 };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 800 },
    { ...good, gardens: 2 },
    { ...good, moves: 2 },
    { ...good, undos: 23 },
    { ...good, won: false },
    { ...good, elapsed: 151 },
    { score: 400, elapsed: 50, won: false, gardens: 1, moves: 8, undos: 0 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'garden' }), good);
});

test('manifest declares ordinary ranking, undo and every input family', () => {
  assert.equal(manifest.id, 'seed-sowing');
  assert.equal(manifest.leaderboard.normal, true);
  assert.equal(manifest.leaderboard.daily, false);
  assert.equal(manifest.undo, true);
  assert.match(manifest.controls, /点花盆/);
  assert.match(manifest.controls, /方向键/);
  assert.match(manifest.controls, /1–7/);
  assert.equal(manifest.rules.length, 3);
});
