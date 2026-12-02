import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMove,
  canMove,
  createGame,
  GARDEN_TRAFFIC,
  generateBoards,
  minimumMoves,
  occupied,
  solveBoard,
} from '../src/index.js';
import { rules } from '../src/rules.js';

const pointForCar = (car) => ({
  x:
    GARDEN_TRAFFIC.boardX +
    (car.col + (car.axis === 'h' ? car.length / 2 : 0.5)) * GARDEN_TRAFFIC.cell,
  y:
    GARDEN_TRAFFIC.boardY +
    (car.row + (car.axis === 'v' ? car.length / 2 : 0.5)) * GARDEN_TRAFFIC.cell,
});
const pointForDirection = (car, delta) => ({
  x: car.axis === 'h' ? (delta < 0 ? 160 : 440) : delta < 0 ? 258 : 342,
  y: GARDEN_TRAFFIC.controlY,
});
const pointerMove = (game, cars, index, delta) => {
  game.input('primary-down', pointForCar(cars[index]));
  game.input('primary-down', pointForDirection(cars[index], delta));
  applyMove(cars, index, delta);
};

test('seeded boards are deterministic, rotated and always valid', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 120; seed++) {
    const boards = generateBoards(seed);
    assert.deepEqual(boards, generateBoards(seed));
    assert.equal(boards.length, GARDEN_TRAFFIC.rounds);
    assert.equal(new Set(boards.map((board) => board.name)).size, boards.length);
    for (const board of boards) {
      const cells = occupied(board.cars);
      assert.equal(
        cells.size,
        board.cars.reduce((sum, car) => sum + car.length, 0),
      );
      for (const car of board.cars) {
        assert.ok(['h', 'v'].includes(car.axis));
        assert.ok(car.row >= 0 && car.col >= 0);
        assert.ok(car.row + (car.axis === 'v' ? car.length - 1 : 0) < GARDEN_TRAFFIC.size);
        assert.ok(car.col + (car.axis === 'h' ? car.length - 1 : 0) < GARDEN_TRAFFIC.size);
      }
    }
    signatures.add(boards.map((board) => board.name).join(','));
  }
  assert.equal(signatures.size, 3);
});

test('breadth-first plans are legal, optimal and solve every garden', () => {
  for (const board of generateBoards('solver')) {
    const cars = board.cars.map((car) => ({ ...car }));
    const plan = solveBoard(board);
    assert.ok(plan.length >= 3);
    for (const [index, delta] of plan) {
      assert.equal(canMove(cars, index, delta), true);
      assert.equal(applyMove(cars, index, delta), true);
    }
    assert.equal(cars[0].col, GARDEN_TRAFFIC.size - cars[0].length);
  }
  assert.ok(minimumMoves() >= 12);
});

test('real pointer selections solve all three gardens and finish once', () => {
  const results = [];
  const game = createGame({ seed: 42, onFinish: (result) => results.push(result) });
  for (const [round, board] of generateBoards(42).entries()) {
    const cars = board.cars.map((car) => ({ ...car }));
    for (const [index, delta] of solveBoard(board)) pointerMove(game, cars, index, delta);
    if (round < GARDEN_TRAFFIC.rounds - 1) game.update(1);
  }
  assert.equal(results.length, 1);
  assert.equal(results[0].score, 1200);
  assert.equal(results[0].won, true);
  assert.equal(results[0].rounds, 3);
  assert.deepEqual(rules.validate(results[0]), []);
  game.update(999);
  assert.equal(results.length, 1);
});

test('keyboard selection and direction keys complete a seeded run', () => {
  const game = createGame({ seed: 17 });
  for (const [round, board] of generateBoards(17).entries()) {
    let selected = 0;
    for (const [index, delta] of solveBoard(board)) {
      while (selected !== index) {
        game.input('key-down', { key: 'Space' });
        selected = (selected + 1) % board.cars.length;
      }
      const car = game.getState().cars[index];
      const key =
        car.axis === 'h' ? (delta < 0 ? 'a' : 'ArrowRight') : delta < 0 ? 'w' : 'ArrowDown';
      game.input('key-down', { key });
    }
    if (round < GARDEN_TRAFFIC.rounds - 1) game.update(1);
  }
  assert.equal(game.getState().won, true);
  assert.equal(game.getState().score, 1200);
});

test('wrong axes, collisions, bounds and invalid pointers are refused', () => {
  const game = createGame({ seed: 'blocked' });
  const before = game.getState();
  game.input('primary-down', { x: NaN, y: 100 });
  game.input('primary-down', { x: 10, y: 10 });
  game.input('key-down', { key: 'ArrowUp' });
  assert.equal(game.getState().moves, 0);
  assert.deepEqual(game.getState().cars, before.cars);
  const board = generateBoards('blocked')[0];
  const cars = board.cars.map((car) => ({ ...car }));
  assert.equal(canMove(cars, -1, 1), false);
  assert.equal(canMove(cars, 0, 0), false);
});

test('undo restores positions without erasing the honest move counter', () => {
  const game = createGame({ seed: 4 });
  const board = generateBoards(4)[0];
  const [index, delta] = solveBoard(board)[0];
  const cars = board.cars.map((car) => ({ ...car }));
  const before = game.getState().cars;
  pointerMove(game, cars, index, delta);
  assert.equal(game.getState().moves, 1);
  game.input('key-down', { key: 'z' });
  assert.deepEqual(game.getState().cars, before);
  assert.equal(game.getState().moves, 1);
});

test('transition locks input and opens the next garden cleanly', () => {
  const game = createGame({ seed: 8 });
  const boards = generateBoards(8);
  const cars = boards[0].cars.map((car) => ({ ...car }));
  for (const [index, delta] of solveBoard(boards[0])) pointerMove(game, cars, index, delta);
  assert.equal(game.getState().phase, 'transition');
  const locked = game.getState().cars;
  game.input('key-down', { key: 'ArrowRight' });
  assert.deepEqual(game.getState().cars, locked);
  game.update(1);
  assert.equal(game.getState().roundIndex, 1);
  assert.equal(game.getState().history.length, 0);
});

test('invalid time, timeout, snapshots, destroy and ranked validation stay honest', () => {
  const results = [];
  const game = createGame({ seed: 4, onFinish: (result) => results.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  const snapshot = game.getState();
  snapshot.cars[0].col = 99;
  assert.notEqual(game.getState().cars[0].col, 99);
  game.update(999);
  assert.equal(results[0].elapsed, GARDEN_TRAFFIC.limit);
  assert.deepEqual(rules.validate(results[0]), []);
  const quiet = [];
  const destroyed = createGame({ seed: 4, onFinish: (result) => quiet.push(result) });
  destroyed.destroy();
  destroyed.update(999);
  assert.equal(quiet.length, 0);
  const good = { score: 1200, elapsed: 40, won: true, rounds: 3, moves: minimumMoves() };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 800 },
    { ...good, rounds: 2 },
    { ...good, moves: minimumMoves() - 1 },
    { ...good, won: false },
    { score: 400, elapsed: 30, won: false, rounds: 1, moves: 10 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
});
