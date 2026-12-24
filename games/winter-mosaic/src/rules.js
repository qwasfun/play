import { createResultRules } from '@playground/game-sdk/rules';
import { LIMIT, POINTS, ROUNDS } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: ROUNDS * POINTS,
  increment: POINTS,
  counters: { windows: ROUNDS },
  labels: { windows: '复原窗数' },
  check: (result) =>
    result.score === result.windows * POINTS &&
    result.won === (result.windows === ROUNDS) &&
    (result.won || result.elapsed >= LIMIT - 0.02),
});
