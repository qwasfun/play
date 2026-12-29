import { createResultRules } from '@playground/game-sdk/rules';
import { CHANCES, LIMIT, POINTS, ROUNDS } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: ROUNDS * POINTS,
  increment: POINTS,
  counters: { rounds: ROUNDS, misses: CHANCES },
  labels: { rounds: '停稳松果', misses: '落板或超时' },
  check: (result) =>
    result.score === result.rounds * POINTS &&
    result.won === (result.rounds === ROUNDS) &&
    (result.won
      ? result.misses < CHANCES
      : result.misses === CHANCES || result.elapsed >= LIMIT - 0.02),
});
