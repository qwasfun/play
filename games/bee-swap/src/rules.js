import { createResultRules } from '@playground/game-sdk/rules';
import { manifest } from './manifest.js';
import { BEE_SWAP, minimumMoves } from './puzzles.js';

export const rules = createResultRules({
  manifest,
  cap: BEE_SWAP.rounds * BEE_SWAP.roundScore,
  increment: BEE_SWAP.roundScore,
  counters: { rounds: BEE_SWAP.rounds, moves: 999 },
  labels: { rounds: '已换队花桥数', moves: '移动次数' },
  check: (result) =>
    result.score === result.rounds * BEE_SWAP.roundScore &&
    result.moves >= (result.won ? minimumMoves() : 0) &&
    result.won === (result.rounds === BEE_SWAP.rounds) &&
    (result.won || result.elapsed >= BEE_SWAP.limit - 0.05),
});
