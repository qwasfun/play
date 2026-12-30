import { createResultRules } from '@playground/game-sdk/rules';
import { LIMIT, POINTS, ROUNDS } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: ROUNDS * POINTS,
  increment: POINTS,
  counters: { tables: ROUNDS },
  labels: { tables: '配齐桌数' },
  check: (result) =>
    result.score === result.tables * POINTS &&
    result.won === (result.tables === ROUNDS) &&
    (result.won || result.elapsed >= LIMIT - 0.02),
});
