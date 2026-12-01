import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, FROG_CROSSING, generateCrossings, padX } from '../src/index.js';
import { rules } from '../src/rules.js';

const key = (game, value) => game.input('key-down', { key: value });
const step = (game, value = 0.16) => game.update(value);
const cross = (game) => {
  for (let row = 0; row <= FROG_CROSSING.lanes; row++) {
    key(game, 'ArrowUp');
    step(game);
  }
};

test('seeded crossings are deterministic, varied and keep useful moving lanes', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 200; seed++) {
    const crossings = generateCrossings(seed);
    assert.deepEqual(crossings, generateCrossings(seed));
    assert.equal(crossings.length, FROG_CROSSING.crossings);
    crossings.forEach((crossing) => {
      assert.equal(crossing.lanes.length, FROG_CROSSING.lanes);
      crossing.lanes.forEach(({ speed }) =>
        assert.ok(Math.abs(speed) >= 20 && Math.abs(speed) <= 36),
      );
      assert.ok(crossing.lanes.some(({ speed }) => speed > 0));
      assert.ok(crossing.lanes.some(({ speed }) => speed < 0));
    });
    signatures.add(JSON.stringify(crossings));
  }
  assert.ok(signatures.size > 30);
});

test('pad positions wrap inside the stream and remain deterministic', () => {
  for (const crossing of generateCrossings(42)) {
    for (let lane = 0; lane < FROG_CROSSING.lanes; lane++) {
      assert.equal(padX(crossing, lane, 0, 0), 300);
      for (const time of [0, 1, 20, 1000])
        for (let pad = 0; pad < FROG_CROSSING.padCount; pad++) {
          const x = padX(crossing, lane, pad, time);
          assert.ok(x >= FROG_CROSSING.padMin && x < FROG_CROSSING.padMax);
          assert.equal(x, padX(crossing, lane, pad, time));
        }
    }
  }
});

test('real keyboard jumps complete three moving-lily crossings once', () => {
  const results = [];
  const game = createGame({ seed: 42, onFinish: (result) => results.push(result) });
  for (let crossing = 0; crossing < FROG_CROSSING.crossings; crossing++) {
    cross(game);
    if (crossing < FROG_CROSSING.crossings - 1) step(game, 0.7);
  }
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], {
    score: 1200,
    elapsed: results[0].elapsed,
    won: true,
    crossings: 3,
    hops: 15,
    splashes: 0,
  });
  assert.deepEqual(rules.validate(results[0]), []);
  game.update(999);
  assert.equal(results.length, 1);
});

test('pointer flower buttons move on the bank and then land on a lily', () => {
  const game = createGame({ seed: 7 });
  game.input('primary-down', { x: 160, y: 435 });
  assert.equal(game.getState().x, 220);
  step(game);
  game.input('primary-down', { x: 440, y: 435 });
  assert.equal(game.getState().x, 300);
  step(game);
  game.input('primary-down', { x: 258, y: 435 });
  assert.equal(game.getState().row, 1);
  assert.ok(game.getState().onPad);
});

test('missing a moving lily splashes and safely resets to the bank', () => {
  const game = createGame({ seed: 9 });
  key(game, 'ArrowLeft');
  step(game);
  key(game, 'ArrowUp');
  const state = game.getState();
  assert.equal(state.splashes, 1);
  assert.equal(state.row, 0);
  assert.equal(state.x, 300);
  assert.equal(state.onPad, null);
});

test('three splashes finish a truthful losing run', () => {
  const results = [];
  const game = createGame({ seed: 5, onFinish: (result) => results.push(result) });
  for (let attempt = 0; attempt < 3; attempt++) {
    key(game, 'a');
    step(game);
    key(game, 'w');
    if (attempt < 2) step(game, 0.4);
  }
  assert.equal(results.length, 1);
  assert.equal(results[0].won, false);
  assert.equal(results[0].splashes, 3);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('transition locks input and opens the next crossing cleanly', () => {
  const game = createGame({ seed: 8 });
  cross(game);
  assert.equal(game.getState().phase, 'transition');
  const locked = game.getState();
  key(game, 'ArrowLeft');
  assert.equal(game.getState().hops, locked.hops);
  step(game, 0.7);
  assert.equal(game.getState().crossingIndex, 1);
  assert.ok(Math.abs(game.getState().roundTime - 0.21) < 1e-9);
  assert.equal(game.getState().row, 0);
});

test('timeout, snapshots, destroy and ranked validation stay honest', () => {
  const results = [];
  const game = createGame({ seed: 4, onFinish: (result) => results.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  const snapshot = game.getState();
  snapshot.course[0].lanes[0].speed = 999;
  assert.notEqual(game.getState().course[0].lanes[0].speed, 999);
  game.update(999);
  assert.equal(results[0].elapsed, FROG_CROSSING.limit);
  assert.deepEqual(rules.validate(results[0]), []);
  const quiet = [];
  const destroyed = createGame({ seed: 4, onFinish: (result) => quiet.push(result) });
  destroyed.destroy();
  destroyed.update(999);
  assert.equal(quiet.length, 0);
  const good = { score: 1200, elapsed: 10, won: true, crossings: 3, hops: 15, splashes: 0 };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 800 },
    { ...good, crossings: 2 },
    { ...good, hops: 14 },
    { ...good, won: false },
    { score: 400, elapsed: 10, won: false, crossings: 1, hops: 5, splashes: 0 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
});
