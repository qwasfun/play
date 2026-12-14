import { createResultRules } from '@playground/game-sdk/rules';
import { DEW_UNTANGLE } from './puzzles.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: DEW_UNTANGLE.rounds * DEW_UNTANGLE.score,
  increment: DEW_UNTANGLE.score,
  counters: { puzzles: DEW_UNTANGLE.rounds, moves: 600 },
  labels: { puzzles: '解开藤丛数', moves: '移动露珠次数' },
  check: (result) =>
    result.score === result.puzzles * DEW_UNTANGLE.score &&
    result.moves >= result.puzzles &&
    result.won === (result.puzzles === DEW_UNTANGLE.rounds) &&
    (result.won || result.elapsed >= DEW_UNTANGLE.limit - 0.05),
});
