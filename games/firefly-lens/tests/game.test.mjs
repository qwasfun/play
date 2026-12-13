import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame,
  FIREFLY_LENS,
  generateScenes,
  isShutterPoint,
  lensPoint,
  targetPoint,
} from '../src/index.js';
import { rules } from '../src/rules.js';

function capture(game, scene) {
  game.input('primary-down', scene.target);
  game.input('primary-up', scene.target);
  game.update(FIREFLY_LENS.focusNeeded + 0.04);
  game.input('key-down', { key: ' ', repeat: false });
}

test('seeded scenes are deterministic, varied and stay inside the garden', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 120; seed++) {
    const scenes = generateScenes(seed);
    assert.deepEqual(scenes, generateScenes(seed));
    assert.equal(scenes.length, FIREFLY_LENS.total);
    assert.ok(scenes.every(({ target }) => lensPoint(target)));
    assert.ok(scenes.every(({ decoys }) => decoys.length === 3));
    assert.ok(
      scenes.every(({ target, decoys }) =>
        decoys.every((p) => Math.hypot(p.x - target.x, p.y - target.y) > 92),
      ),
    );
    signatures.add(scenes.map(({ target }) => `${target.x},${target.y}`).join('|'));
  }
  assert.equal(signatures.size, 120);
  assert.notDeepEqual(generateScenes(42), generateScenes(43));
});

test('pointer aiming and keyboard shutter complete one full album', () => {
  const results = [];
  const game = createGame({ seed: 23, onFinish: (result) => results.push(result) });
  for (const scene of generateScenes(23)) capture(game, scene);
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], {
    score: 1200,
    elapsed: game.getState().elapsed,
    won: true,
    captures: 8,
    shots: 8,
    lives: 3,
  });
  assert.deepEqual(rules.validate(results[0]), []);
  const end = game.getState();
  game.update(10);
  game.input('key-down', { key: ' ' });
  assert.deepEqual(game.getState(), end);
});

test('touch shutter works after focus and ignores repeat keys', () => {
  const game = createGame({ seed: 8 });
  const first = generateScenes(8)[0];
  game.input('primary-down', first.target);
  game.input('primary-up', first.target);
  game.update(0.7);
  assert.equal(game.getState().ready, true);
  game.input('key-down', { key: 'Enter', repeat: true });
  assert.equal(game.getState().shots, 0);
  game.input('primary-down', FIREFLY_LENS.shutter);
  assert.equal(game.getState().captures, 1);
  assert.equal(game.getState().score, 150);
});

test('early shutters spend all three sheets and end safely', () => {
  const results = [];
  const game = createGame({ seed: 6, onFinish: (result) => results.push(result) });
  for (let count = 0; count < 3; count++) game.input('primary-down', FIREFLY_LENS.shutter);
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], {
    score: 0,
    elapsed: 0,
    won: false,
    captures: 0,
    shots: 3,
    lives: 0,
  });
  assert.deepEqual(rules.validate(results[0]), []);
});

test('held keyboard input moves diagonally, clamps and releases', () => {
  const game = createGame({ seed: 4 });
  game.input('key-down', { key: 'ArrowLeft' });
  game.input('key-down', { key: 'w' });
  game.update(2);
  assert.deepEqual(game.getState().lens, { x: 48, y: 72 });
  game.input('key-up', { key: 'ArrowLeft' });
  game.input('key-up', { key: 'w' });
  game.update(0.2);
  assert.deepEqual(game.getState().lens, { x: 48, y: 72 });
  game.input('key-down', { key: 'x' });
  assert.deepEqual(game.getState().lens, { x: 48, y: 72 });
});

test('input geometry rejects bad coordinates and target drift is bounded', () => {
  assert.deepEqual(lensPoint({ x: 48, y: 72 }), { x: 48, y: 72 });
  assert.deepEqual(lensPoint({ x: 552, y: 372 }), { x: 552, y: 372 });
  for (const point of [
    {},
    { x: NaN, y: 100 },
    { x: 47, y: 100 },
    { x: 553, y: 100 },
    { x: 100, y: 71 },
    { x: 100, y: 373 },
  ])
    assert.equal(lensPoint(point), null);
  assert.equal(isShutterPoint(FIREFLY_LENS.shutter), true);
  assert.equal(isShutterPoint({ x: 300, y: 380 }), false);
  const scene = generateScenes(11)[0];
  for (const elapsed of [0, 1, 5, 60]) {
    const point = targetPoint(scene, elapsed);
    assert.ok(Math.abs(point.x - scene.target.x) <= 17.001);
    assert.ok(Math.abs(point.y - scene.target.y) <= 13.001);
  }
  assert.equal(targetPoint(null, 0), null);
});

test('invalid time is ignored, timeout is bounded and destroy stays silent', () => {
  const results = [];
  const game = createGame({ seed: 2, onFinish: (result) => results.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  game.update(999);
  assert.equal(results.length, 1);
  assert.equal(results[0].elapsed, FIREFLY_LENS.limit);
  assert.equal(results[0].won, false);
  assert.deepEqual(rules.validate(results[0]), []);

  const quietResults = [];
  const quiet = createGame({ seed: 1, onFinish: (result) => quietResults.push(result) });
  quiet.destroy();
  quiet.update(999);
  quiet.input('key-down', { key: ' ' });
  assert.equal(quietResults.length, 0);
});

test('ranked rules reject forged score, counters and finish reasons', () => {
  const good = { score: 1200, elapsed: 12, won: true, captures: 8, shots: 8, lives: 3 };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 1050 },
    { ...good, captures: 7 },
    { ...good, shots: 9 },
    { ...good, lives: 2 },
    { ...good, won: false },
    { ...good, elapsed: 76 },
    { score: 150, elapsed: 4, won: false, captures: 1, shots: 2, lives: 0 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'glow' }), good);
});
