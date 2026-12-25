import { createResultRules } from '@playground/game-sdk/rules';
import { CHANCES, LIMIT, POINTS, STOPS } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: STOPS * POINTS,
  increment: POINTS,
  counters: { stops: STOPS, misses: CHANCES },
  labels: { stops: '停准站数', misses: '失误次数' },
  check: (result) =>
    result.score === result.stops * POINTS &&
    result.won === (result.stops === STOPS) &&
    (result.won
      ? result.misses < CHANCES
      : result.misses === CHANCES || result.elapsed >= LIMIT - 0.02),
});
