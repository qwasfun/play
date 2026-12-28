import { createResultRules } from '@playground/game-sdk/rules';
import { BOARDS, LIMIT, POINTS } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: BOARDS * POINTS,
  increment: POINTS,
  counters: { trays: BOARDS },
  labels: { trays: '配齐茶盘数' },
  check: (result) =>
    result.score === result.trays * POINTS &&
    result.won === (result.trays === BOARDS) &&
    (result.won || result.elapsed >= LIMIT - 0.02),
});
