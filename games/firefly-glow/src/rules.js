import { createResultRules } from '@playground/game-sdk/rules';
import { FIREFLY_GLOW } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: FIREFLY_GLOW.rounds * FIREFLY_GLOW.score,
  increment: FIREFLY_GLOW.score,
  counters: { rounds: FIREFLY_GLOW.rounds, slips: 999, changes: 999 },
  labels: { rounds: '点亮花灯', slips: '离开光带', changes: '明暗切换' },
  check: (result) =>
    result.score === result.rounds * FIREFLY_GLOW.score &&
    result.won === (result.rounds === FIREFLY_GLOW.rounds) &&
    (result.won || result.elapsed + 0.02 >= FIREFLY_GLOW.limit),
});
