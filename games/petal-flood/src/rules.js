import { createResultRules } from '@playground/game-sdk/rules';
import { PETAL_FLOOD } from './puzzles.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: PETAL_FLOOD.rounds * PETAL_FLOOD.score,
  increment: PETAL_FLOOD.score,
  counters: { puzzles: PETAL_FLOOD.rounds, moves: 200, failed: 1 },
  labels: { puzzles: '染满花圃数', moves: '漫染次数', failed: '步数耗尽标记' },
  check: (result) =>
    result.score === result.puzzles * PETAL_FLOOD.score &&
    result.moves >= result.puzzles &&
    result.won === (result.puzzles === PETAL_FLOOD.rounds) &&
    (result.won || result.failed === 1 || result.elapsed >= PETAL_FLOOD.limit - 0.05),
});
