import { label, roundRect } from '@playground/game-sdk';
import { generateCourse, LEAF_PARACHUTE } from './course.js';

export { generateCourse, LEAF_PARACHUTE, X_POSITIONS } from './course.js';

const validPoint = (point) => Number.isFinite(point?.x) && Number.isFinite(point?.y);
const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const course = generateCourse(seed);
  let descent = 0;
  let attempts = 0;
  let gates = 0;
  let landings = 0;
  let score = 0;
  let elapsed = 0;
  let x = LEAF_PARACHUTE.startX;
  let y = LEAF_PARACHUTE.startY;
  let checked = 0;
  let phase = 'fall';
  let phaseLeft = 0;
  let finished = false;
  let won = false;
  let message = '看清第一层花篱缺口，轻轻横移叶伞';

  const route = () => course[Math.min(descent, course.length - 1)];

  function finish() {
    if (finished) return;
    finished = true;
    won = attempts === LEAF_PARACHUTE.descents && landings === LEAF_PARACHUTE.descents;
    message = won
      ? '六次都稳稳落进花心，叶伞把暖风也带回来啦！'
      : '叶伞轻轻落地啦，下次再顺着缺口慢慢调整';
    onFinish({ score, elapsed, won, attempts, gates, landings });
  }

  function beginRest(nextMessage, tone) {
    attempts++;
    message = nextMessage;
    sound(tone);
    if (attempts === LEAF_PARACHUTE.descents) {
      finish();
      return;
    }
    phase = 'rest';
    phaseLeft = LEAF_PARACHUTE.restDelay;
  }

  function checkGate() {
    const target = route().gates[checked];
    if (Math.abs(x - target) > LEAF_PARACHUTE.gateHalf) {
      beginRest('叶伞碰到花篱啦，下一阵风再找准缺口', 'hit');
      return;
    }
    gates++;
    checked++;
    message = checked === 1 ? '第一层穿过啦，看看下一层缺口' : '两层都穿过啦，对准下方花台';
    sound('tap');
  }

  function land() {
    if (Math.abs(x - route().landing) <= LEAF_PARACHUTE.landingHalf) {
      landings++;
      score += LEAF_PARACHUTE.landingScore;
      beginRest('稳稳落到花台，金色花粉亮起来啦！', 'win');
    } else beginRest('叶伞落在花台旁边，下一次再轻轻修正', 'hit');
  }

  function nextDescent() {
    descent = attempts;
    x = LEAF_PARACHUTE.startX;
    y = LEAF_PARACHUTE.startY;
    checked = 0;
    phase = 'fall';
    phaseLeft = 0;
    message = `第 ${descent + 1} 阵风来了，看清第一层缺口`;
  }

  function steer(nextX) {
    if (finished || phase !== 'fall' || !Number.isFinite(nextX)) return;
    x = clamp(nextX, LEAF_PARACHUTE.minX, LEAF_PARACHUTE.maxX);
    message =
      checked === 0 ? '对准第一层花篱缺口' : checked === 1 ? '继续对准第二层缺口' : '最后对准花台';
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, LEAF_PARACHUTE.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        if (phase === 'rest') {
          const step = Math.min(remaining, phaseLeft);
          phaseLeft -= step;
          elapsed += step;
          remaining -= step;
          if (phaseLeft <= 1e-9) nextDescent();
          continue;
        }
        const targetY =
          checked < LEAF_PARACHUTE.gatesPerDescent
            ? LEAF_PARACHUTE.gateYs[checked]
            : LEAF_PARACHUTE.landingY;
        const timeToTarget = Math.max(0, (targetY - y) / LEAF_PARACHUTE.fallSpeed);
        const step = Math.min(remaining, timeToTarget);
        y += step * LEAF_PARACHUTE.fallSpeed;
        elapsed += step;
        remaining -= step;
        if (timeToTarget <= step + 1e-9) {
          y = targetY;
          if (checked < LEAF_PARACHUTE.gatesPerDescent) checkGate();
          else land();
        }
      }
      if (!finished && elapsed >= LEAF_PARACHUTE.limit - 1e-9) finish();
    },
    input(type, payload = {}) {
      if (type === 'primary-cancel') return;
      if ((type === 'primary-down' || type === 'primary-move') && validPoint(payload))
        steer(payload.x);
      if (type === 'key-down' && !payload.repeat && !finished && phase === 'fall') {
        const key = String(payload.key).toLowerCase();
        if (key === 'arrowleft' || key === 'a') steer(x - LEAF_PARACHUTE.moveStep);
        if (key === 'arrowright' || key === 'd') steer(x + LEAF_PARACHUTE.moveStep);
      }
    },
    getState() {
      return {
        course: course.map((item) => ({ gates: [...item.gates], landing: item.landing })),
        route: { gates: [...route().gates], landing: route().landing },
        descent,
        attempts,
        gates,
        landings,
        score,
        elapsed,
        x,
        y,
        checked,
        phase,
        finished,
        won,
        extra: `${attempts} / ${LEAF_PARACHUTE.descents} 次 · 落台 ${landings}`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f4eadb';
      ctx.fillRect(0, 0, 600, 480);
      ctx.fillStyle = '#dce8df';
      ctx.fillRect(36, 48, 528, 370);
      label(ctx, '叶伞轻降', 112, 28, 25);
      label(
        ctx,
        `${score} 分 · 第 ${Math.min(descent + 1, LEAF_PARACHUTE.descents)} 次`,
        480,
        28,
        15,
        '#6c655b',
      );
      drawBreeze(ctx);
      for (let index = 0; index < LEAF_PARACHUTE.gatesPerDescent; index++)
        drawGate(ctx, LEAF_PARACHUTE.gateYs[index], route().gates[index], index < checked);
      drawLanding(ctx, route().landing);
      drawParachute(ctx, x, y, phase === 'rest');
      roundRect(ctx, 52, 426, 496, 28, 14, '#fff9e9');
      label(ctx, message, 300, 440, 12, '#655e55');
      label(ctx, '点击或拖动横移 · 方向键或 A/D 微调', 300, 469, 11, '#756e65');
    },
    destroy() {
      finished = true;
    },
  };

  function drawBreeze(ctx) {
    ctx.strokeStyle = 'rgba(255,255,239,.75)';
    ctx.lineWidth = 3;
    ctx.setLineDash([3, 15]);
    for (const offset of [0, 82, 164]) {
      ctx.beginPath();
      ctx.moveTo(72 + offset, 116);
      ctx.bezierCurveTo(170 + offset, 92, 184 + offset, 136, 276 + offset, 108);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function drawGate(ctx, gateY, openingX, passed) {
    const leftWidth = Math.max(0, openingX - LEAF_PARACHUTE.gateHalf - 42);
    const rightX = openingX + LEAF_PARACHUTE.gateHalf;
    roundRect(ctx, 42, gateY - 14, leftWidth, 28, 14, passed ? '#b8c9a5' : '#7fa278');
    roundRect(ctx, rightX, gateY - 14, 558 - rightX, 28, 14, passed ? '#b8c9a5' : '#7fa278');
    ctx.fillStyle = '#e99c9c';
    for (const side of [
      openingX - LEAF_PARACHUTE.gateHalf - 8,
      openingX + LEAF_PARACHUTE.gateHalf + 8,
    ]) {
      ctx.beginPath();
      ctx.arc(side, gateY, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawLanding(ctx, landingX) {
    ctx.fillStyle = '#70936c';
    ctx.beginPath();
    ctx.ellipse(
      landingX,
      LEAF_PARACHUTE.landingY + 12,
      LEAF_PARACHUTE.landingHalf,
      17,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    for (const [dx, dy] of [
      [-34, 2],
      [0, -7],
      [34, 2],
    ]) {
      ctx.fillStyle = '#efa09e';
      ctx.beginPath();
      ctx.arc(landingX + dx, LEAF_PARACHUTE.landingY + dy, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#edc46f';
    ctx.beginPath();
    ctx.arc(landingX, LEAF_PARACHUTE.landingY + 3, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParachute(ctx, px, py, resting) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(resting ? -0.13 : Math.sin(elapsed * 4) * 0.04);
    ctx.fillStyle = '#dce5ba';
    ctx.strokeStyle = '#78936e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-36, 0);
    ctx.quadraticCurveTo(0, -42, 36, 0);
    ctx.quadraticCurveTo(18, -7, 0, 11);
    ctx.quadraticCurveTo(-18, -7, -36, 0);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 9);
    ctx.lineTo(0, 39);
    ctx.strokeStyle = '#846e53';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#edb66f';
    ctx.beginPath();
    ctx.arc(0, 47, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
