import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/index.js';
import { GOAL, LIMIT, makePuzzles, pivotPoint, solved, turn } from '../src/mechanics.js';
import { rules } from '../src/rules.js';

const key = (game, value, repeat = false) => game.input('key-down', { key: value, repeat });
const click = (game, pivot) => game.input('primary-down', pivotPoint(pivot));

test('rotates exactly the four adjacent cells, with opposite directions as inverses', () => {
  assert.deepEqual(turn(GOAL, 0, 1), [4, 1, 3, 5, 2, 6, 7, 8, 9]);
  assert.deepEqual(turn(GOAL, 3, -1), [1, 2, 3, 4, 6, 9, 7, 5, 8]);
  for (let pivot = 0; pivot < 4; pivot++) {
    assert.deepEqual(turn(turn(GOAL, pivot, 1), pivot, -1), GOAL);
  }
});

test('all 512 seed variants have three reproducible solutions without early completion', () => {
  const layouts = new Set();
  for (let seed = 0; seed < 512; seed++) {
    const puzzles = makePuzzles(seed);
    assert.deepEqual(puzzles, makePuzzles(seed));
    for (const { board, solution, direction } of puzzles) {
      layouts.add(board.join(''));
      let tiles = board;
      for (const pivot of solution) {
        assert.equal(solved(tiles), false);
        tiles = turn(tiles, pivot, direction);
      }
      assert.deepEqual(tiles, GOAL);
    }
  }
  assert.ok(layouts.size >= 12);
});

test('supports pointer, keyboard, selection boundaries, direction, undo and repeat filtering', () => {
  const game = createGame();
  const before = game.getState().board;
  game.input('primary-down', { x: 0, y: 0 });
  key(game, ' ', true);
  assert.deepEqual(game.getState().board, before);
  key(game, 'ArrowLeft');
  key(game, 'ArrowDown');
  assert.equal(game.getState().selection, 2);
  key(game, '1');
  key(game, 'Enter');
  assert.deepEqual(game.getState().board, turn(before, 2, -1));
  key(game, 'z');
  assert.deepEqual(game.getState().board, before);
  game.input('primary-down', { x: 466, y: 364 });
  click(game, 1);
  assert.deepEqual(game.getState().board, turn(before, 1, 1));
  game.input('undo');
  assert.deepEqual(game.getState().board, before);
});

test('locks in 400 points per window and emits the full win exactly once', () => {
  const results = [];
  const game = createGame({ seed: 143, onFinish: (result) => results.push(result) });
  for (const [round, puzzle] of makePuzzles(143).entries()) {
    if (puzzle.direction === -1) key(game, '1');
    game.update(4);
    for (const pivot of puzzle.solution) click(game, pivot);
    assert.equal(game.getState().score, (round + 1) * 400);
    game.input('undo');
    assert.deepEqual(game.getState().board, GOAL);
    game.update(1);
  }
  key(game, ' ');
  game.update(LIMIT);
  assert.equal(results.length, 1);
  assert.equal(results[0].won, true);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('times out with completed windows only and rejects impossible result combinations', () => {
  const results = [];
  const game = createGame({ onFinish: (result) => results.push(result) });
  key(game, '1');
  for (const pivot of makePuzzles()[0].solution) click(game, pivot);
  game.update(NaN);
  game.update(LIMIT + 100);
  assert.deepEqual(results, [{ score: 400, elapsed: LIMIT, won: false, windows: 1 }]);
  assert.deepEqual(rules.validate(results[0]), []);
  assert.ok(rules.validate({ ...results[0], score: 800 }).length);
  assert.ok(rules.validate({ ...results[0], won: true }).length);
  assert.ok(rules.validate({ ...results[0], elapsed: 20 }).length);
});
