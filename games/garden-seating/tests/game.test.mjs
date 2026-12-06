import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame,
  GARDEN_SEATING,
  generateRounds,
  matchesClue,
  minimumSwaps,
  seatPoint,
  solutionSwaps,
  solvePuzzle,
} from '../src/index.js';
import { rules } from '../src/rules.js';

function click(game, seat) {
  const point = seatPoint(seat);
  game.input('primary-down', point);
  game.input('primary-up', point);
}

test('seeded tables are deterministic, varied, uniquely solvable and need real rearranging', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 240; seed++) {
    const rounds = generateRounds(seed);
    assert.deepEqual(rounds, generateRounds(seed));
    assert.equal(rounds.length, GARDEN_SEATING.rounds);
    assert.equal(new Set(rounds.map(({ target }) => target.join())).size, rounds.length);
    rounds.forEach((round) => {
      assert.equal(new Set(round.target).size, GARDEN_SEATING.seats);
      assert.equal(new Set(round.start).size, GARDEN_SEATING.seats);
      assert.ok(minimumSwaps(round.start, round.target) >= 2);
      assert.deepEqual(solvePuzzle(round.clues), [round.target]);
      assert.ok(round.clues.every((entry) => matchesClue(round.target, entry)));
      assert.ok(round.palette >= 0 && round.palette < 4);
    });
    signatures.add(rounds.map(({ target }) => target.join('-')).join('/'));
  }
  assert.ok(signatures.size >= 150);
});

test('solution swaps are legal and reach the unique clue answer', () => {
  for (let seed = 0; seed < 80; seed++) {
    for (const round of generateRounds(seed)) {
      const board = [...round.start];
      const plan = solutionSwaps(board, round.target);
      assert.equal(plan.length, minimumSwaps(round.start, round.target));
      assert.ok(plan.length >= 2 && plan.length <= 3);
      for (const { from, to } of plan) {
        assert.ok(from >= 0 && from < 4 && to >= 0 && to < 4 && from !== to);
        [board[from], board[to]] = [board[to], board[from]];
      }
      assert.deepEqual(board, round.target);
    }
  }
});

test('real pointer taps arrange all three tables and finish once', () => {
  const seed = 42;
  const rounds = generateRounds(seed);
  const results = [];
  const game = createGame({ seed, onFinish: (result) => results.push(result) });
  let expectedSwaps = 0;
  rounds.forEach((round, roundIndex) => {
    for (const { from, to } of solutionSwaps(round.start, round.target)) {
      click(game, from);
      click(game, to);
      expectedSwaps++;
    }
    if (roundIndex < rounds.length - 1) game.update(GARDEN_SEATING.transition);
  });
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], {
    score: 1200,
    elapsed: results[0].elapsed,
    won: true,
    tables: 3,
    swaps: expectedSwaps,
  });
  assert.deepEqual(rules.validate(results[0]), []);
  const end = game.getState();
  game.update(999);
  click(game, 0);
  assert.deepEqual(game.getState(), end);
});

test('keyboard selection, picking and confirmation solve a full seeded run', () => {
  const seed = 17;
  const game = createGame({ seed });
  for (const [roundIndex, round] of generateRounds(seed).entries()) {
    let cursor = 0;
    for (const { from, to } of solutionSwaps(round.start, round.target)) {
      while (cursor < from) {
        game.input('key-down', { key: 'ArrowRight' });
        cursor++;
      }
      while (cursor > from) {
        game.input('key-down', { key: 'a' });
        cursor--;
      }
      game.input('key-down', { key: roundIndex % 2 ? 'Enter' : 'Space' });
      while (cursor < to) {
        game.input('key-down', { key: 'd' });
        cursor++;
      }
      while (cursor > to) {
        game.input('key-down', { key: 'ArrowLeft' });
        cursor--;
      }
      game.input('key-down', { key: ' ' });
    }
    if (roundIndex < GARDEN_SEATING.rounds - 1) game.update(GARDEN_SEATING.transition);
  }
  assert.equal(game.getState().won, true);
  assert.equal(game.getState().score, 1200);
});

test('selecting the same guest cancels while undo restores the previous seating', () => {
  const seed = 9;
  const round = generateRounds(seed)[0];
  const game = createGame({ seed });
  click(game, 0);
  assert.equal(game.getState().selected, 0);
  click(game, 0);
  assert.equal(game.getState().selected, null);
  const before = game.getState().board;
  const [{ from, to }] = solutionSwaps(round.start, round.target);
  click(game, from);
  click(game, to);
  assert.equal(game.getState().swaps, 1);
  game.input('key-down', { key: 'z' });
  assert.deepEqual(game.getState().board, before);
  assert.equal(game.getState().swaps, 1);
  game.input('undo');
  assert.equal(game.getState().swaps, 1);
});

test('invalid points, cancelled input, unrelated keys and repeats stay harmless', () => {
  const game = createGame({ seed: 5 });
  const start = game.getState();
  for (const payload of [{}, { x: NaN, y: 270 }, { x: 20, y: 20 }, { x: Infinity, y: 270 }]) {
    game.input('primary-down', payload);
    game.input('primary-up', payload);
  }
  game.input('primary-cancel');
  game.input('key-down', { key: 'q' });
  game.input('key-down', { key: ' ', repeat: true });
  assert.deepEqual(game.getState().board, start.board);
  assert.equal(game.getState().swaps, 0);
  assert.equal(game.getState().selected, null);
});

test('transition locks input and opens the next table cleanly', () => {
  const seed = 8;
  const rounds = generateRounds(seed);
  const game = createGame({ seed });
  solutionSwaps(rounds[0].start, rounds[0].target).forEach(({ from, to }) => {
    click(game, from);
    click(game, to);
  });
  assert.equal(game.getState().phase, 'transition');
  const locked = game.getState().board;
  click(game, 0);
  game.input('undo');
  assert.deepEqual(game.getState().board, locked);
  game.update(GARDEN_SEATING.transition);
  assert.equal(game.getState().roundIndex, 1);
  assert.deepEqual(game.getState().board, rounds[1].start);
  assert.equal(game.getState().history.length, 0);
});

test('snapshots are isolated and destroy remains quiet', () => {
  const game = createGame({ seed: 4 });
  const snapshot = game.getState();
  snapshot.board[0] = 'ghost';
  snapshot.round.start[0] = 'ghost';
  snapshot.round.target[0] = 'ghost';
  snapshot.round.clues[0].text = 'changed';
  snapshot.history.push(['ghost']);
  const fresh = game.getState();
  assert.notEqual(fresh.board[0], 'ghost');
  assert.notEqual(fresh.round.start[0], 'ghost');
  assert.notEqual(fresh.round.target[0], 'ghost');
  assert.notEqual(fresh.round.clues[0].text, 'changed');
  assert.equal(fresh.history.length, 0);

  const quiet = [];
  const destroyed = createGame({ seed: 4, onFinish: (result) => quiet.push(result) });
  destroyed.destroy();
  destroyed.update(999);
  assert.equal(quiet.length, 0);
});

test('invalid time, timeout and ranked result rules remain honest', () => {
  const results = [];
  const game = createGame({ seed: 4, onFinish: (result) => results.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  game.update(999);
  assert.equal(results[0].elapsed, GARDEN_SEATING.limit);
  assert.deepEqual(rules.validate(results[0]), []);

  const good = { score: 1200, elapsed: 45, won: true, tables: 3, swaps: 6 };
  const partial = { score: 400, elapsed: 180, won: false, tables: 1, swaps: 2 };
  assert.deepEqual(rules.validate(good), []);
  assert.deepEqual(rules.validate(partial), []);
  for (const bad of [
    { ...good, score: 800 },
    { ...good, tables: 2 },
    { ...good, swaps: 5 },
    { ...good, won: false },
    { ...partial, elapsed: 20 },
    { ...partial, score: 800 },
    { ...partial, swaps: 1 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
});
