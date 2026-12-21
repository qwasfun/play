import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adjustGlow,
  createGame,
  FIREFLY_GLOW,
  generateGlowCourse,
  isMatched,
  targetWindow,
} from '../src/index.js';
import { rules } from '../src/rules.js';

function followBand(game, input = 'pointer') {
  let held = false;
  for (let index = 0; index < 7000 && !game.getState().finished; index++) {
    const state = game.getState();
    if (state.phase !== 'tracking') {
      if (held)
        game.input(
          input === 'pointer' ? 'primary-up' : 'key-up',
          input === 'pointer' ? {} : { key: ' ' },
        );
      held = false;
      game.update(0.016);
      continue;
    }
    const center = state.window.center;
    const nextHeld =
      state.glow < center - 0.015 ? true : state.glow > center + 0.015 ? false : held;
    if (nextHeld !== held) {
      held = nextHeld;
      if (input === 'pointer')
        game.input(held ? 'primary-down' : 'primary-up', held ? { x: 300, y: 240 } : {});
      else game.input(held ? 'key-down' : 'key-up', { key: ' ', repeat: false });
    }
    game.update(0.016);
  }
  if (held)
    game.input(
      input === 'pointer' ? 'primary-up' : 'key-up',
      input === 'pointer' ? {} : { key: ' ' },
    );
}

test('seeded glow courses are deterministic, varied and progressively narrower', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 240; seed++) {
    const course = generateGlowCourse(seed);
    assert.deepEqual(course, generateGlowCourse(seed));
    assert.equal(course.length, 3);
    for (const [index, entry] of course.entries()) {
      assert.ok(entry.phase >= 0 && entry.phase <= Math.PI * 2);
      assert.ok(entry.speed >= 0.46 + index * 0.08 && entry.speed <= 0.521 + index * 0.08);
      assert.equal(entry.width, 0.2 - index * 0.025);
      assert.equal(entry.goal, 3.2 + index * 0.35);
    }
    signatures.add(course.map(({ phase, speed }) => `${phase.toFixed(3)}:${speed}`).join('|'));
  }
  assert.ok(signatures.size > 230);
  assert.notDeepEqual(generateGlowCourse(18), generateGlowCourse(19));
});

test('glow adjustment and target windows stay bounded', () => {
  const entry = generateGlowCourse(9)[0];
  for (const time of [0, 1, 12, 99]) {
    const band = targetWindow(entry, time);
    assert.ok(band.low >= 0.05 && band.high <= 0.95);
    assert.ok(band.low < band.center && band.center < band.high);
    assert.equal(isMatched(band.center, band), true);
    assert.equal(isMatched(0, band), false);
  }
  assert.equal(adjustGlow(0.5, true, 1), 1);
  assert.equal(adjustGlow(0.5, false, 1), 0);
  assert.equal(adjustGlow(0.5, true, -1), 0.5);
});

test('pointer feedback lights all three lamps with an exact result', () => {
  const results = [];
  const game = createGame({ seed: 17, onFinish: (result) => results.push(result) });
  followBand(game, 'pointer');
  assert.equal(results.length, 1);
  assert.equal(results[0].won, true);
  assert.equal(results[0].score, 1200);
  assert.equal(results[0].rounds, 3);
  assert.ok(results[0].changes > 5);
  assert.ok(results[0].elapsed < FIREFLY_GLOW.limit);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('keyboard hold and release can complete the same continuous control', () => {
  const results = [];
  const game = createGame({ seed: 71, onFinish: (result) => results.push(result) });
  followBand(game, 'keyboard');
  assert.equal(results[0].won, true);
  assert.equal(results[0].score, 1200);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('repeated, unrelated and invalid input do not change the glow hold', () => {
  const game = createGame({ seed: 4 });
  game.input('key-down', { key: 'x', repeat: false });
  game.input('key-down', { key: ' ', repeat: true });
  for (const payload of [{}, { x: NaN, y: 20 }, { x: -1, y: 20 }, { x: 601, y: 20 }])
    game.input('primary-down', payload);
  assert.equal(game.getState().holding, false);
  game.input('key-down', { key: 'ArrowUp', repeat: false });
  assert.equal(game.getState().holding, true);
  game.input('key-up', { key: 'ArrowUp' });
  assert.equal(game.getState().holding, false);
  assert.equal(game.getState().changes, 2);
});

test('timeout preserves completed lamps and produces one valid loss', () => {
  const results = [];
  const game = createGame({ seed: 3, onFinish: (result) => results.push(result) });
  game.update(999);
  assert.equal(results.length, 1);
  assert.equal(results[0].won, false);
  assert.equal(results[0].elapsed, FIREFLY_GLOW.limit);
  assert.equal(results[0].score, results[0].rounds * FIREFLY_GLOW.score);
  assert.deepEqual(rules.validate(results[0]), []);
  game.update(999);
  assert.equal(results.length, 1);
});

test('invalid time, defensive snapshots and destroy stay isolated', () => {
  const game = createGame({ seed: 12 });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  const state = game.getState();
  state.course[0].goal = 99;
  state.entry.goal = 99;
  state.window.low = 99;
  assert.notEqual(game.getState().course[0].goal, 99);
  assert.notEqual(game.getState().entry.goal, 99);
  assert.notEqual(game.getState().window.low, 99);
  const results = [];
  const quiet = createGame({ onFinish: (result) => results.push(result) });
  quiet.destroy();
  quiet.update(999);
  quiet.input('primary-down', { x: 300, y: 200 });
  assert.equal(results.length, 0);
});

test('ranked rules reject forged scores, counters and impossible endings', () => {
  const good = { score: 1200, elapsed: 28, won: true, rounds: 3, slips: 12, changes: 40 };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 800 },
    { ...good, rounds: 2 },
    { ...good, won: false },
    { ...good, slips: 1000 },
    { ...good, changes: -1 },
    { ...good, elapsed: 76 },
    { score: 400, elapsed: 10, won: false, rounds: 1, slips: 2, changes: 8 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'glow' }), good);
});
