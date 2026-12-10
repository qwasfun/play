import { createResultRules } from '@playground/game-sdk/rules';
import { HIVE_COLORS } from './puzzles.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: HIVE_COLORS.rounds * HIVE_COLORS.score,
  increment: HIVE_COLORS.score,
  counters: { puzzles: HIVE_COLORS.rounds, moves: 200 },
  labels: { puzzles: '染好蜂巢数', moves: '换色次数' },
  check: (result) =>
    result.score === result.puzzles * HIVE_COLORS.score &&
    result.moves >= result.puzzles &&
    result.won === (result.puzzles === HIVE_COLORS.rounds) &&
    (result.won || result.elapsed >= HIVE_COLORS.limit - 0.05),
});
