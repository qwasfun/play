import { createResultRules } from '@playground/game-sdk/rules';
import { CHANCES, LIMIT, PHOTOS, POINTS } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: PHOTOS * POINTS,
  increment: POINTS,
  counters: { photos: PHOTOS, misses: CHANCES },
  labels: { photos: '照片数', misses: '失误次数' },
  check: (result) =>
    result.score === result.photos * POINTS &&
    result.won === (result.photos === PHOTOS) &&
    (result.won
      ? result.misses < CHANCES
      : result.misses === CHANCES || result.elapsed >= LIMIT - 0.02),
});
