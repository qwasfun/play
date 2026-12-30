import assert from 'node:assert/strict';
import { test } from 'node:test';
import { solve } from '../qa/solve.mjs';
import { createGame } from '../src/index.js';
import { cardPoint, controlAt, LIMIT, makePuzzles, operationPoint } from '../src/mechanics.js';
import { rules } from '../src/rules.js';

const tap = (game, p) => game.input('primary-down', p);
const press = (game, key, repeat = false) => game.input('key-down', { key, repeat });

test('across 128 seeds all three rounds are stable, solvable and use the intended operation sets', () => {
  for (let seed = 0; seed < 128; seed++) {
    const rounds = makePuzzles(seed);
    assert.deepEqual(rounds, makePuzzles(seed));
    assert.deepEqual(
      rounds.map(({ cards }) => cards.length),
      [3, 4, 4],
    );
    assert.deepEqual(
      rounds.map(({ operationCount }) => operationCount),
      [2, 3, 3],
    );
    for (const { cards, target, operationCount } of rounds) {
      assert.ok(solve(cards, target, operationCount));
    }
    assert.equal(solve(rounds[2].cards, rounds[2].target, 2), null);
  }
  assert.notDeepEqual(makePuzzles(21), makePuzzles(22));
});

test('pointer, keys, selection order, invalid input and the two ways to undo agree', () => {
  const game = createGame({ seed: 42 });
  const original = game.getState().cards;
  assert.equal(controlAt(NaN, 246), 0);
  assert.equal(controlAt(180, 246), 0);
  tap(game, cardPoint(2));
  press(game, '3', true);
  assert.deepEqual(game.getState().selected, [2]);
  tap(game, cardPoint(0));
  press(game, '7'); // multiplication is unavailable on the first table
  assert.deepEqual(game.getState().cards, original);
  press(game, '6');
  assert.deepEqual(game.getState().cards, [original[1], original[2] - original[0]]);
  game.input('undo');
  assert.deepEqual(game.getState().cards, original);
  press(game, '1');
  press(game, '1');
  assert.deepEqual(game.getState().selected, []);
  press(game, '2');
  press(game, '3');
  tap(game, operationPoint(0));
  assert.deepEqual(game.getState().cards, [original[0], original[1] + original[2]]);
  press(game, 'z');
  assert.deepEqual(game.getState().cards, original);
});

test('a wrong last signature remains undoable and still earns zero on timeout', () => {
  const results = [];
  const game = createGame({ seed: 42, onFinish: (result) => results.push(result) });
  for (const key of ['1', '2', '5', '1', '2', '5']) press(game, key);
  assert.equal(game.getState().cards.length, 1);
  assert.equal(game.getState().score, 0);
  assert.match(game.getState().hint, /和目标不同/);
  game.input('undo');
  assert.equal(game.getState().cards.length, 2);
  game.update(LIMIT);
  game.update(LIMIT);
  assert.deepEqual(results, [{ tables: 0, elapsed: LIMIT, score: 0, won: false }]);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('only consuming every signature for the exact target earns points', () => {
  const results = [];
  const seed = 42;
  const game = createGame({ seed, onFinish: (result) => results.push(result) });
  for (const [index, round] of makePuzzles(seed).entries()) {
    for (const [left, right, op] of solve(round.cards, round.target, round.operationCount)) {
      assert.equal(game.getState().tables, index);
      tap(game, cardPoint(left));
      tap(game, cardPoint(right));
      tap(game, operationPoint(op));
    }
    assert.equal(game.getState().score, (index + 1) * 400);
    game.update(0.6);
  }
  assert.equal(results.length, 1);
  assert.equal(results[0].won, true);
  assert.deepEqual(rules.validate(results[0]), []);
  assert.ok(rules.validate({ ...results[0], score: 800 }).length);
  assert.ok(rules.validate({ ...results[0], won: false }).length);
});
