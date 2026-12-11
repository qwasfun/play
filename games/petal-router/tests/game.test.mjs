import test from 'node:test';
import assert from 'node:assert/strict';
import { PETAL_ROUTER, createGame, generateCourse, petalX, travelDuration } from '../src/index.js';
import { rules } from '../src/rules.js';

function routePointer(game, entry, correct = true) {
  const side = correct ? entry.side : 1 - entry.side;
  game.input('primary-down', { x: side === 0 ? 150 : 450, y: 250 });
}

function finishPetal(game) {
  game.update(travelDuration(game.getState().entry) + 0.02);
}

test('seeded courses are deterministic, varied, bounded and increasingly brisk', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 180; seed++) {
    const course = generateCourse(seed);
    assert.deepEqual(course, generateCourse(seed));
    assert.equal(course.length, PETAL_ROUTER.rounds);
    assert.ok(course.some(({ side }) => side === 0));
    assert.ok(course.some(({ side }) => side === 1));
    let run = 1;
    for (let index = 0; index < course.length; index++) {
      const entry = course[index];
      assert.ok(entry.side === 0 || entry.side === 1);
      assert.ok(entry.speed >= 101 && entry.speed < 164);
      assert.ok(entry.sway >= 8 && entry.sway < 23);
      assert.ok(travelDuration(entry) > 1.4 && travelDuration(entry) < 2.4);
      assert.ok(petalX(entry, PETAL_ROUTER.startY) >= 277);
      assert.ok(petalX(entry, PETAL_ROUTER.startY) <= 323);
      if (index && entry.side === course[index - 1].side) run++;
      else run = 1;
      assert.ok(run <= 2);
    }
    signatures.add(course.map(({ side }) => side).join(''));
  }
  assert.ok(signatures.size > 80);
  assert.notDeepEqual(generateCourse(31), generateCourse(32));
});

test('real pointer routes all petals and finishes exactly once', () => {
  const results = [];
  const game = createGame({ seed: 42, onFinish: (result) => results.push(result) });
  for (let index = 0; index < PETAL_ROUTER.rounds; index++) {
    routePointer(game, game.getState().entry);
    finishPetal(game);
    assert.equal(game.getState().score, (index + 1) * PETAL_ROUTER.score);
    if (index < PETAL_ROUTER.rounds - 1) game.update(PETAL_ROUTER.transition + 0.02);
  }
  assert.equal(results.length, 1);
  assert.deepEqual(rules.validate(results[0]), []);
  assert.equal(results[0].won, true);
  assert.equal(results[0].score, 1200);
  const end = game.getState();
  game.input('primary-down', { x: 150, y: 250 });
  game.update(999);
  assert.deepEqual(game.getState(), end);
});

test('keyboard arrows and toggle keys choose routes without repeated-key noise', () => {
  const game = createGame({ seed: 17 });
  for (let index = 0; index < PETAL_ROUTER.rounds; index++) {
    const entry = game.getState().entry;
    game.input('key-down', { key: entry.side === 0 ? 'A' : 'D' });
    game.input('key-down', { key: 'ArrowLeft', repeat: true });
    finishPetal(game);
    if (index < PETAL_ROUTER.rounds - 1) game.update(PETAL_ROUTER.transition + 0.02);
  }
  assert.equal(game.getState().won, true);
  assert.equal(game.getState().turns, PETAL_ROUTER.rounds);

  const toggled = createGame({ seed: 2 });
  toggled.input('key-down', { key: ' ' });
  assert.equal(toggled.getState().direction, 1);
  toggled.input('key-down', { key: 'Enter' });
  assert.equal(toggled.getState().direction, -1);
});

test('wrong routes spend leaves, transitions lock input and three misses end the run', () => {
  const results = [];
  const game = createGame({ seed: 6, onFinish: (result) => results.push(result) });
  for (let miss = 0; miss < PETAL_ROUTER.lives; miss++) {
    routePointer(game, game.getState().entry, false);
    finishPetal(game);
    assert.equal(game.getState().lives, PETAL_ROUTER.lives - miss - 1);
    if (miss < PETAL_ROUTER.lives - 1) {
      const locked = game.getState();
      game.input('primary-down', { x: 300, y: 250 });
      game.input('key-down', { key: 'ArrowRight' });
      assert.deepEqual(game.getState(), locked);
      game.update(PETAL_ROUTER.transition + 0.02);
      assert.equal(game.getState().direction, 0);
    }
  }
  assert.equal(results.length, 1);
  assert.equal(results[0].won, false);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('invalid pointer and keyboard inputs remain harmless', () => {
  const game = createGame({ seed: 8 });
  for (const payload of [{}, { x: NaN, y: 20 }, { x: -1, y: 30 }, { x: 601, y: 250 }])
    game.input('primary-down', payload);
  for (const payload of [{ key: 'q' }, { key: 'ArrowLeft', repeat: true }, {}])
    game.input('key-down', payload);
  game.input('primary-up', { x: 100, y: 100 });
  game.input('primary-cancel');
  assert.equal(game.getState().direction, 0);
  assert.equal(game.getState().turns, 0);
});

test('invalid time, automatic misses, isolated snapshots and destroy stay safe', () => {
  const results = [];
  const game = createGame({ seed: 3, onFinish: (result) => results.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  const snapshot = game.getState();
  snapshot.course[0].side = 9;
  snapshot.entry.side = 9;
  assert.notEqual(game.getState().course[0].side, 9);
  assert.notEqual(game.getState().entry.side, 9);
  game.update(999);
  assert.equal(results.length, 1);
  assert.ok(results[0].elapsed < PETAL_ROUTER.limit);
  assert.equal(results[0].lives, 0);
  assert.deepEqual(rules.validate(results[0]), []);

  const quiet = [];
  const destroyed = createGame({ seed: 4, onFinish: (result) => quiet.push(result) });
  destroyed.destroy();
  destroyed.update(999);
  assert.equal(quiet.length, 0);
});

test('ranked rules reject forged scores, counters, wins and early endings', () => {
  const win = { score: 1200, elapsed: 42, won: true, routed: 16, attempts: 16, lives: 3 };
  const timeout = { score: 450, elapsed: 75, won: false, routed: 6, attempts: 8, lives: 1 };
  const missed = { score: 150, elapsed: 14, won: false, routed: 2, attempts: 5, lives: 0 };
  for (const good of [win, timeout, missed]) assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...win, score: 1125 },
    { ...win, routed: 15 },
    { ...win, attempts: 15 },
    { ...win, lives: 2 },
    { ...win, won: false },
    { ...timeout, elapsed: 30 },
    { ...timeout, attempts: 9 },
    { ...timeout, lives: 2 },
    { ...missed, lives: 1 },
    { ...missed, attempts: 4 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...win, secret: 'drop' }), win);
});
