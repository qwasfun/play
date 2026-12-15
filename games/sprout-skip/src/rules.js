import { createResultRules } from '@playground/game-sdk/rules';
import { SPROUT_SKIP } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: SPROUT_SKIP.total * SPROUT_SKIP.score,
  increment: SPROUT_SKIP.score,
  counters: {
    skips: SPROUT_SKIP.total,
    misses: SPROUT_SKIP.lives,
    lives: SPROUT_SKIP.lives,
    bestStreak: SPROUT_SKIP.total,
  },
  labels: { skips: '跳过藤圈', bestStreak: '最长连跳' },
  check: (result) =>
    result.score === result.skips * SPROUT_SKIP.score &&
    result.lives === SPROUT_SKIP.lives - result.misses &&
    result.bestStreak <= result.skips &&
    result.won === (result.skips === SPROUT_SKIP.total && result.lives > 0) &&
    (result.won || result.lives === 0 || result.elapsed + 0.02 >= SPROUT_SKIP.limit),
});
