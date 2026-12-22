import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HONEY_CAGES,
  cageSatisfied,
  cellAt,
  cellCenter,
  countSolutions,
  createGame,
  generatePuzzles,
  isSolved,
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
  puzzle.solution.forEach((value, index) => {
    for (let tap = 0; tap < value; tap++) game.input('primary-down', cellCenter(puzzle, index));
  });
}

test('seeded honey cages are deterministic, varied, valid and uniquely solvable', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 18; seed++) {
    const puzzles = generatePuzzles(seed);
    assert.deepEqual(puzzles, generatePuzzles(seed));
    assert.deepEqual(
      puzzles.map((puzzle) => puzzle.size),
      [3, 4, 4],
    );
    for (const puzzle of puzzles) {
      assert.equal(isSolved(puzzle, puzzle.solution), true);
      assert.equal(countSolutions(puzzle), 1);
      assert.deepEqual(
        [...puzzle.cages.flatMap((cage) => cage.cells)].sort((a, b) => a - b),
        Array.from({ length: puzzle.size ** 2 }, (_, index) => index),
      );
    }
    signatures.add(puzzles.map((puzzle) => puzzle.solution.join('')).join('|'));
  }
  assert.ok(signatures.size > 12);
});

test('every arithmetic cage operation checks complete and partial values', () => {
  assert.equal(cageSatisfied({ operation: '=', target: 3 }, [3]), true);
  assert.equal(cageSatisfied({ operation: '+', target: 6 }, [1, 2, 3]), true);
  assert.equal(cageSatisfied({ operation: '×', target: 12 }, [2, 2, 3]), true);
  assert.equal(cageSatisfied({ operation: '−', target: 2 }, [4, 2]), true);
  assert.equal(cageSatisfied({ operation: '÷', target: 3 }, [3, 1]), true);
  assert.equal(cageSatisfied({ operation: '+', target: 5 }, [2, 0], false), true);
  assert.equal(cageSatisfied({ operation: '×', target: 12 }, [5, 0], false), false);
  assert.equal(cageSatisfied({ operation: '−', target: 1 }, [4, 2]), false);
  assert.equal(cageSatisfied(null, [1]), false);
});

test('pointer cells stay inside the arithmetic board', () => {
  const puzzle = generatePuzzles(5)[1];
  assert.equal(cellAt(puzzle, cellCenter(puzzle, 0)), 0);
  assert.equal(cellAt(puzzle, cellCenter(puzzle, 15)), 15);
  assert.equal(cellAt(puzzle, { x: 20, y: 20 }), -1);
  assert.equal(cellAt(puzzle, { x: Infinity, y: 90 }), -1);
  assert.equal(cellAt(null, { x: 200, y: 200 }), -1);
});

test('real pointer inputs solve all three boards and emit a ranked result', () => {
  const results = [];
  const game = createGame({ seed: 17, onFinish: (result) => results.push(result) });
  const puzzles = generatePuzzles(17);
  puzzles.forEach((puzzle, index) => {
    solve(game, puzzle);
    assert.doesNotThrow(() => game.draw(drawingContext));
    if (index < puzzles.length - 1) game.update(HONEY_CAGES.transition + 0.05);
  });
  assert.equal(results.length, 1);
  assert.equal(results[0].score, 1200);
  assert.equal(results[0].won, true);
  assert.equal(results[0].puzzles, 3);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('keyboard digits, movement, clearing, cycling, undo and repeats share one state path', () => {
  const game = createGame({ seed: 8 });
  const before = game.getState();
  key(game, '2', true);
  assert.deepEqual(game.getState().state, before.state);
  key(game, '2');
  assert.equal(game.getState().state[0], 2);
  key(game, 'ArrowRight');
  key(game, ' ');
  assert.equal(game.getState().state[1], 1);
  key(game, 'Backspace');
  assert.equal(game.getState().state[1], 0);
  key(game, 'z');
  assert.equal(game.getState().state[1], 1);
  key(game, 'ArrowDown');
  assert.equal(game.getState().cursor, 4);
  key(game, 'ArrowLeft');
  assert.equal(game.getState().cursor, 3);
});

test('a full conflicting board records a mistake without awarding points', () => {
  const game = createGame({ seed: 3 });
  const size = game.getState().puzzle.size;
  for (let index = 0; index < size ** 2; index++) {
    key(game, '1');
    if (index < size ** 2 - 1) key(game, 'ArrowRight');
    if ((index + 1) % size === 0 && index < size ** 2 - 1) key(game, 'ArrowDown');
  }
  assert.equal(game.getState().score, 0);
  assert.equal(game.getState().mistakes, 1);
  assert.match(game.getState().hint, /没对上/);
});

test('timeout preserves honest partial score while invalid time and destroy stay inert', () => {
  const results = [];
  const game = createGame({ seed: 11, onFinish: (result) => results.push(result) });
  const puzzles = generatePuzzles(11);
  solve(game, puzzles[0]);
  game.update(HONEY_CAGES.transition + 0.05);
  for (const value of [NaN, Infinity, -1, 0]) game.update(value);
  game.update(999);
  assert.equal(results[0].score, 400);
  assert.equal(results[0].puzzles, 1);
  assert.equal(results[0].elapsed, HONEY_CAGES.limit);
  assert.deepEqual(rules.validate(results[0]), []);

  const silent = [];
  const stopped = createGame({ seed: 2, onFinish: (result) => silent.push(result) });
  stopped.destroy();
  stopped.update(999);
  key(stopped, '1');
  assert.deepEqual(silent, []);
});

test('state snapshots are isolated and ranked rules reject forged results', () => {
  const game = createGame({ seed: 4 });
  const snapshot = game.getState();
  snapshot.state[0] = 999;
  snapshot.puzzle.solution[0] = 999;
  snapshot.puzzle.cages[0].cells[0] = 999;
  assert.notEqual(game.getState().state[0], 999);
  assert.notEqual(game.getState().puzzle.solution[0], 999);
  assert.notEqual(game.getState().puzzle.cages[0].cells[0], 999);

  const good = {
    score: 1200,
    elapsed: 60,
    won: true,
    puzzles: 3,
    moves: 52,
    undos: 2,
    mistakes: 1,
  };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 800 },
    { ...good, puzzles: 2 },
    { ...good, moves: 40 },
    { ...good, undos: 53 },
    { ...good, mistakes: 53 },
    { ...good, won: false },
    { ...good, elapsed: 151 },
    { score: 400, elapsed: 50, won: false, puzzles: 1, moves: 9, undos: 0, mistakes: 0 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'honey' }), good);
});

test('manifest declares ordinary ranking, undo and every input family', () => {
  assert.equal(manifest.id, 'honey-cages');
  assert.equal(manifest.leaderboard.normal, true);
  assert.equal(manifest.leaderboard.daily, false);
  assert.equal(manifest.undo, true);
  assert.match(manifest.controls, /点格/);
  assert.match(manifest.controls, /方向键/);
  assert.match(manifest.controls, /1–4/);
  assert.equal(manifest.rules.length, 3);
});
