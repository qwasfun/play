import { label, roundRect } from '@playground/game-sdk';
import {
  adjustGlow,
  FIREFLY_GLOW,
  generateGlowCourse,
  isMatched,
  targetWindow,
} from './mechanics.js';

export {
  adjustGlow,
  FIREFLY_GLOW,
  generateGlowCourse,
  isMatched,
  targetWindow,
} from './mechanics.js';

const glowKeys = new Set([' ', 'enter', 'arrowup', 'w']);
const validPoint = (point) =>
  Number.isFinite(point?.x) &&
  Number.isFinite(point?.y) &&
  point.x >= 0 &&
  point.x <= 600 &&
  point.y >= 0 &&
  point.y <= 480;
const percent = (value) => Math.round(value * 100);

export function createGame({ seed = 0, onFinish = () => {}, sound = () => {} }) {
  const course = generateGlowCourse(seed);
  const heldKeys = new Set();
  let pointerHeld = false;
  let elapsed = 0;
  let roundElapsed = 0;
  let progress = 0;
  let rounds = 0;
  let score = 0;
  let glow = 0.5;
  let slips = 0;
  let changes = 0;
  let inside = false;
  let phase = 'tracking';
  let transition = 0;
  let finished = false;
  let won = false;
  let pulse = 0;
  let message = '按住聚光、松开收光，跟着月光带慢慢呼吸';

  const holding = () => pointerHeld || heldKeys.size > 0;
  const entry = () => course[Math.min(rounds, course.length - 1)];
  const window = () => targetWindow(entry(), roundElapsed);

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    pointerHeld = false;
    heldKeys.clear();
    message = success
      ? '三盏花灯都盛满微光，夜花园亮起温柔星河！'
      : `点亮了 ${rounds} 盏花灯，下一次再陪萤火多守一会儿`;
    onFinish({ score, elapsed, won, rounds, slips, changes });
  }

  function completeRound() {
    rounds++;
    score = rounds * FIREFLY_GLOW.score;
    pulse = 1;
    sound('collect');
    pointerHeld = false;
    heldKeys.clear();
    if (rounds === FIREFLY_GLOW.rounds) {
      finish(true);
      return;
    }
    phase = 'transition';
    transition = FIREFLY_GLOW.transition;
    message = `第 ${rounds} 盏花灯亮起来了，下一束月光会更灵动`;
  }

  function setPointer(value) {
    const before = holding();
    pointerHeld = value;
    if (before !== holding()) changes++;
  }

  function updateTracking(dt) {
    roundElapsed += dt;
    glow = adjustGlow(glow, holding(), dt);
    const band = window();
    const matched = isMatched(glow, band);
    if (inside && !matched) slips++;
    inside = matched;
    if (matched) {
      progress += dt;
      pulse += (1 - pulse) * Math.min(1, dt * 5);
      message = '微光正好落在月光里，稳稳守住';
    } else {
      progress = Math.max(0, progress - dt * 0.12);
      pulse += (0 - pulse) * Math.min(1, dt * 4);
      message = glow < band.low ? '月光更亮一些，按住聚拢微光' : '月光柔下来啦，松开让微光收一收';
    }
    if (progress + 1e-9 >= entry().goal) completeRound();
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, FIREFLY_GLOW.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        const slice = Math.min(remaining, 0.016);
        remaining -= slice;
        elapsed += slice;
        if (phase === 'transition') {
          transition -= slice;
          if (transition <= 0) {
            phase = 'tracking';
            roundElapsed = 0;
            progress = 0;
            glow = 0.5;
            inside = false;
            message = `第 ${rounds + 1} 盏花灯，跟上新的月光亮度`;
          }
        } else updateTracking(slice);
        if (!finished && elapsed >= FIREFLY_GLOW.limit - 1e-9) {
          elapsed = FIREFLY_GLOW.limit;
          finish(false);
        }
      }
    },
    input(type, payload = {}) {
      if (finished || phase !== 'tracking') return;
      const key = String(payload.key || '').toLowerCase();
      if (type === 'primary-down' && validPoint(payload)) setPointer(true);
      else if (type === 'primary-up' || type === 'primary-cancel') setPointer(false);
      else if (type === 'key-down' && glowKeys.has(key) && !payload.repeat) {
        const before = holding();
        heldKeys.add(key);
        if (before !== holding()) changes++;
      } else if (type === 'key-up' && glowKeys.has(key)) {
        const before = holding();
        heldKeys.delete(key);
        if (before !== holding()) changes++;
      }
    },
    getState() {
      const band = window();
      const lampProgress = phase === 'transition' ? 1 : Math.min(1, progress / entry().goal);
      return {
        elapsed,
        score,
        rounds,
        slips,
        changes,
        glow,
        holding: holding(),
        inside,
        phase,
        progress,
        roundElapsed,
        entry: { ...entry() },
        window: { ...band },
        course: course.map((item) => ({ ...item })),
        finished,
        won,
        extra: `${rounds} / ${FIREFLY_GLOW.rounds} 盏 · 本盏 ${percent(lampProgress)}%`,
        hint:
          finished || phase === 'transition'
            ? message
            : `微光 ${percent(glow)}% · 目标 ${percent(band.low)}–${percent(band.high)}% · ${message}`,
      };
    },
    draw(ctx) {
      const band = window();
      const lampProgress = phase === 'transition' ? 1 : Math.min(1, progress / entry().goal);
      ctx.fillStyle = '#f3eee4';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '萤火守光', 104, 32, 24);
      label(ctx, `花灯 ${rounds}/3 · 守光 ${percent(lampProgress)}%`, 472, 32, 15, '#5c6c64');
      const sky = ctx.createLinearGradient(0, 58, 0, 388);
      sky.addColorStop(0, '#163d3b');
      sky.addColorStop(1, '#2b6251');
      roundRect(ctx, 24, 58, 552, 332, 34, sky, '#6f9475');
      drawGarden(ctx, elapsed);
      drawLamps(ctx, rounds, lampProgress);
      drawFirefly(ctx, glow, pulse, inside);
      drawMeter(ctx, glow, band);
      roundRect(ctx, 58, 404, 484, 58, 24, '#fff8e8');
      label(ctx, message, 300, 429, 12, inside ? '#64724f' : '#6d625b');
      label(
        ctx,
        holding() ? '按住聚光中 · 松开会慢慢变暗' : '松开收光中 · 按住会慢慢变亮',
        300,
        450,
        11,
        '#776f63',
      );
    },
    destroy() {
      finished = true;
      pointerHeld = false;
      heldKeys.clear();
    },
  };
}

function drawGarden(ctx, time) {
  ctx.fillStyle = '#f4d77e';
  for (let index = 0; index < 18; index++) {
    const x = 52 + ((index * 71) % 500);
    const y = 88 + ((index * 43) % 245);
    const twinkle = 0.35 + Math.sin(time * 2.2 + index) * 0.18;
    ctx.globalAlpha = twinkle;
    ctx.beginPath();
    ctx.arc(x, y, 2 + (index % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#17382e';
  ctx.beginPath();
  ctx.ellipse(300, 382, 278, 74, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawLamps(ctx, rounds, progress) {
  for (let index = 0; index < 3; index++) {
    const lit = index < rounds ? 1 : index === rounds ? progress : 0;
    const x = 224 + index * 76;
    ctx.fillStyle = `rgba(255,220,125,${0.18 + lit * 0.7})`;
    ctx.beginPath();
    ctx.arc(x, 104, 28 + lit * 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f4e5b5';
    ctx.lineWidth = 3;
    roundRect(ctx, x - 18, 86, 36, 40, 12, 'rgba(255,248,214,.16)', '#f4e5b5');
  }
}

function drawFirefly(ctx, glow, pulse, matched) {
  const radius = 28 + glow * 44;
  ctx.save();
  ctx.shadowColor = matched ? '#fff0a6' : '#e4bb69';
  ctx.shadowBlur = 22 + glow * 34 + pulse * 12;
  ctx.fillStyle = `rgba(255,226,132,${0.35 + glow * 0.58})`;
  ctx.beginPath();
  ctx.arc(300, 232, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff8d7';
  ctx.beginPath();
  ctx.arc(300, 232, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#83aa83';
  ctx.beginPath();
  ctx.ellipse(274, 218, 25, 11, -0.45, 0, Math.PI * 2);
  ctx.ellipse(326, 218, 25, 11, 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMeter(ctx, glow, band) {
  const x = 95;
  const width = 410;
  roundRect(ctx, x, 344, width, 24, 12, '#234b42');
  roundRect(ctx, x + band.low * width, 344, (band.high - band.low) * width, 24, 12, '#e8c56d');
  ctx.fillStyle = '#fff9dc';
  ctx.strokeStyle = '#d9985e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x + glow * width, 356, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}
