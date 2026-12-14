import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame,
  DEW_UNTANGLE,
  clampNode,
  crossingCount,
  generatePuzzles,
  nodeAt,
  segmentsCross,
} from '../src/index.js';
import { rules } from '../src/rules.js';

function solveRound(game) {
  const { nodes, puzzle } = game.getState();
  nodes.forEach((start, index) => {
    game.input('primary-down', start);
    game.input('primary-move', puzzle.solution[index]);
    game.input('primary-up', puzzle.solution[index]);
  });
}

const drawingContext = new Proxy(
  {},
  {
    get: (_target, property) =>
      property === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {},
  },
);

test('seeded puzzles are deterministic, crossed and have planar solutions', () => {
  const signatures = new Set();
  for (let seed = 0; seed < 100; seed++) {
    const puzzles = generatePuzzles(seed);
    assert.deepEqual(puzzles, generatePuzzles(seed));
    assert.deepEqual(
      puzzles.map((puzzle) => puzzle.nodes.length),
      [6, 7, 8],
    );
    assert.ok(puzzles.every((puzzle) => crossingCount(puzzle.nodes, puzzle.edges) >= 3));
    assert.ok(puzzles.every((puzzle) => crossingCount(puzzle.solution, puzzle.edges) === 0));
    signatures.add(
      puzzles.map((puzzle) => puzzle.nodes.map((p) => `${p.x},${p.y}`).join(';')).join('|'),
    );
  }
  assert.equal(signatures.size, 100);
  assert.notDeepEqual(generatePuzzles(12), generatePuzzles(13));
});

test('pointer drag solves all three vine clusters and records a valid result', () => {
  const results = [];
  const game = createGame({ seed: 21, onFinish: (result) => results.push(result) });
  for (let round = 0; round < 3; round++) {
    solveRound(game);
    assert.doesNotThrow(() => game.draw(drawingContext));
    assert.equal(game.getState().crossings, 0);
    if (round < 2) game.update(DEW_UNTANGLE.transition + 0.05);
  }
  assert.equal(results.length, 1);
  assert.equal(results[0].score, 1200);
  assert.equal(results[0].won, true);
  assert.equal(results[0].puzzles, 3);
  assert.ok(results[0].moves >= 3);
  assert.deepEqual(rules.validate(results[0]), []);
  const end = game.getState();
  game.update(10);
  game.input('primary-down', { x: 300, y: 200 });
  assert.deepEqual(game.getState(), end);
});

test('keyboard selects, moves and clamps a dew node without accepting repeats', () => {
  const game = createGame({ seed: 3 });
  game.input('key-down', { key: '2' });
  assert.equal(game.getState().selected, 1);
  const before = game.getState().nodes[1];
  game.input('key-down', { key: 'ArrowRight', repeat: true });
  assert.deepEqual(game.getState().nodes[1], before);
  game.input('key-down', { key: 'ArrowRight' });
  assert.equal(game.getState().nodes[1].x, before.x + DEW_UNTANGLE.keyboardStep);
  game.input('key-down', { key: 'e' });
  assert.equal(game.getState().selected, 2);
  game.input('key-down', { key: 'q' });
  assert.equal(game.getState().selected, 1);
});

test('geometry counts only proper crossings and input helpers are bounded', () => {
  assert.equal(segmentsCross({ x: 0, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }, { x: 4, y: 0 }), true);
  assert.equal(
    segmentsCross({ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }),
    false,
  );
  assert.equal(segmentsCross({}, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 0 }), false);
  assert.deepEqual(clampNode({ x: -20, y: 900 }), { x: 48, y: 374 });
  assert.equal(clampNode({ x: NaN, y: 3 }), null);
  assert.equal(nodeAt([{ x: 100, y: 100 }], { x: 105, y: 104 }), 0);
  assert.equal(nodeAt([{ x: 100, y: 100 }], { x: 200, y: 200 }), -1);
});

test('timeout is bounded, partial score is valid and destroy stays silent', () => {
  const results = [];
  const game = createGame({ seed: 7, onFinish: (result) => results.push(result) });
  for (const dt of [NaN, Infinity, -1, 0]) game.update(dt);
  assert.equal(game.getState().elapsed, 0);
  solveRound(game);
  game.update(DEW_UNTANGLE.transition + 0.05);
  game.update(999);
  assert.equal(results.length, 1);
  assert.equal(results[0].score, 400);
  assert.equal(results[0].won, false);
  assert.equal(results[0].elapsed, DEW_UNTANGLE.limit);
  assert.deepEqual(rules.validate(results[0]), []);

  const quiet = [];
  const destroyed = createGame({ seed: 1, onFinish: (result) => quiet.push(result) });
  destroyed.destroy();
  destroyed.update(999);
  assert.deepEqual(quiet, []);
});

test('ranked rules reject forged scores, counters and finish reasons', () => {
  const good = { score: 1200, elapsed: 40, won: true, puzzles: 3, moves: 18 };
  assert.deepEqual(rules.validate(good), []);
  for (const bad of [
    { ...good, score: 800 },
    { ...good, puzzles: 2 },
    { ...good, moves: 2 },
    { ...good, won: false },
    { ...good, elapsed: 151 },
    { score: 400, elapsed: 50, won: false, puzzles: 1, moves: 8 },
  ])
    assert.ok(rules.validate(bad).length, JSON.stringify(bad));
  assert.deepEqual(rules.clean({ ...good, secret: 'dew' }), good);
});
