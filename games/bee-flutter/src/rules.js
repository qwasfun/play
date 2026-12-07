import { createResultRules } from '@playground/game-sdk/rules';
import { BEE_FLUTTER } from './course.js';
import { manifest } from './manifest.js';

export const rules = createResultRules({
  manifest,
  cap: BEE_FLUTTER.total * BEE_FLUTTER.score,
  increment: BEE_FLUTTER.score,
  counters: {
    gates: BEE_FLUTTER.total,
    lives: BEE_FLUTTER.lives,
    flaps: 999,
    crashes: BEE_FLUTTER.lives,
  },
  labels: {
    gates: '穿过花门数',
    lives: '剩余护叶',
    flaps: '振翅次数',
    crashes: '碰撞次数',
  },
  check: (result) =>
    result.score === result.gates * BEE_FLUTTER.score &&
    result.lives === BEE_FLUTTER.lives - result.crashes &&
    result.flaps >= result.gates &&
    result.won === (result.gates === BEE_FLUTTER.total) &&
    (result.won || result.lives === 0 || result.elapsed >= BEE_FLUTTER.limit - 0.05),
});
