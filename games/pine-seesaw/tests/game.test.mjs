import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGame } from '../src/index.js';
import {
  CHANCES,
  EDGE,
  LIMIT,
  coastTo,
  courseFor,
  resting,
  roll,
  tiltAt,
} from '../src/mechanics.js';
import { rules } from '../src/rules.js';

const left = { x: 162, y: 395 };
const right = { x: 438, y: 395 };

test('coasting prediction matches the integrated motion and reverses symmetrically', () => {
  const start = { x: 0, velocity: 0 };
  const moving = roll(start, 1, 0.8);
  const reversed = roll(start, -1, 0.8);
  assert.equal(moving.x, -reversed.x);
  assert.equal(moving.velocity, -reversed.velocity);
  assert.ok(Math.abs(roll(moving, 0, 10).x - coastTo(moving)) < 1e-6);
  assert.ok(roll(moving, -1, 0.1).velocity < roll(moving, 0, 0.1).velocity);
  assert.equal(resting({ x: 90, velocity: 25 }, { center: 90, halfWidth: 18 }), false);
  assert.equal(resting({ x: 108, velocity: 24 }, { center: 90, halfWidth: 18 }), true);
});

test('buttons and held keys tilt, release, cancel and ignore unrelated input', () => {
  const game = createGame({});
  assert.equal(tiltAt({ x: 300, y: 395 }), 0);
  assert.equal(tiltAt({ x: 162, y: NaN }), 0);
  game.input('primary-down', { x: 162, y: 200 });
  game.update(0.5);
  assert.equal(game.getState().x, 0);
  game.input('primary-down', left);
  game.update(0.3);
  assert.ok(game.getState().velocity < 0);
  game.input('primary-up');
  assert.equal(game.getState().tilt, 0);
  game.input('key-down', { key: 'ArrowRight', repeat: true });
  assert.equal(game.getState().tilt, 0);
  game.input('key-down', { key: 'ArrowRight' });
  assert.equal(game.getState().tilt, 1);
  game.input('key-down', { key: 'a' });
  assert.equal(game.getState().tilt, 0);
  game.input('key-up', { key: 'A' });
  assert.equal(game.getState().tilt, 1);
  game.input('primary-cancel');
  assert.equal(game.getState().tilt, 0);
  assert.ok(game.getState().velocity < 0);
});

test('all targets are reachable, and stopping in six cushions finishes exactly once', () => {
  for (let seed = 0; seed < 128; seed++) {
    const course = courseFor(seed);
    assert.deepEqual(course, courseFor(seed));
    const results = [];
    const game = createGame({ seed, onFinish: (result) => results.push(result) });
    for (const [index, target] of course.entries()) {
      assert.ok(Math.abs(target.center) + target.halfWidth < EDGE);
      if (index) assert.notEqual(Math.sign(course[index - 1].center), Math.sign(target.center));
      game.input('primary-down', target.center < 0 ? left : right);
      for (let i = 0; i < 80 && Math.abs(game.getState().coast) < Math.abs(target.center); i++)
        game.update(1 / 60);
      assert.equal(game.getState().score, index * 200);
      game.input('primary-up');
      game.update(2.3);
      assert.equal(game.getState().score, (index + 1) * 200);
    }
    game.update(LIMIT);
    assert.equal(results.length, 1);
    assert.equal(results[0].won, true);
    assert.deepEqual(rules.validate(results[0]), []);
  }
});

test('rolling off and per-cone timeouts count as misses, terminal scores must agree', () => {
  const results = [];
  const game = createGame({ onFinish: (result) => results.push(result) });
  game.input('primary-down', right);
  game.update(2);
  game.input('primary-cancel');
  assert.equal(game.getState().misses, 1);
  game.update(10);
  assert.equal(game.getState().misses, 2);
  game.update(10);
  assert.equal(results[0].misses, CHANCES);
  assert.deepEqual(rules.validate(results[0]), []);
  assert.ok(rules.validate({ ...results[0], score: 200 }).length);
  assert.ok(rules.validate({ ...results[0], misses: 2 }).length);
  assert.ok(rules.validate({ ...results[0], won: true }).length);
});
