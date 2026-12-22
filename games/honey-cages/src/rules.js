import { createResultRules } from '@playground/game-sdk/rules';
import { HONEY_CAGES } from './mechanics.js';
import { manifest } from './manifest.js';

const minimumMoves = [0, 9, 25, 41];

export const rules = createResultRules({
  manifest,
  cap: HONEY_CAGES.rounds * HONEY_CAGES.score,
  increment: HONEY_CAGES.score,
  counters: { puzzles: HONEY_CAGES.rounds, moves: 300, undos: 300, mistakes: 300 },
  labels: {
    puzzles: '理好蜂房盘数',
    moves: '填数次数',
    undos: '撤销次数',
    mistakes: '满盘冲突次数',
  },
  check: (result) =>
    result.score === result.puzzles * HONEY_CAGES.score &&
    result.moves >= minimumMoves[result.puzzles] &&
    result.undos <= result.moves &&
    result.mistakes <= result.moves &&
    result.won === (result.puzzles === HONEY_CAGES.rounds) &&
    (result.won || result.elapsed >= HONEY_CAGES.limit - 0.05),
});
