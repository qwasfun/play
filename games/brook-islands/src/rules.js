import { createResultRules } from '@playground/game-sdk/rules';
import { BROOK_ISLANDS } from './islands.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: BROOK_ISLANDS.rounds * BROOK_ISLANDS.roundScore,
  increment: BROOK_ISLANDS.roundScore,
  counters: { puzzles: BROOK_ISLANDS.rounds, moves: 999 },
  labels: { puzzles: '理好花圃数', moves: '标记次数' },
  check: (result) =>
    result.score === result.puzzles * BROOK_ISLANDS.roundScore &&
    result.moves >= result.puzzles * 10 &&
    result.won === (result.puzzles === BROOK_ISLANDS.rounds) &&
    (result.won || result.elapsed >= BROOK_ISLANDS.limit - 0.05),
});
