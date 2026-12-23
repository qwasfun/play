import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame,
  DRAGONFLY_RIPPLES,
  generateCourse,
  PAD_POINTS,
  stageFor,
  tapQuality,
} from '../src/index.js';
import { rules } from '../src/rules.js';

function tapTarget(game, key = ' ') {
  const state = game.getState();
  const speed = DRAGONFLY_RIPPLES.speeds[state.stage];
  game.update((state.target - state.radius) / speed);
  game.input('key-down', { key, repeat: false });
  if (!game.getState().finished) game.update(DRAGONFLY_RIPPLES.rest + 0.001);
}

test('course generation is deterministic, varied and stays inside the pond', () => {
  const first = generateCourse(23);
  assert.deepEqual(first, generateCourse(23));
  assert.notDeepEqual(first, generateCourse(24));
  assert.equal(first.length, DRAGONFLY_RIPPLES.total);
  assert.ok(new Set(first.map((item) => item.target)).size > 8);
  for (const item of first) {
    assert.ok(item.pad >= 0 && item.pad < PAD_POINTS.length);
    assert.ok(item.nextPad >= 0 && item.nextPad < PAD_POINTS.length);
    assert.notEqual(item.pad, item.nextPad);
    assert.ok(item.target >= 74 && item.target <= 116);
  }
});

test('timing helpers expose three stages and strict target bands', () => {
  assert.equal(stageFor(0), 0);
  assert.equal(stageFor(6), 0);
  assert.equal(stageFor(7), 1);
  assert.equal(stageFor(14), 2);
  assert.equal(stageFor(99), 2);
  assert.equal(tapQuality(100, 100, 10), 'perfect');
  assert.equal(tapQuality(103.5, 100, 10), 'perfect');
  assert.equal(tapQuality(109, 100, 10), 'good');
  assert.equal(tapQuality(111, 100, 10), 'miss');
  assert.equal(tapQuality(NaN, 100, 10), 'miss');
  assert.equal(tapQuality(100, 100, 0), 'miss');
});

test('keyboard timing completes twenty ripples with an exact ranked result', () => {
  const results = [];
  const game = createGame({ seed: 82, onFinish: (result) => results.push(result) });
  for (let count = 0; count < DRAGONFLY_RIPPLES.total; count++)
    tapTarget(game, count % 2 ? 'Enter' : ' ');
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], {
    score: 1200,
    elapsed: game.getState().elapsed,
    won: true,
    jumps: 20,
    misses: 0,
    lives: 3,
    bestStreak: 20,
  });
  assert.deepEqual(rules.validate(results[0]), []);
  assert.equal(game.getState().extra, '20 / 20 圈 · 翅叶 3');
});

test('touch and mouse points work while invalid, held and repeated input are ignored', () => {
  const game = createGame({ seed: 5 });
  const state = game.getState();
  game.update((state.target - state.radius) / DRAGONFLY_RIPPLES.speeds[0]);
  game.input('primary-down', { x: -2, y: 250 });
  game.input('primary-down', { x: 300, y: 250 });
  game.input('primary-down', { x: 300, y: 250 });
  game.input('key-down', { key: ' ', repeat: true });
  assert.equal(game.getState().jumps, 1);
  assert.equal(game.getState().score, 60);
  assert.equal(game.getState().phase, 'rest');
});

test('early taps and missed rings cost lives and end after three misses', () => {
  const results = [];
  const game = createGame({ seed: 11, onFinish: (result) => results.push(result) });
  game.input('key-down', { key: ' ', repeat: false });
  game.update(DRAGONFLY_RIPPLES.rest + 0.001);
  const next = game.getState();
  game.update(
    (next.target + next.tolerance + 3 - next.radius) / DRAGONFLY_RIPPLES.speeds[next.stage],
  );
  game.update(DRAGONFLY_RIPPLES.rest + 0.001);
  game.input('primary-down', { x: 300, y: 250 });
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], {
    score: 0,
    elapsed: game.getState().elapsed,
    won: false,
    jumps: 0,
    misses: 3,
    lives: 0,
    bestStreak: 0,
  });
  assert.deepEqual(rules.validate(results[0]), []);
});

test('a miss resets streak while preserving the best streak', () => {
  const game = createGame({ seed: 17 });
  tapTarget(game);
  tapTarget(game);
  game.input('key-down', { key: 'Enter', repeat: false });
  assert.equal(game.getState().streak, 0);
  assert.equal(game.getState().bestStreak, 2);
  assert.equal(game.getState().lives, 2);
});

test('invalid time, irrelevant keys, large updates and destroy are safe', () => {
  const results = [];
  const game = createGame({ onFinish: (result) => results.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  game.input('key-down', { key: 'x', repeat: false });
  game.input('key-up', { key: ' ' });
  assert.equal(game.getState().elapsed, 0);
  assert.equal(game.getState().jumps, 0);
  game.update(999);
  assert.equal(results.length, 1);
  assert.equal(results[0].lives, 0);
  assert.equal(results[0].won, false);
  assert.deepEqual(rules.validate(results[0]), []);

  const quietResults = [];
  const quiet = createGame({ onFinish: (result) => quietResults.push(result) });
  quiet.destroy();
  quiet.update(999);
  quiet.input('primary-down', { x: 300, y: 250 });
  assert.equal(quietResults.length, 0);
});

test('ranked rules reject forged score, counters and finish reasons', () => {
  const good = {
    score: 1200,
    elapsed: 42,
    won: true,
    jumps: 20,
    misses: 0,
    lives: 3,
    bestStreak: 20,
  };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 1140 },
    { ...good, jumps: 19 },
    { ...good, misses: 1 },
    { ...good, lives: 2 },
    { ...good, bestStreak: 21 },
    { ...good, won: false },
    { ...good, elapsed: 71 },
    { score: 120, elapsed: 7, won: false, jumps: 2, misses: 0, lives: 3, bestStreak: 2 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'pond' }), good);
});
