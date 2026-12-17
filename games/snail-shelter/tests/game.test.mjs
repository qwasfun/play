import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, generateCourse, SNAIL_SHELTER, stageFor } from '../src/index.js';
import { rules } from '../src/rules.js';

function safeNext(game, input = 'keyboard') {
  const entry = game.getState().entry;
  game.update(entry.approach + 0.02);
  if (input === 'pointer') game.input('primary-down', { x: 300, y: 260 });
  else game.input('key-down', { key: ' ', repeat: false });
  game.update(entry.warning + entry.danger + SNAIL_SHELTER.rest + 0.04);
  if (input === 'pointer') game.input('primary-up', { x: 300, y: 260 });
  else game.input('key-up', { key: ' ' });
}

function missNext(game) {
  const entry = game.getState().entry;
  game.update(entry.approach + entry.warning + entry.danger + SNAIL_SHELTER.rest + 0.05);
}

test('seeded weather courses are deterministic, varied, bounded and keep reaction time', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 240; seed++) {
    const course = generateCourse(seed);
    assert.deepEqual(course, generateCourse(seed));
    assert.equal(course.length, SNAIL_SHELTER.total);
    for (const [index, entry] of course.entries()) {
      assert.ok(['dew', 'shadow'].includes(entry.kind));
      assert.ok(entry.approach >= 0.939 && entry.approach <= 1.451);
      assert.ok(entry.warning >= 0.54 && entry.warning <= 0.78);
      assert.ok(entry.danger >= 0.38 && entry.danger <= 0.48);
      assert.equal(stageFor(index), Math.min(2, Math.floor(index / 4)));
    }
    signatures.add(course.map(({ kind }) => kind[0]).join(''));
  }
  assert.ok(signatures.size > 100);
  assert.notDeepEqual(generateCourse(17), generateCourse(18));
});

test('keyboard holds safely cross all twelve weather windows with an exact result', () => {
  const results = [];
  const game = createGame({ seed: 17, onFinish: (result) => results.push(result) });
  const keys = [' ', 'Enter', 'ArrowDown', 's'];
  for (let index = 0; index < SNAIL_SHELTER.total; index++) {
    const entry = game.getState().entry;
    game.update(entry.approach + 0.02);
    const key = keys[index % keys.length];
    game.input('key-down', { key, repeat: false });
    game.update(entry.warning + entry.danger + SNAIL_SHELTER.rest + 0.04);
    game.input('key-up', { key });
  }
  assert.equal(results.length, 1);
  assert.deepEqual(
    { ...results[0], elapsed: undefined },
    { score: 1200, elapsed: undefined, won: true, cleared: 12, saves: 12, misses: 0, lives: 3 },
  );
  assert.deepEqual(rules.validate(results[0]), []);
  assert.equal(game.getState().extra, '12 / 12 阵 · 护叶 3');
});

test('pointer hold and release shelter once without sticky input', () => {
  const game = createGame({ seed: 8 });
  safeNext(game, 'pointer');
  assert.equal(game.getState().saves, 1);
  assert.equal(game.getState().score, 100);
  assert.equal(game.getState().sheltered, false);
  const before = game.getState().timer;
  game.update(0.2);
  assert.ok(game.getState().timer < before);
});

test('early hiding freezes approach and cancel or release resumes progress', () => {
  const game = createGame({ seed: 3 });
  const start = game.getState().timer;
  game.input('primary-down', { x: 300, y: 260 });
  game.update(1);
  assert.equal(game.getState().timer, start);
  game.input('primary-cancel');
  game.update(0.2);
  assert.ok(game.getState().timer < start);

  game.input('key-down', { key: 's' });
  const paused = game.getState().timer;
  game.input('key-down', { key: 's', repeat: true });
  game.update(0.5);
  assert.equal(game.getState().timer, paused);
  game.input('key-up', { key: 's' });
  game.update(paused + 0.02);
  assert.equal(game.getState().phase, 'warning');
});

test('mixed pointer and keyboard holds release independently without exposing the snail', () => {
  const game = createGame({ seed: 21 });
  game.input('primary-down', { x: 300, y: 260 });
  game.input('key-down', { key: 'Enter', repeat: false });
  game.input('primary-up', { x: 300, y: 260 });
  assert.equal(game.getState().sheltered, true);
  const stopped = game.getState().timer;
  game.update(0.4);
  assert.equal(game.getState().timer, stopped);
  game.input('key-up', { key: 'Enter' });
  assert.equal(game.getState().sheltered, false);
  game.update(0.2);
  assert.ok(game.getState().timer < stopped);
});

test('missing three weather windows spends three leaves and finishes once', () => {
  const results = [];
  const game = createGame({ seed: 29, onFinish: (result) => results.push(result) });
  for (let index = 0; index < SNAIL_SHELTER.lives; index++) missNext(game);
  assert.equal(results.length, 1);
  assert.deepEqual(
    { ...results[0], elapsed: undefined },
    { score: 0, elapsed: undefined, won: false, cleared: 3, saves: 0, misses: 3, lives: 0 },
  );
  assert.deepEqual(rules.validate(results[0]), []);
  game.update(999);
  assert.equal(results.length, 1);
});

test('a mixed journey preserves score and may still win with leaves remaining', () => {
  const results = [];
  const game = createGame({ seed: 41, onFinish: (result) => results.push(result) });
  missNext(game);
  for (let index = 1; index < SNAIL_SHELTER.total; index++) safeNext(game);
  assert.equal(results[0].won, true);
  assert.equal(results[0].score, 1100);
  assert.equal(results[0].lives, 2);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('constant shelter cannot advance and times out with a valid zero score', () => {
  const results = [];
  const game = createGame({ seed: 6, onFinish: (result) => results.push(result) });
  game.input('key-down', { key: 'ArrowDown' });
  game.update(999);
  assert.equal(results.length, 1);
  assert.equal(results[0].elapsed, SNAIL_SHELTER.limit);
  assert.equal(results[0].cleared, 0);
  assert.equal(results[0].score, 0);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('invalid input, isolated snapshots, invalid time and destroy stay safe', () => {
  const game = createGame({ seed: 12 });
  for (const payload of [{}, { x: NaN, y: 20 }, { x: -1, y: 20 }, { x: 601, y: 200 }])
    game.input('primary-down', payload);
  game.input('key-down', { key: 'q' });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  assert.equal(game.getState().sheltered, false);
  const state = game.getState();
  state.course[0].warning = 99;
  state.entry.warning = 99;
  assert.notEqual(game.getState().course[0].warning, 99);
  assert.notEqual(game.getState().entry.warning, 99);

  const results = [];
  const quiet = createGame({ onFinish: (result) => results.push(result) });
  quiet.destroy();
  quiet.update(999);
  quiet.input('primary-down', { x: 100, y: 100 });
  assert.equal(results.length, 0);
});

test('ranked rules reject forged scores, counters and early finish reasons', () => {
  const good = { score: 1100, elapsed: 29, won: true, cleared: 12, saves: 11, misses: 1, lives: 2 };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 1200 },
    { ...good, cleared: 11 },
    { ...good, saves: 12 },
    { ...good, misses: 2 },
    { ...good, lives: 3 },
    { ...good, won: false },
    { ...good, elapsed: 61 },
    { score: 200, elapsed: 5, won: false, cleared: 2, saves: 2, misses: 0, lives: 3 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'shell' }), good);
});
