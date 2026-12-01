import { createResultRules } from '@playground/game-sdk/rules';
import { FROG_CROSSING } from './course.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: FROG_CROSSING.crossings * FROG_CROSSING.crossingScore,
  increment: FROG_CROSSING.crossingScore,
  counters: { crossings: FROG_CROSSING.crossings, hops: 999, splashes: FROG_CROSSING.maxSplashes },
  labels: { crossings: '已完成渡溪次数', hops: '跳跃次数', splashes: '落水次数' },
  check: (result) =>
    result.score === result.crossings * FROG_CROSSING.crossingScore &&
    result.hops >= result.crossings * (FROG_CROSSING.lanes + 1) + result.splashes &&
    result.won === (result.crossings === FROG_CROSSING.crossings) &&
    (result.won ||
      result.splashes === FROG_CROSSING.maxSplashes ||
      result.elapsed >= FROG_CROSSING.limit - 0.05),
});
