import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, generateRounds, minimumMoves, POT_HANOI, solveRound } from '../src/index.js';
import { rules } from '../src/rules.js';

const point = (peg) => ({ x: POT_HANOI.pegXs[peg], y: 240 });
const click = (game, peg) => {
  game.input('primary-down', point(peg));
  game.input('primary-up', point(peg));
};
const playMove = (game, from, to) => (click(game, from), click(game, to));

test('seeded rounds are deterministic, varied and always name three different pegs', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 240; seed++) {
    const rounds = generateRounds(seed);
    assert.deepEqual(rounds, generateRounds(seed));
    assert.equal(rounds.length, POT_HANOI.rounds);
    rounds.forEach((round, index) => {
      assert.equal(round.disks, POT_HANOI.diskCounts[index]);
      assert.deepEqual(new Set([round.start, round.target, round.spare]).size, 3);
    });
    signatures.add(JSON.stringify(rounds));
  }
  assert.ok(signatures.size >= 6);
});

test('generated optimal plans are legal and have the exact minimum length', () => {
  for (let seed = 0; seed < 50; seed++) {
    for (const round of generateRounds(seed)) {
      const stacks = [[], [], []];
      stacks[round.start] = Array.from({ length: round.disks }, (_, i) => round.disks - i);
      const plan = solveRound(round);
      assert.equal(plan.length, 2 ** round.disks - 1);
      for (const [from, to] of plan) {
        const disk = stacks[from].pop();
        assert.ok(disk);
        assert.ok(stacks[to].at(-1) === undefined || stacks[to].at(-1) > disk);
        stacks[to].push(disk);
      }
      assert.equal(stacks[round.target].length, round.disks);
    }
  }
  assert.equal(minimumMoves(), 37);
});

test('real pointer selections solve all three gardens and finish once', () => {
  const results = [];
  const game = createGame({ seed: 42, onFinish: (result) => results.push(result) });
  for (const [index, round] of generateRounds(42).entries()) {
    for (const move of solveRound(round)) playMove(game, ...move);
    if (index < POT_HANOI.rounds - 1) game.update(1);
  }
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], {
    score: 1200,
    elapsed: results[0].elapsed,
    won: true,
    rounds: 3,
    moves: 37,
  });
  assert.deepEqual(rules.validate(results[0]), []);
  game.update(999);
  assert.equal(results.length, 1);
});

test('keyboard arrows and confirmations complete a seeded run', () => {
  const game = createGame({ seed: 17 });
  let cursor;
  for (const [index, round] of generateRounds(17).entries()) {
    cursor = round.start;
    for (const [from, to] of solveRound(round)) {
      while (cursor < from) (game.input('key-down', { key: 'ArrowRight' }), cursor++);
      while (cursor > from) (game.input('key-down', { key: 'ArrowLeft' }), cursor--);
      game.input('key-down', { key: 'Space' });
      while (cursor < to) (game.input('key-down', { key: 'd' }), cursor++);
      while (cursor > to) (game.input('key-down', { key: 'a' }), cursor--);
      game.input('key-down', { key: 'Enter' });
    }
    if (index < POT_HANOI.rounds - 1) game.update(1);
  }
  assert.equal(game.getState().won, true);
  assert.equal(game.getState().score, 1200);
});

test('empty sources, same pegs and larger-on-smaller moves are refused', () => {
  const game = createGame({ seed: 9 });
  const round = generateRounds(9)[0];
  click(game, round.target);
  assert.equal(game.getState().selected, null);
  click(game, round.start);
  click(game, round.start);
  assert.equal(game.getState().moves, 0);
  const [first, second] = solveRound(round);
  playMove(game, ...first);
  click(game, second[0]);
  click(game, first[1]);
  assert.equal(game.getState().moves, 1);
  assert.notEqual(game.getState().selected, null);
});

test('undo restores stacks without erasing the honest move counter', () => {
  const game = createGame({ seed: 4 });
  const move = solveRound(generateRounds(4)[0])[0];
  const before = game.getState().stacks;
  playMove(game, ...move);
  assert.equal(game.getState().moves, 1);
  game.input('key-down', { key: 'z' });
  assert.deepEqual(game.getState().stacks, before);
  assert.equal(game.getState().moves, 1);
});

test('transition locks input and opens the next garden cleanly', () => {
  const game = createGame({ seed: 8 });
  const rounds = generateRounds(8);
  for (const move of solveRound(rounds[0])) playMove(game, ...move);
  assert.equal(game.getState().phase, 'transition');
  const locked = game.getState();
  click(game, rounds[1].start);
  assert.deepEqual(game.getState().stacks, locked.stacks);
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
  snapshot.stacks[0].push(99);
  snapshot.round.disks = 99;
  assert.notEqual(game.getState().round.disks, 99);
  assert.equal(game.getState().stacks.flat().includes(99), false);
  game.update(999);
  assert.equal(results[0].elapsed, POT_HANOI.limit);
  assert.deepEqual(rules.validate(results[0]), []);
  const quiet = [];
  const destroyed = createGame({ seed: 4, onFinish: (result) => quiet.push(result) });
  destroyed.destroy();
  destroyed.update(999);
  assert.equal(quiet.length, 0);
  const good = { score: 1200, elapsed: 40, won: true, rounds: 3, moves: 37 };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 800 },
    { ...good, rounds: 2 },
    { ...good, moves: 36 },
    { ...good, won: false },
    { score: 400, elapsed: 30, won: false, rounds: 1, moves: 7 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
});
