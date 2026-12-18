import { createResultRules } from '@playground/game-sdk/rules';
import { PETAL_SYNC } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: PETAL_SYNC.rounds * PETAL_SYNC.score,
  increment: PETAL_SYNC.score,
  counters: { puzzles: PETAL_SYNC.rounds, moves: 200, undos: 200 },
  labels: { puzzles: '同调花轮组数', moves: '转动次数', undos: '撤销次数' },
  check: (result) =>
    result.score === result.puzzles * PETAL_SYNC.score &&
    result.moves >= result.puzzles &&
    result.undos <= result.moves &&
    result.won === (result.puzzles === PETAL_SYNC.rounds) &&
    (result.won || result.elapsed >= PETAL_SYNC.limit - 0.05),
});
