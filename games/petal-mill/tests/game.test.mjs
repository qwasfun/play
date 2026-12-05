import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame,
  generateRounds,
  millPoint,
  nextQuadrant,
  PETAL_MILL,
  quadrantAt,
} from '../src/index.js';
import { rules } from '../src/rules.js';

function completeRound(game, round, input = 'pointer') {
  let quadrant = 0;
  if (input === 'pointer') game.input('primary-down', millPoint(quadrant));
  for (let step = 0; step < PETAL_MILL.quarterTurns; step++) {
    if (step) game.update(0.18);
    quadrant = nextQuadrant(quadrant, round.direction);
    if (input === 'pointer') game.input('primary-move', millPoint(quadrant));
    else game.input('key-down', { key: round.direction > 0 ? 'ArrowRight' : 'a' });
  }
  if (input === 'pointer') game.input('primary-up', millPoint(quadrant));
}

function complete(game, seed, input = 'pointer') {
  const course = generateRounds(seed);
  course.forEach((round, index) => {
    completeRound(game, round, input);
    if (index < course.length - 1) game.update(PETAL_MILL.transition);
  });
}

test('seeded flower jars are deterministic, alternate direction and vary their palettes', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 240; seed++) {
    const course = generateRounds(seed);
    assert.deepEqual(course, generateRounds(seed));
    assert.equal(course.length, PETAL_MILL.rounds);
    course.forEach((round, index) => {
      assert.ok([1, -1].includes(round.direction));
      assert.ok(round.palette >= 0 && round.palette < 4);
      assert.equal(round.colors.length, 2);
      assert.ok(round.minGap > 0 && round.maxGap > round.minGap);
      if (index) {
        assert.equal(round.direction, -course[index - 1].direction);
        assert.notEqual(round.palette, course[index - 1].palette);
      }
    });
    signatures.add(course.map(({ direction, palette }) => `${direction}:${palette}`).join('|'));
  }
  assert.ok(signatures.size >= 20);
});

test('real circular pointer moves complete three jars and finish once', () => {
  const results = [];
  const game = createGame({ seed: 42, onFinish: (result) => results.push(result) });
  complete(game, 42);
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], {
    score: 1200,
    elapsed: results[0].elapsed,
    won: true,
    jars: 3,
    turns: 36,
    slips: 0,
  });
  assert.deepEqual(rules.validate(results[0]), []);
  const end = game.getState();
  game.update(999);
  game.input('primary-down', millPoint(0));
  assert.deepEqual(game.getState(), end);
});

test('left, right, A and D keys rotate in the requested direction', () => {
  const seed = 17;
  const game = createGame({ seed });
  complete(game, seed, 'keyboard');
  assert.equal(game.getState().won, true);
  assert.equal(game.getState().turns, 36);

  const clockwise = createGame({ seed: 17 });
  const direction = generateRounds(17)[0].direction;
  clockwise.input('key-down', { key: direction > 0 ? 'd' : 'ArrowLeft' });
  assert.equal(clockwise.getState().turns, 1);
});

test('pace that is too fast or too slow slips, then a steady segment recovers', () => {
  const seed = 8;
  const round = generateRounds(seed)[0];
  const game = createGame({ seed });
  const key = round.direction > 0 ? 'ArrowRight' : 'ArrowLeft';
  game.input('key-down', { key });
  game.input('key-down', { key });
  assert.equal(game.getState().turns, 1);
  assert.equal(game.getState().slips, 1);
  game.update(round.maxGap + 0.1);
  game.input('key-down', { key });
  assert.equal(game.getState().slips, 2);
  game.update(0.18);
  game.input('key-down', { key });
  assert.equal(game.getState().turns, 2);
});

test('wrong direction and starting away from the handle never add progress', () => {
  const seed = 9;
  const round = generateRounds(seed)[0];
  const game = createGame({ seed });
  game.input('primary-down', millPoint(2));
  game.input('primary-move', millPoint(3));
  assert.equal(game.getState().turns, 0);
  game.input('key-down', { key: round.direction > 0 ? 'ArrowLeft' : 'ArrowRight' });
  assert.equal(game.getState().turns, 0);
  assert.equal(game.getState().slips, 1);
});

test('invalid points, cancellation, unrelated keys and repeats stay harmless', () => {
  const game = createGame({ seed: 5 });
  for (const payload of [{}, { x: NaN, y: 242 }, { x: 300, y: 242 }, { x: Infinity, y: 242 }]) {
    game.input('primary-down', payload);
    game.input('primary-move', payload);
    game.input('primary-up', payload);
  }
  game.input('primary-cancel');
  game.input('key-down', { key: 'q' });
  game.input('key-down', { key: 'ArrowRight', repeat: true });
  assert.equal(game.getState().turns, 0);
  assert.equal(game.getState().slips, 0);
  assert.equal(quadrantAt({ x: 300, y: 242 }), null);
});

test('transition locks input and opens the next jar with a fresh handle', () => {
  const seed = 6;
  const course = generateRounds(seed);
  const game = createGame({ seed });
  completeRound(game, course[0]);
  assert.equal(game.getState().phase, 'transition');
  const turns = game.getState().turns;
  game.input('key-down', { key: 'ArrowRight' });
  assert.equal(game.getState().turns, turns);
  game.update(PETAL_MILL.transition);
  assert.equal(game.getState().roundIndex, 1);
  assert.equal(game.getState().wheel, 0);
  assert.equal(game.getState().steps, 0);
});

test('invalid time, timeout, snapshots and destroy stay honest', () => {
  const results = [];
  const game = createGame({ seed: 4, onFinish: (result) => results.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  const snapshot = game.getState();
  snapshot.course[0].colors[0] = '#000';
  assert.notEqual(game.getState().course[0].colors[0], '#000');
  game.update(999);
  assert.equal(results[0].elapsed, PETAL_MILL.limit);
  assert.deepEqual(rules.validate(results[0]), []);

  const quiet = [];
  const destroyed = createGame({ seed: 3, onFinish: (result) => quiet.push(result) });
  destroyed.destroy();
  destroyed.update(999);
  assert.equal(quiet.length, 0);
});

test('ranked rules reject forged scores, counters and early losses', () => {
  const good = { score: 1200, elapsed: 24, won: true, jars: 3, turns: 36, slips: 2 };
  assert.deepEqual(rules.validate(good), []);
  const partial = { score: 400, elapsed: 90, won: false, jars: 1, turns: 17, slips: 4 };
  assert.deepEqual(rules.validate(partial), []);
  for (const bad of [
    { ...good, score: 800 },
    { ...good, jars: 2 },
    { ...good, turns: 35 },
    { ...good, won: false },
    { ...partial, elapsed: 20 },
    { ...partial, turns: 11 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'drop' }), good);
});
