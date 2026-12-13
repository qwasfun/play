import { createResultRules } from '@playground/game-sdk/rules';
import { FIREFLY_LENS } from './scenes.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: FIREFLY_LENS.total * FIREFLY_LENS.score,
  increment: FIREFLY_LENS.score,
  counters: {
    captures: FIREFLY_LENS.total,
    shots: FIREFLY_LENS.total + FIREFLY_LENS.lives,
    lives: FIREFLY_LENS.lives,
  },
  labels: { captures: '清晰照片', shots: '快门次数' },
  check: (result) =>
    result.score === result.captures * FIREFLY_LENS.score &&
    result.lives === FIREFLY_LENS.lives - (result.shots - result.captures) &&
    result.shots >= result.captures &&
    result.won === (result.captures === FIREFLY_LENS.total && result.lives > 0) &&
    (result.won || result.lives === 0 || result.elapsed + 0.02 >= FIREFLY_LENS.limit),
});
