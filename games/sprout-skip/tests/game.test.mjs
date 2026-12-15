import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, isSafeJump, jumpHeight, SPROUT_SKIP, stageFor } from '../src/index.js';
import { rules } from '../src/rules.js';

function readyAndJump(game, key = ' ') {
  const state = game.getState();
  const speed = SPROUT_SKIP.speeds[state.stage];
  game.update((SPROUT_SKIP.warningPhase + 0.02 - state.phase) / speed);
  game.input('key-down', { key, repeat: false });
  game.update((1 - game.getState().phase) / speed + 0.001);
}

test('timing helpers define three stages and a bounded jump arc', () => {
  assert.equal(stageFor(0), 0);
  assert.equal(stageFor(7), 0);
  assert.equal(stageFor(8), 1);
  assert.equal(stageFor(16), 2);
  assert.equal(stageFor(99), 2);
  assert.equal(jumpHeight(null), 0);
  assert.equal(jumpHeight(-1), 0);
  assert.equal(jumpHeight(2), 0);
  assert.ok(jumpHeight(SPROUT_SKIP.jumpDuration / 2) > 85);
  assert.equal(isSafeJump(SPROUT_SKIP.safeJumpStart), true);
  assert.equal(isSafeJump(SPROUT_SKIP.safeJumpEnd), true);
  assert.equal(isSafeJump(SPROUT_SKIP.safeJumpStart - 0.001), false);
  assert.equal(isSafeJump(NaN), false);
});

test('keyboard timing completes all 24 skips with an exact ranked result', () => {
  const results = [];
  const game = createGame({ seed: 15, onFinish: (result) => results.push(result) });
  const keys = [' ', 'Enter', 'ArrowUp', 'w'];
  for (let count = 0; count < SPROUT_SKIP.total; count++)
    readyAndJump(game, keys[count % keys.length]);
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], {
    score: 1200,
    elapsed: game.getState().elapsed,
    won: true,
    skips: 24,
    misses: 0,
    lives: 3,
    bestStreak: 24,
  });
  assert.deepEqual(rules.validate(results[0]), []);
  assert.equal(game.getState().extra, '24 / 24 圈 · 叶子 3');
});

test('touch starts one jump and repeat or held input cannot double-trigger', () => {
  const game = createGame({ seed: 2 });
  game.update((SPROUT_SKIP.warningPhase + 0.02 - SPROUT_SKIP.startPhase) / SPROUT_SKIP.speeds[0]);
  game.input('primary-down', { x: 300, y: 280 });
  const age = game.getState().jumpAge;
  game.input('primary-down', { x: 300, y: 280 });
  game.input('key-down', { key: ' ', repeat: true });
  assert.equal(game.getState().jumpAge, age);
  game.update((1 - game.getState().phase) / SPROUT_SKIP.speeds[0] + 0.001);
  assert.equal(game.getState().skips, 1);
  assert.equal(game.getState().score, 50);
});

test('early jump lands before the sweep and three misses end the game', () => {
  const results = [];
  const game = createGame({ seed: 1, onFinish: (result) => results.push(result) });
  for (let miss = 0; miss < SPROUT_SKIP.lives; miss++) {
    game.input('key-down', { key: ' ', repeat: false });
    game.update((1 - game.getState().phase) / SPROUT_SKIP.speeds[0] + 0.001);
  }
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], {
    score: 0,
    elapsed: game.getState().elapsed,
    won: false,
    skips: 0,
    misses: 3,
    lives: 0,
    bestStreak: 0,
  });
  assert.deepEqual(rules.validate(results[0]), []);
});

test('a miss resets streak while preserving best streak', () => {
  const game = createGame({ seed: 9 });
  readyAndJump(game);
  readyAndJump(game);
  game.update((1 - game.getState().phase) / SPROUT_SKIP.speeds[0] + 0.001);
  assert.equal(game.getState().streak, 0);
  assert.equal(game.getState().bestStreak, 2);
  assert.equal(game.getState().lives, 2);
});

test('invalid time and irrelevant input are ignored, large steps and destroy are safe', () => {
  const results = [];
  const game = createGame({ seed: 4, onFinish: (result) => results.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  game.input('key-down', { key: 'x', repeat: false });
  game.input('key-up', { key: ' ' });
  assert.equal(game.getState().elapsed, 0);
  assert.equal(game.getState().jumping, false);
  game.update(999);
  assert.equal(results.length, 1);
  assert.equal(results[0].lives, 0);
  assert.ok(results[0].elapsed < SPROUT_SKIP.limit);
  assert.equal(results[0].won, false);
  assert.deepEqual(rules.validate(results[0]), []);

  const quietResults = [];
  const quiet = createGame({ onFinish: (result) => quietResults.push(result) });
  quiet.destroy();
  quiet.update(999);
  quiet.input('primary-down');
  assert.equal(quietResults.length, 0);
});

test('ranked rules reject forged scores, counters and finish reasons', () => {
  const good = {
    score: 1200,
    elapsed: 36,
    won: true,
    skips: 24,
    misses: 0,
    lives: 3,
    bestStreak: 24,
  };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 1150 },
    { ...good, skips: 23 },
    { ...good, misses: 1 },
    { ...good, lives: 2 },
    { ...good, bestStreak: 25 },
    { ...good, won: false },
    { ...good, elapsed: 76 },
    { score: 100, elapsed: 5, won: false, skips: 2, misses: 0, lives: 3, bestStreak: 2 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'leaf' }), good);
});
