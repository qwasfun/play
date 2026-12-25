import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/index.js';
import {
  CHANCES,
  LIMIT,
  REST,
  START_X,
  STOPS,
  inStation,
  makeRoute,
  stoppingDistance,
} from '../src/mechanics.js';
import { rules } from '../src/rules.js';

const key = (game, value, repeat = false) => game.input('key-down', { key: value, repeat });
const tap = (game, x = 300, y = 393) => game.input('primary-down', { x, y });

function approach(game, station) {
  const distance = stoppingDistance(station.speed, station.grip);
  game.update((station.center - START_X - distance) / station.speed);
}

test('seeded station geometry always gives a reachable braking window', () => {
  for (let seed = 0; seed < 128; seed++) {
    const route = makeRoute(seed);
    assert.deepEqual(route, makeRoute(seed));
    assert.equal(route.length, STOPS);
    for (const station of route) {
      const lead =
        station.center - station.width / 2 - stoppingDistance(station.speed, station.grip);
      assert.ok(lead > START_X);
      assert.ok(stoppingDistance(station.speed, station.grip) > station.width / 2);
    }
  }
  assert.ok(stoppingDistance(170, 145) > stoppingDistance(170, 215));
  assert.ok(inStation(326, { center: 350, width: 48 }));
  assert.equal(inStation(325.99, { center: 350, width: 48 }), false);
});

test('keyboard and pointer stop precisely at the preview marker', () => {
  const seed = 42;
  const game = createGame({ seed });
  const station = makeRoute(seed)[0];
  tap(game, 60, 200);
  key(game, 'x');
  key(game, ' ', true);
  assert.equal(game.getState().phase, 'coast');
  approach(game, station);
  assert.match(game.getState().hint, /现在刹车/);
  tap(game);
  key(game, 'ArrowDown');
  assert.equal(game.getState().phase, 'brake');
  for (let i = 0; i < Math.ceil((station.speed / station.grip) * 60); i++) game.update(1 / 60);
  assert.equal(game.getState().score, 100);
  assert.ok(Math.abs(station.center - game.getState().x) < 1e-8);
});

test('early stop, overshooting under braking and skipping the brake consume chances', () => {
  const results = [];
  const game = createGame({ onFinish: (result) => results.push(result) });
  const station = makeRoute()[0];
  key(game, 'Enter');
  game.update(station.speed / station.grip + REST + 0.01);
  assert.match(game.getState().extra, /剩 2 次/);
  game.update((station.center - game.getState().x) / station.speed);
  key(game, 'ArrowDown');
  game.update(station.speed / station.grip + REST + 0.01);
  assert.match(game.getState().extra, /剩 1 次/);
  game.update(5);
  assert.equal(results.length, 1);
  assert.deepEqual(rules.validate(results[0]), []);
  assert.equal(results[0].misses, CHANCES);
  assert.equal(results[0].score, 0);
});

test('all twelve stops end the game once with maximum score', () => {
  const seed = 37;
  const results = [];
  const game = createGame({ seed, onFinish: (result) => results.push(result) });
  for (const [index, station] of makeRoute(seed).entries()) {
    approach(game, station);
    if (index % 2) tap(game);
    else key(game, ' ');
    game.update(station.speed / station.grip);
    assert.equal(game.getState().score, (index + 1) * 100);
    game.update(REST);
  }
  game.update(LIMIT);
  assert.equal(results.length, 1);
  assert.equal(results[0].won, true);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('validates score, win and terminal conditions together', () => {
  const loss = { score: 500, stops: 5, misses: 1, elapsed: LIMIT, won: false };
  assert.deepEqual(rules.validate(loss), []);
  for (const invalid of [
    { ...loss, score: 450 },
    { ...loss, score: 600 },
    { ...loss, elapsed: 12 },
    { ...loss, won: true },
    { ...loss, score: 1200, stops: 12, misses: 3, won: true },
  ])
    assert.ok(rules.validate(invalid).length);
});
