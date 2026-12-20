import { createResultRules } from '@playground/game-sdk/rules';
import { SEED_SOWING } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: SEED_SOWING.rounds * SEED_SOWING.score,
  increment: SEED_SOWING.score,
  counters: { gardens: SEED_SOWING.rounds, moves: 200, undos: 200 },
  labels: { gardens: '匀好花籽圈数', moves: '播种次数', undos: '撤销次数' },
  check: (result) =>
    result.score === result.gardens * SEED_SOWING.score &&
    result.moves >= result.gardens &&
    result.undos <= result.moves &&
    result.won === (result.gardens === SEED_SOWING.rounds) &&
    (result.won || result.elapsed >= SEED_SOWING.limit - 0.05),
});
