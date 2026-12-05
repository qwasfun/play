import { createResultRules } from '@playground/game-sdk/rules';
import { manifest } from './manifest.js';
import { PETAL_MILL } from './mill.js';

export const rules = createResultRules({
  manifest,
  cap: PETAL_MILL.rounds * PETAL_MILL.roundScore,
  increment: PETAL_MILL.roundScore,
  counters: {
    jars: PETAL_MILL.rounds,
    turns: PETAL_MILL.rounds * PETAL_MILL.quarterTurns,
    slips: 999,
  },
  labels: { jars: '磨好花香罐数', turns: '稳定转轮段数', slips: '打滑次数' },
  check: (result) =>
    result.score === result.jars * PETAL_MILL.roundScore &&
    result.turns >= result.jars * PETAL_MILL.quarterTurns &&
    result.turns <= PETAL_MILL.rounds * PETAL_MILL.quarterTurns &&
    result.won ===
      (result.jars === PETAL_MILL.rounds &&
        result.turns === PETAL_MILL.rounds * PETAL_MILL.quarterTurns) &&
    (result.won || result.elapsed >= PETAL_MILL.limit - 0.05),
});
