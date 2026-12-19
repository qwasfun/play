import { createResultRules } from '@playground/game-sdk/rules';
import { DEW_VOLLEY } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: DEW_VOLLEY.total * DEW_VOLLEY.score,
  increment: DEW_VOLLEY.score,
  counters: {
    cleared: DEW_VOLLEY.total,
    hits: DEW_VOLLEY.total,
    misses: DEW_VOLLEY.lives,
    lives: DEW_VOLLEY.lives,
  },
  labels: { cleared: '完成回合', hits: '成功回弹' },
  check: (result) =>
    result.score === result.hits * DEW_VOLLEY.score &&
    result.cleared === result.hits + result.misses &&
    result.lives === DEW_VOLLEY.lives - result.misses &&
    result.won === (result.cleared === DEW_VOLLEY.total && result.lives > 0) &&
    (result.won || result.lives === 0 || result.elapsed + 0.02 >= DEW_VOLLEY.limit),
});
