import { createResultRules } from '@playground/game-sdk/rules';
import { DRAGONFLY_RIPPLES } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: DRAGONFLY_RIPPLES.total * DRAGONFLY_RIPPLES.score,
  increment: DRAGONFLY_RIPPLES.score,
  counters: {
    jumps: DRAGONFLY_RIPPLES.total,
    misses: DRAGONFLY_RIPPLES.lives,
    lives: DRAGONFLY_RIPPLES.lives,
    bestStreak: DRAGONFLY_RIPPLES.total,
  },
  labels: { jumps: '点水次数', bestStreak: '最长连点' },
  check: (result) =>
    result.score === result.jumps * DRAGONFLY_RIPPLES.score &&
    result.lives === DRAGONFLY_RIPPLES.lives - result.misses &&
    result.bestStreak <= result.jumps &&
    result.won === (result.jumps === DRAGONFLY_RIPPLES.total && result.lives > 0) &&
    (result.won || result.lives === 0 || result.elapsed + 0.02 >= DRAGONFLY_RIPPLES.limit),
});
