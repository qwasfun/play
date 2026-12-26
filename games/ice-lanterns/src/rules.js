import { createResultRules } from '@playground/game-sdk/rules';
import { LIMIT, POINTS, STAGES } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: POINTS * STAGES,
  increment: POINTS,
  counters: { boards: STAGES },
  labels: { boards: '完成冰面数' },
  check: (result) =>
    result.score === result.boards * POINTS &&
    result.won === (result.boards === STAGES) &&
    (result.won || result.elapsed >= LIMIT - 0.02),
});
