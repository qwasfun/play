import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, generateCourse, inGoldenZone, panPoint, PANCAKE_FLIP } from '../src/index.js';
import { rules } from '../src/rules.js';

function point(game, x, y) {
  game.input('primary-down', { x, y });
  game.input('primary-up', { x, y });
}

function flipAtCenter(game, entry) {
  point(game, 300, 200);
  game.update(entry.center / entry.rate);
  point(game, 300, 200);
}

function complete(game, seed, input = 'pointer') {
  for (const [index, entry] of generateCourse(seed).entries()) {
    if (input === 'keyboard') game.input('key-down', { key: ' ' });
    else point(game, 300, 200);
    game.update(entry.center / entry.rate);
    if (input === 'keyboard') {
      game.input('key-down', { key: 'Enter' });
      game.input('key-down', { key: ['a', 's', 'd'][entry.slot] });
    } else {
      point(game, 300, 200);
      const target = panPoint(entry.slot);
      point(game, target.x, target.y);
    }
    game.update(entry.flight);
    if (index < PANCAKE_FLIP.rounds - 1) game.update(PANCAKE_FLIP.transition);
  }
}

test('seeded flip courses are deterministic, varied, bounded and avoid repeated landing slots', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 300; seed++) {
    const course = generateCourse(seed);
    assert.deepEqual(course, generateCourse(seed));
    assert.equal(course.length, PANCAKE_FLIP.rounds);
    for (const [index, entry] of course.entries()) {
      assert.ok(entry.center >= 0.44 && entry.center <= 0.72);
      assert.ok(entry.rate >= 0.66 && entry.rate <= 0.928);
      assert.ok(entry.flight >= 0.792 && entry.flight <= 1);
      assert.ok(Number.isInteger(entry.slot) && entry.slot >= 0 && entry.slot <= 2);
      assert.ok(inGoldenZone(entry.center, entry));
      if (index) assert.notEqual(entry.slot, course[index - 1].slot);
    }
    signatures.add(course.map(({ slot }) => slot).join(''));
  }
  assert.ok(signatures.size >= 100);
  assert.notDeepEqual(generateCourse(42), generateCourse(43));
});

test('real pointer actions complete eight two-stage flips and finish once', () => {
  const results = [];
  const game = createGame({ seed: 42, onFinish: (result) => results.push(result) });
  complete(game, 42);
  assert.equal(results.length, 1);
  assert.deepEqual(
    { ...results[0], elapsed: undefined },
    { score: 1200, elapsed: undefined, won: true, hits: 8, handled: 8, lives: 3 },
  );
  assert.deepEqual(rules.validate(results[0]), []);
  const end = game.getState();
  game.update(999);
  point(game, 300, 200);
  assert.deepEqual(game.getState(), end);
});

test('space, enter, A S D and arrow keys control both stages', () => {
  const seed = 7;
  const game = createGame({ seed });
  complete(game, seed, 'keyboard');
  assert.equal(game.getState().score, 1200);

  const arrows = createGame({ seed: 19 });
  const first = generateCourse(19)[0];
  arrows.input('key-down', { key: ' ' });
  arrows.update(first.center / first.rate);
  arrows.input('key-down', { key: ' ' });
  while (arrows.getState().pan < first.slot) arrows.input('key-down', { key: 'ArrowRight' });
  while (arrows.getState().pan > first.slot) arrows.input('key-down', { key: 'ArrowLeft' });
  assert.equal(arrows.getState().pan, first.slot);
});

test('early launch, wrong pan and overheat each consume exactly one chance', () => {
  const seed = 11;
  const course = generateCourse(seed);
  const results = [];
  const game = createGame({ seed, onFinish: (result) => results.push(result) });

  point(game, 300, 200);
  point(game, 300, 200);
  point(game, panPoint(course[0].slot).x, 420);
  game.update(course[0].flight);
  assert.equal(game.getState().lives, 2);
  game.update(PANCAKE_FLIP.transition);

  flipAtCenter(game, course[1]);
  point(game, panPoint((course[1].slot + 1) % 3).x, 420);
  game.update(course[1].flight);
  assert.equal(game.getState().lives, 1);
  game.update(PANCAKE_FLIP.transition);

  point(game, 300, 200);
  game.update(1 / course[2].rate);
  assert.equal(game.getState().lives, 0);
  assert.equal(results.length, 1);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('invalid, cancelled, repeated and unrelated inputs stay harmless', () => {
  const game = createGame({ seed: 5 });
  for (const payload of [{}, { x: NaN, y: 200 }, { x: 20, y: 20 }, { x: Infinity, y: 420 }]) {
    game.input('primary-down', payload);
    game.input('primary-up', payload);
  }
  game.input('primary-cancel');
  game.input('key-down', { key: 'q' });
  game.input('key-down', { key: ' ', repeat: true });
  assert.equal(game.getState().phase, 'ready');
  assert.equal(game.getState().handled, 0);
  assert.equal(game.getState().lives, 3);
});

test('transition locks input and the next pancake resets its pan and charge', () => {
  const seed = 19;
  const course = generateCourse(seed);
  const game = createGame({ seed });
  flipAtCenter(game, course[0]);
  point(game, panPoint(course[0].slot).x, 420);
  game.update(course[0].flight);
  assert.equal(game.getState().phase, 'transition');
  point(game, 300, 200);
  game.input('key-down', { key: 'd' });
  assert.equal(game.getState().handled, 1);
  game.update(PANCAKE_FLIP.transition);
  assert.equal(game.getState().phase, 'ready');
  assert.equal(game.getState().charge, 0);
  assert.equal(game.getState().pan, 1);
});

test('invalid updates are ignored, timeout clamps and destroy stays silent', () => {
  const timed = [];
  const game = createGame({ seed: 12, onFinish: (result) => timed.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  game.update(999);
  assert.equal(timed.length, 1);
  assert.equal(timed[0].won, false);
  assert.equal(timed[0].elapsed, PANCAKE_FLIP.limit);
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
  state.course[0].slot = 99;
  assert.notEqual(game.getState().course[0].slot, 99);

  const good = { score: 900, elapsed: 30, won: false, hits: 6, handled: 8, lives: 1 };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 750 },
    { ...good, score: 950 },
    { ...good, hits: 7 },
    { ...good, handled: 5 },
    { ...good, lives: 2 },
    { ...good, won: true },
    { score: 1200, elapsed: 76, won: true, hits: 8, handled: 8, lives: 2 },
    { score: 450, elapsed: 20, won: false, hits: 3, handled: 4, lives: 2 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'drop' }), good);
});
