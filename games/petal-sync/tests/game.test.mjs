import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PETAL_SYNC,
  createGame,
  generatePuzzles,
  isSolved,
  neighborsOf,
  rotateWheel,
  wheelAt,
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
  for (const index of puzzle.solution) {
    const point = puzzle.points[index];
    game.input('primary-down', point);
  }
}

test('seeded puzzles are deterministic, distinct and always solvable', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 60; seed++) {
    const puzzles = generatePuzzles(seed);
    assert.deepEqual(puzzles, generatePuzzles(seed));
    assert.deepEqual(
      puzzles.map((puzzle) => puzzle.points.length),
      [3, 4, 5],
    );
    for (const puzzle of puzzles) {
      assert.equal(isSolved(puzzle.orientations), false);
      let state = [...puzzle.orientations];
      for (const index of puzzle.solution) state = rotateWheel(state, puzzle, index);
      assert.equal(isSolved(state), true);
    }
    signatures.add(puzzles.map((puzzle) => puzzle.orientations.join('')).join('|'));
  }
  assert.ok(signatures.size > 30);
});

test('turning a wheel rotates itself and linked neighbors in opposite directions', () => {
  const puzzle = generatePuzzles(5)[0];
  const state = [0, 0, 0];
  assert.deepEqual(neighborsOf(puzzle, 1), [0, 2]);
  assert.deepEqual(rotateWheel(state, puzzle, 1), [3, 1, 3]);
  assert.deepEqual(rotateWheel(state, puzzle, 1, -1), [1, 3, 1]);
  assert.deepEqual(rotateWheel(state, puzzle, -1), state);
});

test('pointer play completes all three groups and emits a valid result', () => {
  const results = [];
  const game = createGame({ seed: 17, onFinish: (result) => results.push(result) });
  const puzzles = generatePuzzles(17);
  puzzles.forEach((puzzle, index) => {
    solve(game, puzzle);
    assert.doesNotThrow(() => game.draw(drawingContext));
    if (index < puzzles.length - 1) game.update(PETAL_SYNC.transition + 0.05);
  });
  assert.equal(results.length, 1);
  assert.equal(results[0].score, 1200);
  assert.equal(results[0].won, true);
  assert.equal(results[0].puzzles, 3);
  assert.equal(results[0].undos, 0);
  assert.deepEqual(rules.validate(results[0]), []);
  const end = game.getState();
  game.update(10);
  game.input('primary-down', puzzles[2].points[0]);
  assert.deepEqual(game.getState(), end);
});

test('keyboard turns, directional selection and undo work without repeat input', () => {
  const game = createGame({ seed: 8 });
  const before = game.getState().orientations;
  key(game, ' ', true);
  assert.deepEqual(game.getState().orientations, before);
  key(game, ' ');
  assert.notDeepEqual(game.getState().orientations, before);
  key(game, 'z');
  assert.deepEqual(game.getState().orientations, before);
  assert.equal(game.getState().moves, 1);
  assert.equal(game.getState().undos, 1);
  key(game, 'ArrowRight');
  assert.equal(game.getState().cursor, 1);
  key(game, 'Enter');
  assert.equal(game.getState().moves, 2);
});

test('pointer hit testing selects only finite points near a wheel', () => {
  const puzzle = generatePuzzles(3)[1];
  assert.equal(wheelAt(puzzle, puzzle.points[2]), 2);
  assert.equal(wheelAt(puzzle, { x: 0, y: 0 }), -1);
  assert.equal(wheelAt(puzzle, { x: NaN, y: 0 }), -1);
  const game = createGame({ seed: 3 });
  const before = game.getState().moves;
  game.input('primary-down', { x: -50, y: -50 });
  assert.equal(game.getState().moves, before);
});

test('timeout preserves partial score and ignores invalid time deltas', () => {
  const results = [];
  const game = createGame({ seed: 11, onFinish: (result) => results.push(result) });
  const puzzles = generatePuzzles(11);
  solve(game, puzzles[0]);
  game.update(PETAL_SYNC.transition + 0.05);
  for (const value of [NaN, Infinity, -1, 0]) game.update(value);
  game.update(999);
  assert.equal(results[0].score, 400);
  assert.equal(results[0].puzzles, 1);
  assert.equal(results[0].won, false);
  assert.equal(results[0].elapsed, PETAL_SYNC.limit);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('destroy stops updates without fabricating a finish', () => {
  const results = [];
  const game = createGame({ seed: 2, onFinish: (result) => results.push(result) });
  game.destroy();
  game.update(999);
  key(game, ' ');
  assert.deepEqual(results, []);
});

test('ranked rules reject forged scores, progress and counters', () => {
  const good = { score: 1200, elapsed: 30, won: true, puzzles: 3, moves: 24, undos: 2 };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 800 },
    { ...good, puzzles: 2 },
    { ...good, moves: 2 },
    { ...good, undos: 25 },
    { ...good, won: false },
    { ...good, elapsed: 151 },
    { score: 400, elapsed: 40, won: false, puzzles: 1, moves: 8, undos: 0 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'garden' }), good);
});

test('manifest exposes ordinary ranking, undo and complete input guidance', () => {
  assert.equal(manifest.id, 'petal-sync');
  assert.equal(manifest.leaderboard.normal, true);
  assert.equal(manifest.leaderboard.daily, false);
  assert.equal(manifest.undo, true);
  assert.match(manifest.controls, /点花轮/);
  assert.match(manifest.controls, /方向键/);
  assert.equal(manifest.rules.length, 3);
});
