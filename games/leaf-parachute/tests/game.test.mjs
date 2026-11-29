import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, generateCourse, LEAF_PARACHUTE, X_POSITIONS } from '../src/index.js';
import { rules } from '../src/rules.js';

function point(game, x) {
  game.input('primary-down', { x, y: 240 });
  game.input('primary-up', { x, y: 240 });
}

function finishDescent(game, route) {
  point(game, route.gates[0]);
  game.update(0.95);
  point(game, route.gates[1]);
  game.update(1.05);
  point(game, route.landing);
  game.update(1.75);
}

function moveKeyboard(game, from, to) {
  const steps = Math.abs(to - from) / LEAF_PARACHUTE.moveStep;
  for (let index = 0; index < steps; index++)
    game.input('key-down', { key: to < from ? 'ArrowLeft' : 'ArrowRight' });
}

test('seeded routes are deterministic, varied and stay inside all three openings', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 300; seed++) {
    const course = generateCourse(seed);
    assert.deepEqual(course, generateCourse(seed));
    assert.equal(course.length, LEAF_PARACHUTE.descents);
    for (const route of course) {
      assert.equal(route.gates.length, LEAF_PARACHUTE.gatesPerDescent);
      for (const x of [...route.gates, route.landing]) assert.ok(X_POSITIONS.includes(x));
    }
    signatures.add(JSON.stringify(course));
  }
  assert.ok(signatures.size > 250);
});

test('real pointer steering completes all six descents and finishes once', () => {
  const results = [];
  const game = createGame({ seed: 42, onFinish: (result) => results.push(result) });
  for (const route of generateCourse(42)) finishDescent(game, route);
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], {
    score: 1200,
    elapsed: results[0].elapsed,
    won: true,
    attempts: 6,
    gates: 12,
    landings: 6,
  });
  assert.deepEqual(rules.validate(results[0]), []);
  game.update(99);
  assert.equal(results.length, 1);
});

test('keyboard micro-steps reproduce every seeded perfect route', () => {
  const game = createGame({ seed: 19 });
  for (const route of generateCourse(19)) {
    let x = LEAF_PARACHUTE.startX;
    for (const [index, target] of [...route.gates, route.landing].entries()) {
      moveKeyboard(game, x, target);
      x = target;
      game.update([0.95, 1.05, 1.75][index]);
    }
  }
  assert.equal(game.getState().score, 1200);
  assert.equal(game.getState().won, true);
});

test('missing either flower hedge or the landing scores honestly', () => {
  const results = [];
  const game = createGame({ seed: 3, onFinish: (result) => results.push(result) });
  for (let attempt = 0; attempt < LEAF_PARACHUTE.descents; attempt++) game.update(4);
  assert.equal(results.length, 1);
  assert.equal(results[0].attempts, 6);
  assert.equal(results[0].score, results[0].landings * LEAF_PARACHUTE.landingScore);
  assert.ok(results[0].landings < 6);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('cancel, repeat keys and invalid points cannot move or forge progress', () => {
  const game = createGame({ seed: 7 });
  const start = game.getState();
  game.input('primary-cancel');
  game.input('primary-down', { x: NaN, y: 2 });
  game.input('key-down', { key: 'ArrowRight', repeat: true });
  game.input('key-down', { key: 'ArrowUp' });
  assert.equal(game.getState().x, start.x);
  assert.equal(game.getState().attempts, 0);
  assert.equal(game.getState().gates, 0);
});

test('crossings and misses are independent of update chunk size', () => {
  const route = generateCourse(11)[0];
  const large = createGame({ seed: 11 });
  const small = createGame({ seed: 11 });
  point(large, route.gates[0]);
  point(small, route.gates[0]);
  large.update(0.95);
  for (let index = 0; index < 95; index++) small.update(0.01);
  assert.equal(large.getState().gates, 1);
  assert.equal(small.getState().gates, 1);
  assert.equal(large.getState().y, small.getState().y);
});

test('invalid time is ignored, results stay bounded, snapshots isolate and destroy stays silent', () => {
  const results = [];
  const game = createGame({ seed: 5, onFinish: (result) => results.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  const snapshot = game.getState();
  snapshot.course[0].gates[0] = 999;
  snapshot.route.gates[0] = 999;
  assert.notEqual(game.getState().course[0].gates[0], 999);
  assert.notEqual(game.getState().route.gates[0], 999);
  game.update(999);
  assert.equal(results[0].attempts, LEAF_PARACHUTE.descents);
  assert.ok(results[0].elapsed <= LEAF_PARACHUTE.limit);
  assert.deepEqual(rules.validate(results[0]), []);
  const quiet = [];
  const destroyed = createGame({ seed: 5, onFinish: (result) => quiet.push(result) });
  destroyed.destroy();
  destroyed.update(999);
  assert.equal(quiet.length, 0);
});

test('ranked rules reject forged score, counters, wins and unfinished losses', () => {
  const good = { score: 1200, elapsed: 23, won: true, attempts: 6, gates: 12, landings: 6 };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 1000 },
    { ...good, attempts: 5 },
    { ...good, gates: 11 },
    { ...good, landings: 5 },
    { ...good, won: false },
    { score: 200, elapsed: 12, won: false, attempts: 2, gates: 2, landings: 1 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
});
