import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/index.js';
import { LIMIT, countDrops, cupPoint, edgeAt, edgePoint, makeTrays } from '../src/mechanics.js';
import { rules } from '../src/rules.js';

const key = (game, value, repeat = false) => game.input('key-down', { key: value, repeat });
const tap = (game, tray, index) => game.input('primary-down', edgePoint(tray, index));

test('a flip transfers exactly one drop between the connected cups', () => {
  const edges = [
    { a: 0, b: 1 },
    { a: 1, b: 2 },
  ];
  assert.deepEqual(countDrops(3, edges, [true, false]), [0, 2, 0]);
  assert.deepEqual(countDrops(3, edges, [false, false]), [1, 1, 0]);
});

test('the seeded trays grow, conserve drops and start multiple flips away from the solution', () => {
  for (let seed = 0; seed < 128; seed++) {
    const course = makeTrays(seed);
    assert.deepEqual(course, makeTrays(seed));
    assert.deepEqual(
      course.map((tray) => tray.size),
      [6, 9, 12],
    );
    assert.deepEqual(
      course.map((tray) => tray.flow.filter((v, i) => v !== tray.answer[i]).length),
      [3, 5, 8],
    );
    for (const tray of course) {
      assert.equal(
        tray.target.reduce((sum, value) => sum + value, 0),
        tray.edges.length,
      );
      assert.deepEqual(countDrops(tray.size, tray.edges, tray.answer), tray.target);
      for (const [index] of tray.edges.entries()) {
        const { x, y } = edgePoint(tray, index);
        assert.equal(edgeAt(tray, x, y), index);
      }
    }
  }
});

test('all three trays of a sample seed have exactly one orientation matching the targets', () => {
  for (const tray of makeTrays(19)) {
    let matches = 0;
    for (let mask = 0; mask < 1 << tray.edges.length; mask++) {
      const flow = tray.edges.map((_, i) => (mask & (1 << i)) !== 0);
      if (countDrops(tray.size, tray.edges, flow).every((n, i) => n === tray.target[i])) matches++;
    }
    assert.equal(matches, 1);
  }
});

test('taps and keyboard agree, cup taps and repeats have no effect, and undo restores the flow', () => {
  const seed = 11;
  const board = makeTrays(seed)[0];
  const game = createGame({ seed });
  const original = game.getState().flow;
  game.input('primary-down', cupPoint(board, 0));
  key(game, ' ', true);
  assert.deepEqual(game.getState().flow, original);
  key(game, 'ArrowLeft');
  assert.equal(game.getState().selected, board.edges.length - 1);
  key(game, 'ArrowRight');
  key(game, 'Enter');
  assert.equal(game.getState().flow[0], !original[0]);
  key(game, 'z');
  assert.deepEqual(game.getState().flow, original);
  tap(game, board, 0);
  assert.equal(game.getState().flow[0], !original[0]);
  game.input('undo');
  assert.deepEqual(game.getState().flow, original);
});

function complete(game, tray) {
  for (const [i, direction] of tray.flow.entries()) {
    if (direction !== tray.answer[i]) tap(game, tray, i);
  }
}

test('completion and timeout settle once and validate points against completed trays', () => {
  const seed = 37;
  const course = makeTrays(seed);
  const results = [];
  const game = createGame({ seed, onFinish: (result) => results.push(result) });
  for (const [i, tray] of course.entries()) {
    complete(game, tray);
    assert.equal(game.getState().score, 400 * (i + 1));
    game.input('undo');
    assert.deepEqual(game.getState().counts, tray.target);
    game.update(0.6);
  }
  game.update(LIMIT);
  assert.equal(results.length, 1);
  assert.equal(results[0].won, true);
  assert.deepEqual(rules.validate(results[0]), []);
  const partial = createGame({ seed, onFinish: (result) => results.push(result) });
  complete(partial, course[0]);
  partial.update(LIMIT);
  assert.deepEqual(results[1], { score: 400, elapsed: LIMIT, won: false, trays: 1 });
  assert.deepEqual(rules.validate(results[1]), []);
  assert.ok(rules.validate({ ...results[1], score: 800 }).length);
  assert.ok(rules.validate({ ...results[1], elapsed: 15 }).length);
});
