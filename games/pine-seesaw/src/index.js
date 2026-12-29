import { drawBoard } from './draw.js';
import {
  CHANCES,
  DWELL,
  EDGE,
  LIMIT,
  POINTS,
  ROUND_LIMIT,
  ROUNDS,
  coastTo,
  courseFor,
  resting,
  roll,
  tiltAt,
} from './mechanics.js';

const tiltKeys = new Map([
  ['arrowleft', -1],
  ['a', -1],
  ['arrowright', 1],
  ['d', 1],
]);

export function createGame({ seed = 0, onFinish = () => {}, sound = () => {} }) {
  const course = courseFor(seed);
  const held = new Set();
  let pointer = 0;
  let ball = { x: 0, velocity: 0 };
  let elapsed = 0;
  let roundTime = 0;
  let dwell = 0;
  let rounds = 0;
  let target = course[0];
  let misses = 0;
  let finished = false;
  let feedback = '';
  let settle = 0;
  let angle = 0;

  function tilt() {
    let direction = 0;
    for (const key of held) direction += tiltKeys.get(key);
    return pointer || Math.sign(direction);
  }

  function finish() {
    finished = true;
    onFinish({ score: rounds * POINTS, rounds, misses, elapsed, won: rounds === ROUNDS });
  }

  function completeRound(success, message) {
    if (success) rounds++;
    else misses++;
    feedback = message;
    sound(success ? 'collect' : 'hit');
    if (rounds === ROUNDS || misses === CHANCES) finish();
    else settle = 0.55;
  }

  function state() {
    return {
      ...ball,
      target: { ...target },
      coast: coastTo(ball),
      score: rounds * POINTS,
      elapsed,
      roundTime,
      rounds,
      misses,
      dwell,
      settle,
      feedback,
      angle,
      tilt: tilt(),
      finished,
      won: rounds === ROUNDS,
      extra: `${rounds}/${ROUNDS} 枚 · 余 ${CHANCES - misses} 次机会`,
      hint:
        settle || finished
          ? feedback || '时间到，木板上的松果歇一歇'
          : `松手停点 ${Math.round(coastTo(ball))} · 软垫 ${target.center} · ${resting(ball, target) ? '停稳中' : '对准金色软垫'}`,
    };
  }

  function advance(dt) {
    if (settle > 0) {
      settle = Math.max(0, settle - dt);
      if (!settle) {
        ball = { x: 0, velocity: 0 };
        roundTime = 0;
        target = course[rounds];
        dwell = 0;
      }
      return;
    }
    const direction = tilt();
    angle += (direction * 0.13 - angle) * (1 - Math.exp(-10 * dt));
    roundTime += dt;
    ball = roll(ball, direction, dt);
    dwell = resting(ball, target) ? dwell + dt : 0;
    if (Math.abs(ball.x) > EDGE) completeRound(false, '松果滚下木板了');
    else if (dwell >= DWELL) completeRound(true, '停稳了！');
    else if (roundTime >= ROUND_LIMIT) completeRound(false, '这一枚的时间到');
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, LIMIT - elapsed);
      while (remaining > 1e-9 && !finished) {
        const slice = Math.min(remaining, 1 / 120);
        elapsed += slice;
        remaining -= slice;
        advance(slice);
      }
      if (!finished && elapsed >= LIMIT - 1e-9) {
        elapsed = LIMIT;
        finish();
      }
    },
    input(type, payload = {}) {
      if (finished) return;
      const key = String(payload.key || '').toLowerCase();
      if (type === 'primary-cancel') {
        pointer = 0;
        held.clear();
      } else if (type === 'primary-down') pointer = tiltAt(payload);
      else if (type === 'primary-up') pointer = 0;
      else if (type === 'key-down' && tiltKeys.has(key) && !payload.repeat) held.add(key);
      else if (type === 'key-up') held.delete(key);
    },
    getState: state,
    draw(ctx) {
      drawBoard(ctx, state());
    },
    destroy() {
      finished = true;
      held.clear();
      pointer = 0;
    },
  };
}
