import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/index.js';
import { AXES, LIMIT, REST, aligned, cursorAt, makeScenes } from '../src/mechanics.js';
import { rules } from '../src/rules.js';

const key = (game, value, repeat = false) => game.input('key-down', { key: value, repeat });
const click = (game, x = 300, y = 399) => game.input('primary-down', { x, y });

function centerTime(scene, axis) {
  const { min, max, speeds } = AXES[axis];
  const reverse = axis === 'x' ? scene.reverseX : scene.reverseY;
  return Math.abs(scene[axis] - (reverse ? max : min)) / speeds[scene.level];
}

test('the triangular sweep reflects at the edges and handles either starting side', () => {
  const { min, max, speeds } = AXES.x;
  const half = (max - min) / speeds[0];
  assert.equal(cursorAt('x', 0, false, 0), min);
  assert.equal(cursorAt('x', 0, false, half), max);
  assert.equal(cursorAt('x', 0, false, half * 2), min);
  assert.equal(cursorAt('x', 0, true, half), min);
  assert.ok(aligned(220, 200, 20));
  assert.equal(aligned(220.001, 200, 20), false);
});

test('every seed can be framed and later scenes have smaller windows', () => {
  for (let seed = 0; seed < 128; seed++) {
    const scenes = makeScenes(seed);
    assert.deepEqual(scenes, makeScenes(seed));
    assert.equal(scenes.length, 12);
    assert.deepEqual(
      [scenes[0], scenes[4], scenes[8]].map((s) => s.radius),
      [32, 26, 21],
    );
    for (const scene of scenes) {
      for (const axis of ['x', 'y']) {
        const cursor = cursorAt(
          axis,
          scene.level,
          axis === 'x' ? scene.reverseX : scene.reverseY,
          centerTime(scene, axis),
        );
        assert.ok(Math.abs(cursor - scene[axis]) < 1e-8);
      }
    }
  }
});

test('a valid horizontal lock stays fixed until the second, vertical shot', () => {
  const seed = 31;
  const scene = makeScenes(seed)[0];
  const game = createGame({ seed });
  const before = game.getState();
  click(game, 10, 399);
  key(game, ' ', true);
  key(game, 'ArrowRight');
  assert.deepEqual(game.getState(), before);
  game.update(centerTime(scene, 'x'));
  click(game);
  assert.equal(game.getState().phase, 'y');
  assert.equal(game.getState().score, 0);
  assert.ok(Math.abs(game.getState().lockedX - scene.x) < 1e-8);
  game.update(centerTime(scene, 'y'));
  key(game, 'Enter');
  assert.equal(game.getState().phase, 'rest');
  assert.equal(game.getState().score, 100);
  click(game);
  assert.equal(game.getState().misses, 0);
});

test('bad locks consume chances, retry from x even after a y miss, and settle once', () => {
  const results = [];
  const game = createGame({ onFinish: (result) => results.push(result) });
  key(game, ' ');
  game.update(REST);
  const scene = makeScenes()[0];
  game.update(centerTime(scene, 'x'));
  key(game, ' ');
  click(game);
  assert.equal(game.getState().misses, 2);
  game.update(REST);
  assert.equal(game.getState().phase, 'x');
  assert.equal(game.getState().lockedX, undefined);
  key(game, ' ');
  game.update(LIMIT);
  assert.equal(results.length, 1);
  assert.equal(results[0].misses, 3);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('all twelve photos score 1200, and a timeout preserves partial progress', () => {
  const seed = 41;
  const results = [];
  const game = createGame({ seed, onFinish: (result) => results.push(result) });
  for (const [index, scene] of makeScenes(seed).entries()) {
    game.update(centerTime(scene, 'x'));
    key(game, ' ');
    game.update(centerTime(scene, 'y'));
    click(game);
    assert.equal(game.getState().score, 100 * (index + 1));
    game.update(REST);
  }
  assert.equal(results.length, 1);
  assert.equal(results[0].won, true);
  assert.deepEqual(rules.validate(results[0]), []);
  const partial = createGame({ seed, onFinish: (result) => results.push(result) });
  const scene = makeScenes(seed)[0];
  partial.update(centerTime(scene, 'x'));
  click(partial);
  partial.update(centerTime(scene, 'y'));
  click(partial);
  partial.update(LIMIT);
  assert.deepEqual(results[1], { score: 100, elapsed: LIMIT, won: false, photos: 1, misses: 0 });
  assert.deepEqual(rules.validate(results[1]), []);
  assert.ok(rules.validate({ ...results[1], elapsed: 10 }).length);
  assert.ok(rules.validate({ ...results[1], score: 200 }).length);
});
