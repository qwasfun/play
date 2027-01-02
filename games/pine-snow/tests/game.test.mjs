import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGame } from '../src/index.js';
import { LIMIT, TARGET, branchAt, branchX, makeBranches, snowInterval } from '../src/mechanics.js';
import { rules } from '../src/rules.js';

const tap = (game, index) => game.input('primary-down', { x: branchX(index), y: 220 });
const key = (game, index, repeat = false) =>
  game.input('key-down', { key: String(index + 1), repeat });

test('branch timing is seeded, staggered and speeds up in two stages', () => {
  assert.deepEqual(makeBranches(42), makeBranches(42));
  assert.notDeepEqual(makeBranches(42), makeBranches(43));
  const branches = makeBranches(42);
  assert.equal(new Set(branches.map((b) => b.next)).size, 4);
  for (const branch of branches) {
    assert.equal(snowInterval(branch, 0), snowInterval(branch, 3));
    assert.ok(snowInterval(branch, 3) > snowInterval(branch, 4));
    assert.ok(snowInterval(branch, 7) > snowInterval(branch, 8));
  }
  const chunked = createGame({ seed: 42 });
  const single = createGame({ seed: 42 });
  single.update(4.5);
  for (let i = 0; i < 30; i++) chunked.update(0.15);
  assert.deepEqual(chunked.getState().loads, single.getState().loads);
});

test('only valid taps and non-repeating keys act, with a penalty for early shakes', () => {
  const seed = 42;
  const game = createGame({ seed });
  const first = makeBranches(seed).findIndex((b) => b.next === 0.3);
  assert.equal(branchAt(NaN, 220), -1);
  assert.equal(branchAt(162, 220), -1);
  game.update(0.35);
  tap(game, (first + 1) % 4);
  key(game, first, true);
  game.input('primary-down', { x: branchX(first), y: 89 });
  assert.equal(game.getState().loads[first], 1);
  key(game, first);
  assert.equal(game.getState().misses, 1);
  assert.equal(game.getState().loads[first], 0);
  tap(game, first);
  assert.equal(game.getState().misses, 1);
});

test('a fifth snowball clears that branch and each overload costs at most one chance', () => {
  const results = [];
  const game = createGame({ seed: 42, onFinish: (result) => results.push(result) });
  while (game.getState().misses === 0) game.update(0.05);
  assert.equal(game.getState().loads.filter((load) => load === 0).length, 1);
  assert.ok(game.getState().loads.every((load) => load < 5));
  game.update(LIMIT);
  game.update(LIMIT);
  assert.equal(results.length, 1);
  assert.equal(results[0].misses, 3);
  assert.equal(results[0].won, false);
  assert.deepEqual(rules.validate(results[0]), []);
  assert.ok(rules.validate({ ...results[0], misses: 2 }).length);
});

test('shaking the fullest ready branches through either input wins every tested seed', () => {
  for (let seed = 0; seed < 128; seed++) {
    const results = [];
    const game = createGame({ seed, onFinish: (result) => results.push(result) });
    for (let step = 0; step < 170 && !game.getState().finished; step++) {
      game.update(0.12);
      const loads = game.getState().loads;
      for (const [index, load] of loads.entries()) {
        if (load < 3) continue;
        if (index % 2) tap(game, index);
        else key(game, index);
      }
    }
    game.update(LIMIT);
    assert.equal(results.length, 1, `seed ${seed}`);
    assert.equal(results[0].cleared, TARGET);
    assert.equal(results[0].misses, 0);
    assert.equal(results[0].won, true);
    assert.deepEqual(rules.validate(results[0]), []);
    assert.ok(rules.validate({ ...results[0], score: 1100 }).length);
  }
});
