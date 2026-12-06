import { createResultRules } from '@playground/game-sdk/rules';
import { manifest } from './manifest.js';
import { GARDEN_SEATING } from './seating.js';

export const rules = createResultRules({
  manifest,
  cap: GARDEN_SEATING.rounds * GARDEN_SEATING.roundScore,
  increment: GARDEN_SEATING.roundScore,
  counters: { tables: GARDEN_SEATING.rounds, swaps: 999 },
  labels: { tables: '排好花宴桌数', swaps: '交换次数' },
  check: (result) =>
    result.score === result.tables * GARDEN_SEATING.roundScore &&
    result.swaps >= result.tables * 2 &&
    result.won === (result.tables === GARDEN_SEATING.rounds) &&
    (result.won || result.elapsed >= GARDEN_SEATING.limit - 0.05),
});
