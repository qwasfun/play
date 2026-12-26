import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/index.js';
import { LIMIT, directions, makeCourse, padPoint, slide } from '../src/mechanics.js';
import { solve } from '../qa/playthrough.mjs';
import { rules } from '../src/rules.js';

const tap = (game, move) => game.input('primary-down', padPoint(move));
const key = (game, value, repeat = false) => game.input('key-down', { key: value, repeat });

test('slide stops before a rock or an edge, and only lights a lantern at the destination', () => {
  const board = {
    size: 4,
    tiles: [...('....' + '.#..' + '....' + '....')],
    lights: [2, 7],
  };
  assert.deepEqual(slide(board, 0, 0, directions[3]), { position: 3, mask: 0 });
  assert.deepEqual(slide(board, 3, 0, directions[2]), { position: 15, mask: 0 });
  assert.deepEqual(slide(board, 4, 0, directions[3]), { position: 4, mask: 0 });
  assert.deepEqual(slide(board, 6, 1, directions[3]), { position: 7, mask: 3 });
});

test('seeded rotations and reflections preserve three progressively harder solutions', () => {
  for (let seed = 0; seed < 128; seed++) {
    const course = makeCourse(seed);
    assert.deepEqual(course, makeCourse(seed));
    assert.deepEqual(
      course.map((board) => board.lights.length),
      [1, 2, 3],
    );
    assert.deepEqual(
      course.map((board) => solve(board).length),
      [5, 8, 13],
    );
    for (const board of course) {
      const end = solve(board).reduce(
        ({ position, mask }, move) => slide(board, position, mask, directions[move]),
        { position: board.start, mask: 0 },
      );
      assert.deepEqual(end, { position: board.goal, mask: board.all });
    }
  }
});

test('pointer and keyboard respect bounds, repeats, active sliding, and undo lamp state', () => {
  const game = createGame({ seed: 42 });
  const board = makeCourse(42)[0];
  const route = solve(board);
  const initial = game.getState();
  key(game, directions[route[0]].key, true);
  game.input('primary-down', { x: 301, y: 250 });
  assert.deepEqual(game.getState(), initial);
  tap(game, route[0]);
  assert.equal(game.getState().sliding, true);
  key(game, 'z');
  key(game, directions[route[1]].key);
  game.update(0.2);
  const first = slide(board, board.start, 0, directions[route[0]]);
  assert.equal(game.getState().position, first.position);
  for (const move of route.slice(1)) {
    const previous = game.getState();
    key(game, directions[move].letter);
    game.update(0.2);
    if (game.getState().mask !== previous.mask) {
      game.input('undo');
      assert.equal(game.getState().mask, previous.mask);
      assert.equal(game.getState().position, previous.position);
      assert.match(game.getState().hint, /已退回/);
      return;
    }
  }
  assert.fail('at least one slide should light the lantern');
});

test('each homecoming awards points once, and the third finishes the game', () => {
  const results = [];
  const seed = 0;
  const game = createGame({ seed, onFinish: (result) => results.push(result) });
  const course = makeCourse(seed);
  for (let i = 0; i < 3; i++) {
    for (const move of solve(course[i])) {
      tap(game, move);
      game.update(0.2);
    }
    assert.equal(game.getState().score, 400 * (i + 1));
    game.input('undo');
    assert.equal(game.getState().position, course[i].goal);
    game.update(0.6);
  }
  game.update(LIMIT);
  assert.equal(results.length, 1);
  assert.equal(results[0].won, true);
  assert.deepEqual(rules.validate(results[0]), []);
});

test('timeout preserves completed-board points and ranking validates the terminal state', () => {
  const results = [];
  const game = createGame({ seed: 0, onFinish: (result) => results.push(result) });
  for (const move of solve(makeCourse()[0])) {
    tap(game, move);
    game.update(0.2);
  }
  game.update(LIMIT + 1);
  assert.deepEqual(results, [{ score: 400, elapsed: LIMIT, won: false, boards: 1 }]);
  assert.deepEqual(rules.validate(results[0]), []);
  assert.ok(rules.validate({ ...results[0], score: 800 }).length);
  assert.ok(rules.validate({ ...results[0], won: true }).length);
  assert.ok(rules.validate({ ...results[0], elapsed: 30 }).length);
});
