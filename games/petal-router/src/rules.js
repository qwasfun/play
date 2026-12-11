import { createResultRules } from '@playground/game-sdk/rules';
import { PETAL_ROUTER } from './course.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: PETAL_ROUTER.rounds * PETAL_ROUTER.score,
  increment: PETAL_ROUTER.score,
  counters: {
    routed: PETAL_ROUTER.rounds,
    attempts: PETAL_ROUTER.rounds,
    lives: PETAL_ROUTER.lives,
  },
  labels: { routed: '正确分流数', attempts: '已处理花瓣数', lives: '剩余护叶' },
  check: (result) =>
    result.score === result.routed * PETAL_ROUTER.score &&
    result.routed <= result.attempts &&
    result.attempts - result.routed === PETAL_ROUTER.lives - result.lives &&
    result.won === (result.routed === PETAL_ROUTER.rounds) &&
    (result.won ||
      result.lives === 0 ||
      result.attempts === PETAL_ROUTER.rounds ||
      result.elapsed >= PETAL_ROUTER.limit - 0.05),
});
