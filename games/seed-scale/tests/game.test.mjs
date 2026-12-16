import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SEED_SCALE,
  bagAt,
  bagLayout,
  createGame,
  generateRounds,
  inRect,
  weighBags,
} from '../src/index.js';
import { rules } from '../src/rules.js';

const drawingContext = new Proxy(
  {},
  {
    get: (_target, property) =>
      property === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {},
  },
);

function key(game, value, repeat = false) {
  game.input('key-down', { key: value, repeat });
}

function prepareTwoWeighs(game) {
  key(game, '1');
  key(game, 'a');
  key(game, '2');
  key(game, 'd');
  key(game, ' ');
  key(game, ' ');
}

test('seeded rounds are deterministic and cover 4, 6 and 8 bags', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 80; seed++) {
    const rounds = generateRounds(seed);
    assert.deepEqual(rounds, generateRounds(seed));
    assert.deepEqual(
      rounds.map((round) => round.count),
      SEED_SCALE.sizes,
    );
    assert.ok(rounds.every((round) => round.heavy >= 0 && round.heavy < round.count));
    signatures.add(rounds.map((round) => round.heavy).join(','));
  }
  assert.ok(signatures.size > 30);
  assert.notDeepEqual(generateRounds(12), generateRounds(13));
});

test('weighing reports tilt only for equal non-empty pans', () => {
  const round = { count: 6, heavy: 4 };
  assert.equal(weighBags(round, ['left', 'shelf', 'shelf', 'shelf', 'right', 'shelf']), 'right');
  assert.equal(weighBags(round, ['left', 'right', 'shelf', 'shelf', 'shelf', 'shelf']), 'balanced');
  assert.equal(weighBags(round, ['left', 'left', 'right', 'shelf', 'shelf', 'shelf']), 'invalid');
  assert.equal(weighBags(round, Array(6).fill('shelf')), 'invalid');
  assert.equal(weighBags(null, []), 'invalid');
});

test('keyboard completes all rounds and records a valid result', () => {
  const results = [];
  const game = createGame({ seed: 21, onFinish: (result) => results.push(result) });
  const rounds = generateRounds(21);
  rounds.forEach((round, index) => {
    prepareTwoWeighs(game);
    key(game, String(round.heavy + 1));
    key(game, 'Enter');
    if (index < rounds.length - 1) game.update(SEED_SCALE.transition + 0.05);
    assert.doesNotThrow(() => game.draw(drawingContext));
  });
  assert.equal(results.length, 1);
  assert.equal(results[0].score, 1200);
  assert.ok(Math.abs(results[0].elapsed - 1.7) < 1e-9);
  assert.equal(results[0].won, true);
  assert.equal(results[0].puzzles, 3);
  assert.equal(results[0].weighings, 6);
  assert.equal(results[0].guesses, 3);
  assert.equal(results[0].mistakes, 0);
  assert.deepEqual(rules.validate(results[0]), []);
  const end = game.getState();
  game.update(10);
  key(game, '1');
  assert.deepEqual(game.getState(), end);
});

test('pointer cycles bags, uses buttons and rejects premature guesses', () => {
  const game = createGame({ seed: 4 });
  const first = game.getState().positions[0];
  game.input('primary-down', first);
  assert.equal(game.getState().zones[0], 'left');
  const second = game.getState().positions[1];
  game.input('primary-down', second);
  game.input('primary-down', game.getState().positions[1]);
  assert.equal(game.getState().zones[1], 'right');
  game.input('primary-down', { x: 430, y: 410 });
  assert.equal(game.getState().guesses, 0);
  game.input('primary-down', { x: 170, y: 410 });
  assert.equal(game.getState().history.length, 1);
  game.input('primary-down', { x: 170, y: 410 });
  assert.equal(game.getState().history.length, 2);
});

test('keyboard selection, zone controls and repeats are bounded', () => {
  const game = createGame({ seed: 3 });
  key(game, '2');
  assert.equal(game.getState().selected, 1);
  key(game, 'a');
  assert.equal(game.getState().zones[1], 'left');
  key(game, 'd', true);
  assert.equal(game.getState().zones[1], 'left');
  key(game, 'd');
  assert.equal(game.getState().zones[1], 'right');
  key(game, 's');
  assert.equal(game.getState().zones[1], 'shelf');
  key(game, 'ArrowRight');
  assert.equal(game.getState().selected, 2);
  key(game, 'ArrowLeft');
  assert.equal(game.getState().selected, 1);
  key(game, '8');
  assert.equal(game.getState().selected, 1);
});

test('layout and hit helpers stay deterministic and reject bad points', () => {
  const zones = ['shelf', 'left', 'right', 'left'];
  const positions = bagLayout(4, zones);
  assert.deepEqual(positions, bagLayout(4, zones));
  assert.equal(bagAt(positions, positions[2]), 2);
  assert.equal(bagAt(positions, { x: -1, y: -1 }), -1);
  assert.equal(bagAt(positions, { x: NaN, y: 0 }), -1);
  assert.equal(inRect({ x: 20, y: 20 }, { x: 10, y: 10, width: 20, height: 20 }), true);
  assert.equal(inRect({}, { x: 0, y: 0, width: 10, height: 10 }), false);
});

test('wrong guess ends cleanly and timeout preserves partial score', () => {
  const failed = [];
  const wrong = createGame({ seed: 9, onFinish: (result) => failed.push(result) });
  prepareTwoWeighs(wrong);
  const heavy = generateRounds(9)[0].heavy;
  key(wrong, String(((heavy + 1) % 4) + 1));
  key(wrong, 'Enter');
  assert.equal(failed.length, 1);
  assert.equal(failed[0].mistakes, 1);
  assert.equal(failed[0].won, false);
  assert.deepEqual(rules.validate(failed[0]), []);

  const timed = [];
  const partial = createGame({ seed: 8, onFinish: (result) => timed.push(result) });
  prepareTwoWeighs(partial);
  key(partial, String(generateRounds(8)[0].heavy + 1));
  key(partial, 'Enter');
  partial.update(SEED_SCALE.transition + 0.05);
  for (const dt of [NaN, Infinity, -1, 0]) partial.update(dt);
  partial.update(999);
  assert.equal(timed[0].score, 400);
  assert.equal(timed[0].puzzles, 1);
  assert.equal(timed[0].elapsed, SEED_SCALE.limit);
  assert.deepEqual(rules.validate(timed[0]), []);

  const quiet = [];
  const destroyed = createGame({ seed: 1, onFinish: (result) => quiet.push(result) });
  destroyed.destroy();
  destroyed.update(999);
  assert.deepEqual(quiet, []);
});

test('ranked rules reject forged scores, counters and finish reasons', () => {
  const good = {
    score: 1200,
    elapsed: 40,
    won: true,
    puzzles: 3,
    weighings: 6,
    guesses: 3,
    mistakes: 0,
  };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 800 },
    { ...good, puzzles: 2 },
    { ...good, weighings: 5 },
    { ...good, guesses: 2 },
    { ...good, mistakes: 1 },
    { ...good, won: false },
    { ...good, elapsed: 151 },
    { score: 400, elapsed: 30, won: false, puzzles: 1, weighings: 2, guesses: 1, mistakes: 0 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'seed' }), good);
});
