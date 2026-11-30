import { createResultRules } from '@playground/game-sdk/rules';
import { manifest } from './manifest.js';
import { minimumMoves, POT_HANOI } from './puzzles.js';

export const rules = createResultRules({
  manifest,
  cap: POT_HANOI.rounds * POT_HANOI.roundScore,
  increment: POT_HANOI.roundScore,
  counters: { rounds: POT_HANOI.rounds, moves: 999 },
  labels: { rounds: '已整理花园数', moves: '搬盆次数' },
  check: (result) =>
    result.score === result.rounds * POT_HANOI.roundScore &&
    result.moves >= (result.won ? minimumMoves() : 0) &&
    result.won === (result.rounds === POT_HANOI.rounds) &&
    (result.won || result.elapsed >= POT_HANOI.limit - 0.05),
});
