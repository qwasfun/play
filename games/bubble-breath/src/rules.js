import { createResultRules } from '@playground/game-sdk/rules';
import { BUBBLE_BREATH } from './course.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: BUBBLE_BREATH.rounds * BUBBLE_BREATH.score,
  increment: BUBBLE_BREATH.score,
  counters: { bubbles: BUBBLE_BREATH.rounds, attempts: 10, lives: BUBBLE_BREATH.lives },
  labels: { bubbles: '穿过花环数', attempts: '已处理泡泡数', lives: '剩余护叶' },
  check: (result) =>
    result.score === result.bubbles * BUBBLE_BREATH.score &&
    result.bubbles <= result.attempts &&
    result.attempts === result.bubbles + (BUBBLE_BREATH.lives - result.lives) &&
    result.won === (result.bubbles === BUBBLE_BREATH.rounds) &&
    (result.won || result.lives === 0 || result.elapsed >= BUBBLE_BREATH.limit - 0.05),
});
