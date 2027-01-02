import { createResultRules } from '@playground/game-sdk/rules';
import { CHANCES, LIMIT, POINTS, TARGET } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: TARGET * POINTS,
  increment: POINTS,
  counters: { cleared: TARGET, misses: CHANCES },
  labels: { cleared: '抖雪成功', misses: '失误次数' },
  check: (result) =>
    result.score === result.cleared * POINTS &&
    result.won === (result.cleared === TARGET) &&
    (result.won
      ? result.misses < CHANCES
      : result.misses === CHANCES || result.elapsed >= LIMIT - 0.02),
});
