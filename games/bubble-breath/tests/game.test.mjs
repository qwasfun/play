import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUBBLE_BREATH,
  createGame,
  flightDuration,
  generateCourse,
  inSizeBand,
  inflateDuration,
  targetX,
} from '../src/index.js';
import { rules } from '../src/rules.js';

function point(game, x, y) {
  game.input('primary-down', { x, y });
  game.input('primary-up', { x, y });
}

function launchPointer(game, entry) {
  point(game, 300, 400);
  game.update(inflateDuration(entry));
  point(game, 300, 400);
}

function guidePointer(game, entry) {
  const flight = flightDuration(entry);
  const desired = targetX(entry) - BUBBLE_BREATH.startX - entry.wind * flight;
  const taps = Math.round(Math.abs(desired) / BUBBLE_BREATH.tapNudge);
  for (let index = 0; index < taps; index++) point(game, desired < 0 ? 100 : 500, 280);
  game.update(flight + 0.04);
}

function launchKeyboard(game, entry) {
  game.input('key-down', { key: ' ' });
  game.update(inflateDuration(entry));
  game.input('key-up', { key: ' ' });
}

function guideKeyboard(game, entry) {
  const flight = flightDuration(entry);
  const desired = targetX(entry) - BUBBLE_BREATH.startX - entry.wind * flight;
  const hold = Math.min(flight, Math.abs(desired) / BUBBLE_BREATH.steerSpeed);
  if (hold > 0.001) {
    const key = desired < 0 ? 'ArrowLeft' : 'ArrowRight';
    game.input('key-down', { key });
    game.update(hold);
    game.input('key-up', { key });
  }
  game.update(flight - hold + 0.04);
}

function complete(game, seed, input = 'pointer') {
  for (const [index, entry] of generateCourse(seed).entries()) {
    if (input === 'keyboard') {
      launchKeyboard(game, entry);
      guideKeyboard(game, entry);
    } else {
      launchPointer(game, entry);
      guidePointer(game, entry);
    }
    if (index < BUBBLE_BREATH.rounds - 1) game.update(BUBBLE_BREATH.transition + 0.02);
  }
}

test('seeded bubble courses are deterministic, varied, bounded and change lanes', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 300; seed++) {
    const course = generateCourse(seed);
    assert.deepEqual(course, generateCourse(seed));
    assert.equal(course.length, BUBBLE_BREATH.rounds);
    for (const [index, entry] of course.entries()) {
      assert.ok(entry.targetRadius >= 29 && entry.targetRadius <= 48);
      assert.ok(entry.riseSpeed >= 115 && entry.riseSpeed <= 142);
      assert.ok(entry.wind >= -10 && entry.wind <= 10);
      assert.ok(Number.isInteger(entry.lane) && entry.lane >= 0 && entry.lane <= 2);
      assert.ok(inSizeBand(entry.targetRadius, entry));
      if (index) assert.notEqual(entry.lane, course[index - 1].lane);
    }
    signatures.add(course.map(({ lane }) => lane).join(''));
  }
  assert.ok(signatures.size >= 100);
  assert.notDeepEqual(generateCourse(42), generateCourse(43));
});

test('real pointer taps complete eight inflate-and-guide bubbles and finish once', () => {
  const results = [];
  const game = createGame({ seed: 42, onFinish: (result) => results.push(result) });
  complete(game, 42);
  assert.equal(results.length, 1);
  assert.deepEqual(
    { ...results[0], elapsed: undefined },
    {
      score: 1200,
      elapsed: undefined,
      won: true,
      bubbles: 8,
      attempts: 8,
      lives: 3,
    },
  );
  assert.deepEqual(rules.validate(results[0]), []);
  const end = game.getState();
  game.update(999);
  point(game, 100, 200);
  assert.deepEqual(game.getState(), end);
});

test('space hold and arrow steering complete the same seeded course', () => {
  const game = createGame({ seed: 7 });
  complete(game, 7, 'keyboard');
  assert.equal(game.getState().score, 1200);
  assert.equal(game.getState().won, true);
});

test('short tap starts touch-friendly auto inflation and a second tap launches', () => {
  const game = createGame({ seed: 9 });
  point(game, 300, 400);
  assert.equal(game.getState().phase, 'inflate');
  assert.equal(game.getState().tapMode, true);
  game.update(inflateDuration(generateCourse(9)[0]));
  point(game, 300, 400);
  assert.equal(game.getState().phase, 'rise');
});

test('small, popped and misaligned bubbles each consume exactly one leaf', () => {
  const seed = 11;
  const course = generateCourse(seed);
  const results = [];
  const game = createGame({ seed, onFinish: (result) => results.push(result) });

  game.input('key-down', { key: ' ' });
  game.update(0.2);
  game.input('key-up', { key: ' ' });
  assert.equal(game.getState().lives, 2);
  game.update(BUBBLE_BREATH.transition + 0.02);

  game.input('key-down', { key: 'Enter' });
  game.update(2);
  assert.equal(game.getState().lives, 1);
  game.update(BUBBLE_BREATH.transition + 0.02);

  launchKeyboard(game, course[0]);
  for (let index = 0; index < 14; index++) point(game, targetX(course[0]) < 300 ? 500 : 100, 280);
  game.update(flightDuration(course[0]) + 0.04);
  assert.equal(game.getState().lives, 0);
  assert.equal(results.length, 1);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('invalid, cancelled, repeated and unrelated inputs stay bounded', () => {
  const game = createGame({ seed: 5 });
  for (const payload of [{}, { x: NaN, y: 200 }, { x: -1, y: 30 }, { x: Infinity, y: 420 }])
    game.input('primary-down', payload);
  game.input('key-down', { key: 'q' });
  game.input('key-down', { key: ' ', repeat: true });
  assert.equal(game.getState().phase, 'ready');
  point(game, 300, 400);
  game.input('primary-cancel');
  assert.equal(game.getState().tapMode, true);
  assert.equal(game.getState().lives, 3);
});

test('invalid updates are ignored, timeout clamps and destroy stays silent', () => {
  const timed = [];
  const game = createGame({ seed: 12, onFinish: (result) => timed.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  game.update(999);
  assert.equal(timed.length, 1);
  assert.equal(timed[0].won, false);
  assert.equal(timed[0].elapsed, BUBBLE_BREATH.limit);
  assert.deepEqual(rules.validate(timed[0]), []);

  const quiet = [];
  const destroyed = createGame({ seed: 9, onFinish: (result) => quiet.push(result) });
  destroyed.destroy();
  destroyed.update(999);
  assert.equal(quiet.length, 0);
});

test('snapshots are isolated and rules reject forged scores, counters and early losses', () => {
  const game = createGame({ seed: 42 });
  const state = game.getState();
  state.course[0].lane = 99;
  state.entry.lane = 99;
  assert.notEqual(game.getState().course[0].lane, 99);
  assert.notEqual(game.getState().entry.lane, 99);

  const good = { score: 900, elapsed: 75, won: false, bubbles: 6, attempts: 8, lives: 1 };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 750 },
    { ...good, score: 950 },
    { ...good, bubbles: 7 },
    { ...good, attempts: 7 },
    { ...good, lives: 2 },
    { ...good, won: true },
    { score: 1200, elapsed: 76, won: true, bubbles: 8, attempts: 8, lives: 2 },
    { score: 450, elapsed: 20, won: false, bubbles: 3, attempts: 4, lives: 2 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'drop' }), good);
});
