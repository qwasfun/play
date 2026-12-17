import { createResultRules } from '@playground/game-sdk/rules';
import { SNAIL_SHELTER } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: SNAIL_SHELTER.total * SNAIL_SHELTER.score,
  increment: SNAIL_SHELTER.score,
  counters: {
    cleared: SNAIL_SHELTER.total,
    saves: SNAIL_SHELTER.total,
    misses: SNAIL_SHELTER.lives,
    lives: SNAIL_SHELTER.lives,
  },
  labels: { cleared: '经过天气', saves: '安全收壳' },
  check: (result) =>
    result.score === result.saves * SNAIL_SHELTER.score &&
    result.cleared === result.saves + result.misses &&
    result.lives === SNAIL_SHELTER.lives - result.misses &&
    result.won === (result.cleared === SNAIL_SHELTER.total && result.lives > 0) &&
    (result.won || result.lives === 0 || result.elapsed + 0.02 >= SNAIL_SHELTER.limit),
});
