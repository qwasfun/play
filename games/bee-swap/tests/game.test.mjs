import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMove,
  beePoint,
  BEE_SWAP,
  createGame,
  generateRounds,
  goalBoard,
  initialBoard,
  legalMoves,
  minimumMoves,
  solveBoard,
} from '../src/index.js';
import { rules } from '../src/rules.js';

function click(game, round, index) {
  const point = beePoint(round, index);
  game.input('primary-down', point);
  game.input('primary-up', point);
}

test('seeded bridges are deterministic, visually varied and increase from two to four bees', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 240; seed++) {
    const rounds = generateRounds(seed);
    assert.deepEqual(rounds, generateRounds(seed));
    assert.deepEqual(
      rounds.map(({ size }) => size),
      BEE_SWAP.sizes,
    );
    rounds.forEach((round, index) => {
      assert.ok(round.palette >= 0 && round.palette < 4);
      assert.equal(round.colors.length, 2);
      if (index) assert.notEqual(round.palette, rounds[index - 1].palette);
    });
    signatures.add(rounds.map(({ palette }) => palette).join(''));
  }
  assert.ok(signatures.size >= 20);
});

test('breadth-first plans are legal, optimal and finish every bridge', () => {
  assert.deepEqual(
    BEE_SWAP.sizes.map((size) => solveBoard(size).length),
    [8, 15, 24],
  );
  assert.equal(minimumMoves(), 47);
  for (const size of BEE_SWAP.sizes) {
    let board = initialBoard(size);
    for (const move of solveBoard(size)) {
      assert.ok(legalMoves(board).some(({ from, to }) => from === move.from && to === move.to));
      board = applyMove(board, move);
    }
    assert.deepEqual(board, goalBoard(size));
  }
});

test('real pointer taps solve all three bridges and finish once', () => {
  const seed = 42;
  const rounds = generateRounds(seed);
  const results = [];
  const game = createGame({ seed, onFinish: (result) => results.push(result) });
  rounds.forEach((round, roundIndex) => {
    solveBoard(round.size).forEach(({ from }) => click(game, round, from));
    if (roundIndex < rounds.length - 1) game.update(BEE_SWAP.transition);
  });
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], {
    score: 1200,
    elapsed: results[0].elapsed,
    won: true,
    rounds: 3,
    moves: 47,
  });
  assert.deepEqual(rules.validate(results[0]), []);
  const end = game.getState();
  game.update(999);
  click(game, rounds.at(-1), 0);
  assert.deepEqual(game.getState(), end);
});

test('keyboard selection and confirmation solve a complete seeded run', () => {
  const seed = 17;
  const game = createGame({ seed });
  for (const [roundIndex, round] of generateRounds(seed).entries()) {
    let cursor = round.size - 1;
    for (const { from, to } of solveBoard(round.size)) {
      while (cursor < from) {
        game.input('key-down', { key: 'ArrowRight' });
        cursor++;
      }
      while (cursor > from) {
        game.input('key-down', { key: 'a' });
        cursor--;
      }
      game.input('key-down', { key: roundIndex % 2 ? 'Enter' : 'Space' });
      cursor = to;
    }
    if (roundIndex < BEE_SWAP.rounds - 1) game.update(BEE_SWAP.transition);
  }
  assert.equal(game.getState().won, true);
  assert.equal(game.getState().score, 1200);
});

test('bees only move forward one step or jump exactly one occupied space', () => {
  const board = initialBoard(3);
  const moves = legalMoves(board);
  assert.deepEqual(
    moves.map(({ from, to, distance }) => [from, to, distance]),
    [
      [1, 3, 2],
      [2, 3, 1],
      [4, 3, 1],
      [5, 3, 2],
    ],
  );
  assert.equal(applyMove(board, { from: 2, to: 1 }), null);
  assert.equal(applyMove(board, { from: 0, to: 3 }), null);
  const stepped = applyMove(
    board,
    moves.find(({ from, distance }) => from === 2 && distance === 1),
  );
  assert.ok(
    legalMoves(stepped).some(({ from, to, distance }) => from === 4 && to === 2 && distance === 2),
  );
});

test('invalid cells, cancelled input, unrelated keys and repeats stay harmless', () => {
  const game = createGame({ seed: 5 });
  const start = game.getState();
  for (const payload of [{}, { x: NaN, y: 264 }, { x: 20, y: 20 }, { x: Infinity, y: 264 }]) {
    game.input('primary-down', payload);
    game.input('primary-up', payload);
  }
  game.input('primary-cancel');
  game.input('key-down', { key: 'q' });
  game.input('key-down', { key: ' ', repeat: true });
  assert.deepEqual(game.getState().board, start.board);
  assert.equal(game.getState().moves, 0);
});

test('undo restores the bridge without erasing the honest move counter', () => {
  const seed = 4;
  const round = generateRounds(seed)[0];
  const game = createGame({ seed });
  const before = game.getState().board;
  click(game, round, solveBoard(round.size)[0].from);
  assert.equal(game.getState().moves, 1);
  game.input('key-down', { key: 'z' });
  assert.deepEqual(game.getState().board, before);
  assert.equal(game.getState().moves, 1);
  game.input('undo');
  assert.equal(game.getState().moves, 1);
});

test('transition locks input and opens the next bridge cleanly', () => {
  const seed = 8;
  const rounds = generateRounds(seed);
  const game = createGame({ seed });
  solveBoard(rounds[0].size).forEach(({ from }) => click(game, rounds[0], from));
  assert.equal(game.getState().phase, 'transition');
  const locked = game.getState().board;
  click(game, rounds[0], 0);
  game.input('undo');
  assert.deepEqual(game.getState().board, locked);
  game.update(BEE_SWAP.transition);
  assert.equal(game.getState().roundIndex, 1);
  assert.deepEqual(game.getState().board, initialBoard(rounds[1].size));
  assert.equal(game.getState().history.length, 0);
});

test('invalid time, timeout, snapshots, destroy and ranked rules remain honest', () => {
  const results = [];
  const game = createGame({ seed: 4, onFinish: (result) => results.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  const snapshot = game.getState();
  snapshot.board[0] = 99;
  snapshot.round.colors[0] = '#000';
  snapshot.legal[0].from = 99;
  assert.notEqual(game.getState().board[0], 99);
  assert.notEqual(game.getState().round.colors[0], '#000');
  assert.notEqual(game.getState().legal[0].from, 99);
  game.update(999);
  assert.equal(results[0].elapsed, BEE_SWAP.limit);
  assert.deepEqual(rules.validate(results[0]), []);

  const quiet = [];
  const destroyed = createGame({ seed: 4, onFinish: (result) => quiet.push(result) });
  destroyed.destroy();
  destroyed.update(999);
  assert.equal(quiet.length, 0);

  const good = { score: 1200, elapsed: 60, won: true, rounds: 3, moves: 47 };
  assert.deepEqual(rules.validate(good), []);
  const partial = { score: 400, elapsed: 180, won: false, rounds: 1, moves: 8 };
  assert.deepEqual(rules.validate(partial), []);
  for (const bad of [
    { ...good, score: 800 },
    { ...good, rounds: 2 },
    { ...good, moves: 46 },
    { ...good, won: false },
    { ...partial, elapsed: 20 },
    { ...partial, score: 800 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
});
