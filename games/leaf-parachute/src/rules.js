import { createResultRules } from '@playground/game-sdk/rules';
import { LEAF_PARACHUTE } from './course.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: LEAF_PARACHUTE.descents * LEAF_PARACHUTE.landingScore,
  increment: LEAF_PARACHUTE.landingScore,
  counters: {
    attempts: LEAF_PARACHUTE.descents,
    gates: LEAF_PARACHUTE.descents * LEAF_PARACHUTE.gatesPerDescent,
    landings: LEAF_PARACHUTE.descents,
  },
  labels: { attempts: '已完成下降次数', gates: '已穿过花篱数', landings: '成功落台数' },
  check: (result) =>
    result.score === result.landings * LEAF_PARACHUTE.landingScore &&
    result.gates >= result.landings * LEAF_PARACHUTE.gatesPerDescent &&
    result.gates <=
      result.landings * LEAF_PARACHUTE.gatesPerDescent + (result.attempts - result.landings) &&
    result.landings <= result.attempts &&
    result.won ===
      (result.attempts === LEAF_PARACHUTE.descents &&
        result.landings === LEAF_PARACHUTE.descents) &&
    (result.attempts === LEAF_PARACHUTE.descents || result.elapsed >= LEAF_PARACHUTE.limit - 0.05),
});
