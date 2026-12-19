import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, DEW_VOLLEY, generateRallies, stageFor } from '../src/index.js';
import { rules } from '../src/rules.js';

function reachWindow(game) {
  const entry = game.getState().entry;
  game.update(entry.flight + 0.02);
  assert.equal(game.getState().phase, 'window');
  return entry;
}

function hitNext(game, input = 'pointer') {
  const entry = reachWindow(game);
  if (input === 'pointer')
    game.input('primary-down', { x: entry.side === 'left' ? 120 : 480, y: 300 });
  else
    game.input('key-down', {
      key: entry.side === 'left' ? 'ArrowLeft' : 'd',
      repeat: false,
    });
  game.update(DEW_VOLLEY.rest + 0.03);
}

function missNext(game, kind = 'timeout') {
  const entry = reachWindow(game);
  if (kind === 'wrong') {
    game.input('primary-down', { x: entry.side === 'left' ? 480 : 120, y: 300 });
    game.update(DEW_VOLLEY.rest + 0.03);
  } else game.update(entry.window + DEW_VOLLEY.rest + 0.03);
}

test('seeded rallies are deterministic, varied, alternating and keep reaction time', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 240; seed++) {
    const rallies = generateRallies(seed);
    assert.deepEqual(rallies, generateRallies(seed));
    assert.equal(rallies.length, DEW_VOLLEY.total);
    for (const [index, entry] of rallies.entries()) {
      assert.ok(['left', 'right'].includes(entry.side));
      if (index) assert.notEqual(entry.side, rallies[index - 1].side);
      assert.ok(entry.flight >= 0.94 && entry.flight <= 1.42);
      assert.ok(entry.window >= 0.419 && entry.window <= 0.621);
      assert.ok(entry.height >= 128 && entry.height <= 174);
      assert.equal(stageFor(index), Math.min(2, Math.floor(index / 4)));
    }
    signatures.add(rallies.map(({ side, flight }) => `${side[0]}${flight.toFixed(2)}`).join('|'));
  }
  assert.ok(signatures.size > 200);
  assert.notDeepEqual(generateRallies(17), generateRallies(18));
});

test('pointer hits all twelve leaves and produces an exact winning result', () => {
  const results = [];
  const game = createGame({ seed: 17, onFinish: (result) => results.push(result) });
  for (let index = 0; index < DEW_VOLLEY.total; index++) hitNext(game);
  assert.equal(results.length, 1);
  assert.deepEqual(
    { ...results[0], elapsed: undefined },
    {
      score: 1200,
      elapsed: undefined,
      won: true,
      cleared: 12,
      hits: 12,
      misses: 0,
      lives: 3,
    },
  );
  assert.deepEqual(rules.validate(results[0]), []);
  assert.equal(game.getState().extra, '12 / 12 次 · 护叶 3');
});

test('keyboard left and right inputs return the dew without accepting repeats', () => {
  const game = createGame({ seed: 8 });
  for (let index = 0; index < 4; index++) {
    const entry = reachWindow(game);
    const key =
      entry.side === 'left' ? (index % 2 ? 'a' : 'ArrowLeft') : index % 2 ? 'd' : 'ArrowRight';
    game.input('key-down', { key, repeat: true });
    assert.equal(game.getState().phase, 'window');
    game.input('key-down', { key, repeat: false });
    game.update(DEW_VOLLEY.rest + 0.03);
  }
  assert.equal(game.getState().score, 400);
  assert.equal(game.getState().hits, 4);
});

test('early and unrelated input are harmless while a wrong leaf costs one life', () => {
  const game = createGame({ seed: 3 });
  game.input('primary-down', { x: 120, y: 300 });
  game.input('key-down', { key: 'Space', repeat: false });
  assert.equal(game.getState().cleared, 0);
  assert.ok(game.getState().hint.includes('再等等'));
  missNext(game, 'wrong');
  assert.equal(game.getState().misses, 1);
  assert.equal(game.getState().lives, 2);
  assert.equal(game.getState().cleared, 1);
});

test('missing three windows spends all leaves and finishes once', () => {
  const results = [];
  const game = createGame({ seed: 29, onFinish: (result) => results.push(result) });
  for (let index = 0; index < DEW_VOLLEY.lives; index++) missNext(game);
  assert.equal(results.length, 1);
  assert.deepEqual(
    { ...results[0], elapsed: undefined },
    { score: 0, elapsed: undefined, won: false, cleared: 3, hits: 0, misses: 3, lives: 0 },
  );
  assert.deepEqual(rules.validate(results[0]), []);
  game.update(999);
  assert.equal(results.length, 1);
});

test('a mixed rally keeps its score and can still complete with leaves remaining', () => {
  const results = [];
  const game = createGame({ seed: 41, onFinish: (result) => results.push(result) });
  missNext(game, 'wrong');
  for (let index = 1; index < DEW_VOLLEY.total; index++) hitNext(game, 'keyboard');
  assert.equal(results[0].won, true);
  assert.equal(results[0].score, 1100);
  assert.equal(results[0].lives, 2);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('a large time step safely resolves missed windows and stops at three lives', () => {
  const results = [];
  const game = createGame({ seed: 6, onFinish: (result) => results.push(result) });
  game.update(999);
  assert.equal(results.length, 1);
  assert.ok(results[0].elapsed > 4 && results[0].elapsed < DEW_VOLLEY.limit);
  assert.equal(results[0].won, false);
  assert.equal(results[0].misses, 3);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('invalid coordinates, time, snapshots and destroy stay isolated', () => {
  const game = createGame({ seed: 12 });
  for (const payload of [{}, { x: NaN, y: 20 }, { x: -1, y: 20 }, { x: 601, y: 200 }])
    game.input('primary-down', payload);
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  assert.equal(game.getState().cleared, 0);
  const state = game.getState();
  state.rallies[0].flight = 99;
  state.entry.flight = 99;
  assert.notEqual(game.getState().rallies[0].flight, 99);
  assert.notEqual(game.getState().entry.flight, 99);

  const results = [];
  const quiet = createGame({ onFinish: (result) => results.push(result) });
  quiet.destroy();
  quiet.update(999);
  quiet.input('primary-down', { x: 100, y: 100 });
  assert.equal(results.length, 0);
});

test('ranked rules reject forged scores, counters and impossible endings', () => {
  const good = { score: 1100, elapsed: 24, won: true, cleared: 12, hits: 11, misses: 1, lives: 2 };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 1200 },
    { ...good, cleared: 11 },
    { ...good, hits: 12 },
    { ...good, misses: 2 },
    { ...good, lives: 3 },
    { ...good, won: false },
    { ...good, elapsed: 61 },
    { score: 200, elapsed: 5, won: false, cleared: 2, hits: 2, misses: 0, lives: 3 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'dew' }), good);
});
