import { label, roundRect } from '@playground/game-sdk';
import {
  DRAGONFLY_RIPPLES,
  generateCourse,
  PAD_POINTS,
  stageFor,
  tapQuality,
} from './mechanics.js';

export {
  DRAGONFLY_RIPPLES,
  generateCourse,
  PAD_POINTS,
  stageFor,
  tapQuality,
} from './mechanics.js';

const tapKeys = new Set([' ', 'enter']);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function createGame({ seed = 0, onFinish = () => {}, sound = () => {} }) {
  const course = generateCourse(seed);
  let elapsed = 0;
  let score = 0;
  let jumps = 0;
  let misses = 0;
  let lives = DRAGONFLY_RIPPLES.lives;
  let streak = 0;
  let bestStreak = 0;
  let radius = DRAGONFLY_RIPPLES.startRadius;
  let phase = 'run';
  let restLeft = 0;
  let finished = false;
  let won = false;
  let flash = 0;
  let lastQuality = '';
  let message = '水纹从脚下轻轻散开，等它贴近金色圈再点水';

  const current = () => course[Math.min(jumps, course.length - 1)];
  const stage = () => stageFor(jumps);
  const speed = () => DRAGONFLY_RIPPLES.speeds[stage()];
  const tolerance = () => DRAGONFLY_RIPPLES.tolerances[stage()];

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    if (success) message = '二十圈涟漪都轻轻点亮，小蜻蜓飞过了整片荷塘！';
    else if (lives === 0) message = '三片翅叶歇一歇，下一次跟着水光慢慢呼吸';
    else message = `点亮 ${jumps} 圈涟漪，荷塘先替你收好这段清晨水光`;
    onFinish({ score, elapsed, won, jumps, misses, lives, bestStreak });
  }

  function beginNext() {
    phase = 'run';
    radius = DRAGONFLY_RIPPLES.startRadius;
    restLeft = 0;
    lastQuality = '';
    message = '新水纹荡开了，等它贴近金色圈再点水';
  }

  function miss(reason) {
    if (finished || phase !== 'run') return;
    misses++;
    lives--;
    streak = 0;
    flash = -1;
    lastQuality = 'miss';
    sound('hit');
    message =
      reason === 'early' ? '点得早了一点，等水纹再靠近金色圈' : '水纹越过金圈啦，下一圈别着急';
    if (lives === 0) {
      finish(false);
      return;
    }
    phase = 'rest';
    restLeft = DRAGONFLY_RIPPLES.rest;
  }

  function tap() {
    if (finished || phase !== 'run') return false;
    const quality = tapQuality(radius, current().target, tolerance());
    if (quality === 'miss') {
      miss(radius < current().target ? 'early' : 'late');
      return true;
    }
    jumps++;
    streak++;
    bestStreak = Math.max(bestStreak, streak);
    score = jumps * DRAGONFLY_RIPPLES.score;
    flash = quality === 'perfect' ? 1 : 0.65;
    lastQuality = quality;
    sound('collect');
    message =
      quality === 'perfect'
        ? `水纹正好相合！连续点亮 ${streak} 圈`
        : `稳稳点亮第 ${jumps} 圈，继续听水声靠近`;
    if (jumps === DRAGONFLY_RIPPLES.total) {
      sound('win');
      finish(true);
      return true;
    }
    phase = 'rest';
    restLeft = DRAGONFLY_RIPPLES.rest;
    return true;
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, DRAGONFLY_RIPPLES.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        if (phase === 'rest') {
          const step = Math.min(remaining, restLeft);
          elapsed += step;
          remaining -= step;
          restLeft -= step;
          flash += (0 - flash) * Math.min(1, step * 6);
          if (restLeft <= 1e-9) beginNext();
          continue;
        }
        const lateRadius = current().target + tolerance() + 2;
        const untilLate = Math.max(0, (lateRadius - radius) / speed());
        const step = Math.min(remaining, untilLate || remaining);
        elapsed += step;
        remaining -= step;
        radius += speed() * step;
        flash += (0 - flash) * Math.min(1, step * 6);
        if (radius >= lateRadius - 1e-9) miss('late');
      }
      if (
        !finished &&
        phase === 'run' &&
        radius >= current().target - tolerance() * 0.72 &&
        radius <= current().target + tolerance()
      )
        message = '金色水纹快到了，点水！';
      if (!finished && elapsed >= DRAGONFLY_RIPPLES.limit - 1e-9) finish(false);
    },
    input(type, payload = {}) {
      if (finished || phase !== 'run') return;
      if (type === 'primary-down') {
        const { x, y } = payload;
        if (!Number.isFinite(x) || !Number.isFinite(y) || x < 24 || x > 576 || y < 62 || y > 430)
          return;
        tap();
      } else if (type === 'key-down' && !payload.repeat) {
        const key = String(payload.key || '').toLowerCase();
        if (tapKeys.has(key)) tap();
      }
    },
    getState() {
      return {
        elapsed,
        score,
        jumps,
        misses,
        lives,
        streak,
        bestStreak,
        stage: stage(),
        phase,
        radius,
        target: current().target,
        tolerance: tolerance(),
        pad: current().pad,
        nextPad: current().nextPad,
        lastQuality,
        finished,
        won,
        extra: `${jumps} / ${DRAGONFLY_RIPPLES.total} 圈 · 翅叶 ${lives}`,
        hint: message,
      };
    },
    draw(ctx) {
      const item = current();
      const center = PAD_POINTS[item.pad];
      const next = PAD_POINTS[item.nextPad];
      const tol = tolerance();
      ctx.fillStyle = '#f3eee5';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '蜻蜓点水', 105, 34, 23);
      label(ctx, `第 ${stage() + 1} 段 · 连点 ${streak}`, 478, 34, 16, '#586b62');
      const pond = ctx.createLinearGradient(0, 62, 0, 414);
      pond.addColorStop(0, '#d7ebe4');
      pond.addColorStop(1, '#98c5c3');
      roundRect(ctx, 24, 62, 552, 354, 38, pond);
      drawPond(ctx, item.sparkle);
      PAD_POINTS.forEach((point, index) =>
        drawPad(ctx, point, index === item.pad, index === item.nextPad),
      );

      ctx.strokeStyle = 'rgba(244,201,111,.26)';
      ctx.lineWidth = tol * 2;
      ctx.beginPath();
      ctx.arc(center.x, center.y, item.target, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f0c66f';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(center.x, center.y, item.target, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (phase === 'run') {
        ctx.strokeStyle = '#edf8ed';
        ctx.lineWidth = 6;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      const progress = clamp((radius - (item.target - 42)) / 84, 0, 1);
      const dragonX =
        phase === 'rest' && lastQuality !== 'miss'
          ? center.x + (next.x - center.x) * 0.65
          : center.x;
      const dragonY =
        phase === 'rest' && lastQuality !== 'miss'
          ? center.y + (next.y - center.y) * 0.65 - Math.sin(progress * Math.PI) * 18
          : center.y - 20;
      drawDragonfly(ctx, dragonX, dragonY, flash);
      drawLives(ctx, lives);

      roundRect(ctx, 44, 426, 512, 38, 19, '#fff9e8');
      label(ctx, message, 300, 447, 13, flash < 0 ? '#a55d57' : '#59685f');
      const gauge = clamp((radius - (item.target - 50)) / 100, 0, 1);
      roundRect(ctx, 184, 396, 232, 13, 7, 'rgba(255,249,232,.58)');
      roundRect(ctx, 188, 399, 224 * gauge, 7, 4, flash < 0 ? '#d4927f' : '#f0c66f');
    },
    destroy() {
      finished = true;
    },
  };
}

function drawPond(ctx, variant) {
  ctx.fillStyle = 'rgba(255,255,238,.42)';
  for (let index = 0; index < 18; index++) {
    const x = 52 + ((index * 79 + variant * 31) % 496);
    const y = 84 + ((index * 47 + variant * 19) % 300);
    ctx.beginPath();
    ctx.arc(x, y, 2 + (index % 3), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPad(ctx, point, active, next) {
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate((((point.x + point.y) % 17) - 8) * 0.018);
  ctx.fillStyle = active ? '#81ad7e' : next ? '#a3c28c' : 'rgba(111,160,116,.5)';
  ctx.beginPath();
  ctx.ellipse(0, 0, active ? 47 : 35, active ? 27 : 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(246,250,220,.52)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(active ? 39 : 29, -3);
  ctx.stroke();
  if (next) {
    ctx.fillStyle = '#f4d184';
    ctx.beginPath();
    ctx.arc(-8, -4, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDragonfly(ctx, x, y, flash) {
  ctx.save();
  ctx.translate(x, y);
  const wing = flash > 0 ? '#fff6cf' : '#e8f3e8';
  ctx.fillStyle = wing;
  ctx.globalAlpha = 0.84;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 22, -8, 27, 9, side * -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(side * 19, 7, 23, 8, side * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = flash < 0 ? '#ce837a' : '#6d9882';
  ctx.beginPath();
  ctx.ellipse(0, 8, 8, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d5a95c';
  ctx.beginPath();
  ctx.arc(0, -19, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4f6258';
  ctx.beginPath();
  ctx.arc(-3.5, -21, 2, 0, Math.PI * 2);
  ctx.arc(3.5, -21, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLives(ctx, lives) {
  for (let index = 0; index < DRAGONFLY_RIPPLES.lives; index++) {
    ctx.fillStyle = index < lives ? '#f2cf81' : 'rgba(255,255,255,.36)';
    ctx.beginPath();
    ctx.ellipse(520 + index * 18, 82, 7, 3, -0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}
