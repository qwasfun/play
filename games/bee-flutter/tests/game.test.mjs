import test from 'node:test';
import assert from 'node:assert/strict';
import { BEE_FLUTTER, createGame, generateGates, isInsideGate } from '../src/index.js';
import { rules } from '../src/rules.js';

function flyCourse(game, limit = 2400) {
  for (let step = 0; step < limit && !game.getState().finished; step++) {
    const state = game.getState();
    if (state.phase === 'flight' && (!state.armed || state.beeY > state.gate.center + 18))
      game.input('key-down', { key: step % 2 ? ' ' : 'ArrowUp' });
    game.update(0.05);
  }
}

test('seeded flower gates are deterministic, varied and progressively tighter', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 240; seed++) {
    const course = generateGates(seed);
    assert.deepEqual(course, generateGates(seed));
    assert.equal(course.length, BEE_FLUTTER.total);
    course.forEach((gate, index) => {
      assert.equal(gate.index, index);
      assert.ok(gate.center >= 150 && gate.center <= 330);
      assert.ok(gate.gap >= 132 && gate.gap <= 172);
      assert.ok(gate.speed >= 116);
      assert.ok(gate.palette >= 0 && gate.palette < 4);
      if (index) {
        assert.ok(Math.abs(gate.center - course[index - 1].center) >= 30);
        assert.ok(gate.gap <= course[index - 1].gap);
        assert.ok(gate.speed > course[index - 1].speed);
      }
    });
    signatures.add(course.map(({ center, palette }) => `${center}:${palette}`).join('|'));
  }
  assert.ok(signatures.size >= 200);
});

test('real flap inputs fly through twelve gates and finish once', () => {
  const results = [];
  const game = createGame({ seed: 42, onFinish: (result) => results.push(result) });
  flyCourse(game);
  assert.equal(results.length, 1);
  assert.equal(results[0].score, 1200);
  assert.equal(results[0].gates, 12);
  assert.equal(results[0].lives, 3);
  assert.equal(results[0].crashes, 0);
  assert.equal(results[0].won, true);
  assert.ok(results[0].flaps >= 12);
  assert.deepEqual(rules.validate(results[0]), []);
  const end = game.getState();
  game.update(999);
  game.input('key-down', { key: ' ' });
  assert.deepEqual(game.getState(), end);
});

test('pointer, space, enter, up and W all flap while repeats stay harmless', () => {
  const game = createGame({ seed: 7 });
  game.input('primary-down', { x: 300, y: 240 });
  game.input('key-down', { key: ' ' });
  game.input('key-down', { key: 'Enter' });
  game.input('key-down', { key: 'ArrowUp' });
  game.input('key-down', { key: 'W' });
  assert.equal(game.getState().flaps, 5);
  game.input('key-down', { key: 'w', repeat: true });
  game.input('key-down', { key: 'ArrowDown' });
  game.input('primary-down', { x: -1, y: 240 });
  game.input('primary-down', { x: NaN, y: 240 });
  game.input('primary-up', { x: 300, y: 240 });
  game.input('primary-cancel');
  assert.equal(game.getState().flaps, 5);
});

test('missing the flower opening costs a leaf and locks flaps during recovery', () => {
  const game = createGame({ seed: 3 });
  game.input('key-down', { key: ' ' });
  while (game.getState().phase === 'flight') game.update(0.05);
  const state = game.getState();
  assert.equal(state.lives, 2);
  assert.equal(state.crashes, 1);
  const flaps = state.flaps;
  game.input('key-down', { key: ' ' });
  game.input('primary-down', { x: 300, y: 240 });
  assert.equal(game.getState().flaps, flaps);
  game.update(BEE_FLUTTER.resetTime);
  assert.equal(game.getState().phase, 'flight');
  assert.ok(game.getState().gateX > BEE_FLUTTER.gateStart - 5);
});

test('three collisions end the run with an honest partial score', () => {
  const results = [];
  const game = createGame({ seed: 5, onFinish: (result) => results.push(result) });
  for (let step = 0; step < 2000 && !game.getState().finished; step++) {
    const state = game.getState();
    if (state.phase === 'flight' && !state.armed) game.input('key-down', { key: ' ' });
    game.update(0.05);
  }
  assert.equal(results.length, 1);
  assert.equal(results[0].won, false);
  assert.equal(results[0].lives, 0);
  assert.equal(results[0].crashes, 3);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('gate geometry includes only finite bees safely inside the opening', () => {
  const gate = { center: 230, gap: 150 };
  assert.equal(isInsideGate(230, gate), true);
  assert.equal(isInsideGate(180, gate), true);
  assert.equal(isInsideGate(150, gate), false);
  assert.equal(isInsideGate(NaN, gate), false);
  assert.equal(isInsideGate(230, null), false);
});

test('invalid time, state copies and destroy remain isolated', () => {
  const results = [];
  const game = createGame({ seed: 9, onFinish: (result) => results.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  const snapshot = game.getState();
  snapshot.course[0].center = -999;
  snapshot.gate.center = -999;
  assert.notEqual(game.getState().course[0].center, -999);
  assert.notEqual(game.getState().gate.center, -999);
  game.destroy();
  game.update(999);
  assert.equal(results.length, 0);
});

test('ranked rules reject forged scores, counters and early losses', () => {
  const good = {
    score: 1200,
    elapsed: 43,
    won: true,
    gates: 12,
    lives: 2,
    flaps: 47,
    crashes: 1,
  };
  const partial = {
    score: 400,
    elapsed: 28,
    won: false,
    gates: 4,
    lives: 0,
    flaps: 20,
    crashes: 3,
  };
  assert.deepEqual(rules.validate(good), []);
  assert.deepEqual(rules.validate(partial), []);
  for (const bad of [
    { ...good, score: 1100 },
    { ...good, gates: 11 },
    { ...good, lives: 3 },
    { ...good, flaps: 11 },
    { ...good, won: false },
    { ...partial, elapsed: 10, lives: 1, crashes: 2 },
    { ...partial, crashes: 2 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'drop' }), good);
});
