import { createResultRules } from '@playground/game-sdk/rules';
import { manifest } from './manifest.js';
import { GARDEN_TRAFFIC, minimumMoves } from './puzzles.js';

export const rules = createResultRules({
  manifest,
  cap: GARDEN_TRAFFIC.rounds * GARDEN_TRAFFIC.roundScore,
  increment: GARDEN_TRAFFIC.roundScore,
  counters: { rounds: GARDEN_TRAFFIC.rounds, moves: 999 },
  labels: { rounds: '已整理花园数', moves: '挪车次数' },
  check: (result) =>
    result.score === result.rounds * GARDEN_TRAFFIC.roundScore &&
    result.moves >= (result.won ? minimumMoves() : 0) &&
    result.won === (result.rounds === GARDEN_TRAFFIC.rounds) &&
    (result.won || result.elapsed >= GARDEN_TRAFFIC.limit - 0.05),
});
