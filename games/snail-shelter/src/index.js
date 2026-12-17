import { label, roundRect } from '@playground/game-sdk';
import { generateCourse, SNAIL_SHELTER, stageFor } from './mechanics.js';

export { generateCourse, SNAIL_SHELTER, stageFor } from './mechanics.js';

const shelterKeys = new Set([' ', 'enter', 'arrowdown', 's']);
const validPoint = (point) =>
  Number.isFinite(point?.x) &&
  Number.isFinite(point?.y) &&
  point.x >= 0 &&
  point.x <= 600 &&
  point.y >= 0 &&
  point.y <= 480;

export function createGame({ seed = 0, onFinish = () => {}, sound = () => {} }) {
  const course = generateCourse(seed);
  const heldKeys = new Set();
  let pointerHeld = false;
  let elapsed = 0;
  let score = 0;
  let cleared = 0;
  let saves = 0;
  let misses = 0;
  let lives = SNAIL_SHELTER.lives;
  let phase = 'approach';
  let timer = course[0].approach;
  let finished = false;
  let won = false;
  let pulse = 0;
  let message = '松开前行，听见天气靠近再按住收壳';

  const sheltered = () => pointerHeld || heldKeys.size > 0;
  const entry = () => course[Math.min(cleared, course.length - 1)];
  const weatherName = (kind) => (kind === 'dew' ? '露珠' : '叶影');

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    heldKeys.clear();
    pointerHeld = false;
    message = success
      ? '十二阵天气都稳稳躲过，小蜗牛抵达了花径尽头！'
      : lives === 0
        ? '三片护叶都歇一歇，下次听见提示就早点收壳'
        : `走过 ${cleared} 阵天气，花径替你记住这段慢慢的旅程`;
    onFinish({ score, elapsed, won, cleared, saves, misses, lives });
  }

  function resolveWeather() {
    const kind = entry().kind;
    const safe = sheltered();
    cleared++;
    if (safe) {
      saves++;
      score = saves * SNAIL_SHELTER.score;
      pulse = 1;
      sound('collect');
      message = `${weatherName(kind)}落在壳外，等晴朗后再探头`;
    } else {
      misses++;
      lives--;
      pulse = -1;
      sound('hit');
      message = `${weatherName(kind)}碰到触角，掉下一片护叶`;
      if (lives === 0) finish(false);
    }
  }

  function nextWeather() {
    if (cleared === SNAIL_SHELTER.total) {
      finish(true);
      return;
    }
    phase = 'approach';
    timer = entry().approach;
    message =
      cleared % SNAIL_SHELTER.perStage === 0
        ? `第 ${stageFor(cleared) + 1} 段花径，天气会更快一点`
        : '天气过去啦，松开壳继续沿花径前行';
  }

  function step(dt) {
    pulse += (0 - pulse) * Math.min(1, dt * 6);
    if (phase === 'approach') {
      if (!sheltered()) timer -= dt;
      if (timer <= 0) {
        phase = 'warning';
        timer = entry().warning;
        message = `${weatherName(entry().kind)}靠近啦，收壳！`;
        sound('tap');
      }
      return;
    }
    timer -= dt;
    if (phase === 'warning' && timer <= 0) {
      phase = 'danger';
      timer = entry().danger;
      resolveWeather();
      return;
    }
    if (phase === 'danger' && timer <= 0) {
      phase = 'rest';
      timer = SNAIL_SHELTER.rest;
      if (!finished) message = '晴朗啦，松开壳继续前行';
      return;
    }
    if (phase === 'rest' && timer <= 0) nextWeather();
  }

  function holdKey(key) {
    if (!shelterKeys.has(key)) return;
    heldKeys.add(key);
    if (!finished && phase === 'approach') message = '小蜗牛收进壳里，松开才会继续前行';
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, SNAIL_SHELTER.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        const slice = Math.min(remaining, 0.016);
        remaining -= slice;
        elapsed += slice;
        step(slice);
        if (!finished && elapsed >= SNAIL_SHELTER.limit - 1e-9) {
          elapsed = SNAIL_SHELTER.limit;
          finish(false);
        }
      }
    },
    input(type, payload = {}) {
      if (finished) return;
      const key = String(payload.key || '').toLowerCase();
      if (type === 'primary-down' && validPoint(payload)) {
        pointerHeld = true;
        if (phase === 'approach') message = '小蜗牛收进壳里，松开才会继续前行';
      } else if (type === 'primary-up' || type === 'primary-cancel') {
        pointerHeld = false;
      } else if (type === 'key-down' && !payload.repeat) holdKey(key);
      else if (type === 'key-up') heldKeys.delete(key);
    },
    getState() {
      return {
        elapsed,
        score,
        cleared,
        saves,
        misses,
        lives,
        stage: stageFor(cleared),
        phase,
        timer,
        sheltered: sheltered(),
        entry: { ...entry() },
        course: course.map((item) => ({ ...item })),
        finished,
        won,
        extra: `${cleared} / ${SNAIL_SHELTER.total} 阵 · 护叶 ${lives}`,
        hint: message,
      };
    },
    draw(ctx) {
      const current = entry();
      const hiding = sheltered();
      ctx.fillStyle = '#f4ede2';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '蜗牛收壳', 104, 32, 24);
      label(ctx, `第 ${stageFor(cleared) + 1} 段 · 天气 ${cleared}/12`, 470, 32, 15, '#5d6b60');
      const sky = ctx.createLinearGradient(0, 58, 0, 390);
      sky.addColorStop(0, '#edf1dc');
      sky.addColorStop(1, '#bfd4bd');
      roundRect(ctx, 24, 58, 552, 332, 34, sky, '#88a88b');
      drawGarden(ctx, cleared);
      drawWeather(ctx, current, phase, timer);
      drawSnail(ctx, hiding, pulse);
      drawLeaves(ctx, lives);
      roundRect(ctx, 58, 404, 484, 58, 24, '#fff9e9');
      label(ctx, message, 300, 428, 12, pulse < 0 ? '#a25756' : '#5d655d');
      label(
        ctx,
        hiding ? '收壳中 · 松开继续' : phase === 'warning' ? '现在按住收壳' : '探头前行中',
        300,
        449,
        11,
        '#776f63',
      );
    },
    destroy() {
      finished = true;
      heldKeys.clear();
      pointerHeld = false;
    },
  };
}

function drawGarden(ctx, offset) {
  ctx.fillStyle = 'rgba(255,255,244,.46)';
  for (let x = 54; x < 570; x += 47) {
    const y = 92 + ((x * 7 + offset * 19) % 125);
    ctx.beginPath();
    ctx.arc(x, y, 4 + ((x + offset) % 5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#e6d0a0';
  ctx.lineWidth = 48;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(50, 326);
  ctx.bezierCurveTo(190, 270, 370, 365, 550, 304);
  ctx.stroke();
}

function drawWeather(ctx, entry, phase, timer) {
  if (phase === 'approach' || phase === 'rest') return;
  const warning = phase === 'warning';
  const alpha = warning ? 0.45 + Math.sin(timer * 18) * 0.18 : 0.9;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (entry.kind === 'dew') {
    ctx.fillStyle = '#6f9fb9';
    for (const [x, y] of [
      [220, 112],
      [294, 82],
      [372, 120],
      [438, 94],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x, y - 18);
      ctx.quadraticCurveTo(x + 18, y + 8, x, y + 20);
      ctx.quadraticCurveTo(x - 18, y + 8, x, y - 18);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#6e896e';
    ctx.beginPath();
    ctx.ellipse(344, 158, 166, 58, -0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f1e8cb';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(210, 185);
    ctx.lineTo(475, 120);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSnail(ctx, hiding, pulse) {
  ctx.save();
  ctx.translate(238, 296);
  ctx.fillStyle = pulse < 0 ? '#d78f7c' : '#7fa67a';
  ctx.beginPath();
  ctx.ellipse(-40, 24, hiding ? 35 : 63, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!hiding) {
    ctx.fillStyle = '#91b486';
    ctx.beginPath();
    ctx.arc(-79, 7, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#647b67';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-89, -8);
    ctx.lineTo(-98, -31);
    ctx.moveTo(-70, -8);
    ctx.lineTo(-62, -33);
    ctx.stroke();
  }
  ctx.fillStyle = pulse > 0.15 ? '#d79a67' : '#c98265';
  ctx.beginPath();
  ctx.arc(3, 4, 50, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f0c59d';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(3, 4, 33, -1.4, Math.PI * 1.4);
  ctx.arc(3, 4, 16, -1.4, Math.PI * 1.35);
  ctx.stroke();
  ctx.restore();
}

function drawLeaves(ctx, lives) {
  for (let index = 0; index < SNAIL_SHELTER.lives; index++) {
    ctx.fillStyle = index < lives ? '#6f9c75' : 'rgba(104,127,105,.22)';
    ctx.beginPath();
    ctx.ellipse(58 + index * 31, 84, 12, 7, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}
