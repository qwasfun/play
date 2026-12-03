import { createResultRules } from '@playground/game-sdk/rules';
import { PANCAKE_FLIP } from './course.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: PANCAKE_FLIP.rounds * PANCAKE_FLIP.score,
  increment: PANCAKE_FLIP.score,
  counters: { hits: PANCAKE_FLIP.rounds, handled: PANCAKE_FLIP.rounds, lives: 3 },
  labels: { hits: '接住花饼数', handled: '已翻花饼数', lives: '剩余机会' },
  check: (result) =>
    result.score === result.hits * PANCAKE_FLIP.score &&
    result.hits <= result.handled &&
    result.lives === Math.max(0, 3 - (result.handled - result.hits)) &&
    result.won ===
      (result.hits === PANCAKE_FLIP.rounds && result.handled === PANCAKE_FLIP.rounds) &&
    (result.won ||
      result.lives === 0 ||
      result.handled === PANCAKE_FLIP.rounds ||
      result.elapsed >= PANCAKE_FLIP.limit - 0.05),
});
