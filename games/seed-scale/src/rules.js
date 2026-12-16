import { createResultRules } from '@playground/game-sdk/rules';
import { SEED_SCALE } from './mechanics.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: SEED_SCALE.rounds * SEED_SCALE.score,
  increment: SEED_SCALE.score,
  counters: { puzzles: SEED_SCALE.rounds, weighings: 6, guesses: 3, mistakes: 1 },
  labels: {
    puzzles: '辨出的重花籽袋',
    weighings: '有效称量次数',
    guesses: '确认次数',
    mistakes: '猜错次数',
  },
  check: (result) => {
    const completeWeighs = result.puzzles * SEED_SCALE.weighsPerRound;
    const upperWeighs = Math.min(6, completeWeighs + SEED_SCALE.weighsPerRound);
    return (
      result.score === result.puzzles * SEED_SCALE.score &&
      result.guesses === result.puzzles + result.mistakes &&
      result.weighings >= completeWeighs &&
      result.weighings <= upperWeighs &&
      result.won === (result.puzzles === SEED_SCALE.rounds) &&
      (result.won || result.mistakes === 1 || result.elapsed >= SEED_SCALE.limit - 0.05)
    );
  },
});
