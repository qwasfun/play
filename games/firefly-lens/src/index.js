import { label, roundRect } from '@playground/game-sdk';
import { FIREFLY_LENS, generateScenes, isShutterPoint, lensPoint, targetPoint } from './scenes.js';

export { FIREFLY_LENS, generateScenes, isShutterPoint, lensPoint, targetPoint } from './scenes.js';

const leftKeys = new Set(['arrowleft', 'a']);
const rightKeys = new Set(['arrowright', 'd']);
const upKeys = new Set(['arrowup', 'w']);
const downKeys = new Set(['arrowdown', 's']);
const shutterKeys = new Set([' ', 'enter']);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const scenes = generateScenes(seed);
  const held = new Set();
  let elapsed = 0;
  let score = 0;
  let captures = 0;
  let shots = 0;
  let lives = FIREFLY_LENS.lives;
  let lens = { x: 300, y: 235 };
  let focus = 0;
  let dragging = false;
  let finished = false;
  let won = false;
  let flash = 0;
  let message = '移动取景框，让金色萤火留在圆窗里慢慢对焦';

  const scene = () => scenes[Math.min(captures, scenes.length - 1)];
  const ready = () => focus >= FIREFLY_LENS.focusNeeded - 1e-6;

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    held.clear();
    if (success) message = '八只萤火都留在相册里，花园亮成一页温柔星图！';
    else if (lives === 0) message = '三片相纸用完啦，等萤火慢下来再试一次';
    else message = `拍到 ${captures} 只萤火，夜色先替你把余光收好`;
    onFinish({ score, elapsed, won, captures, shots, lives });
  }

  function moveTo(point) {
    const next = lensPoint(point);
    if (!next || finished) return false;
    lens = next;
    return true;
  }

  function shutter() {
    if (finished) return false;
    shots++;
    if (ready()) {
      captures++;
      score = captures * FIREFLY_LENS.score;
      focus = 0;
      flash = 1;
      sound('collect');
      if (captures === FIREFLY_LENS.total) finish(true);
      else message = `第 ${captures} 张清清亮亮，下一只萤火藏在新花影里`;
      return true;
    }
    lives--;
    focus = 0;
    flash = -1;
    message = '焦圈还没合拢，相纸轻轻晃了一下';
    sound('hit');
    if (lives === 0) finish(false);
    return false;
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      const step = Math.min(dt, FIREFLY_LENS.limit - elapsed);
      elapsed += step;
      let dx = Number(held.has('right')) - Number(held.has('left'));
      let dy = Number(held.has('down')) - Number(held.has('up'));
      if (dx || dy) {
        const length = Math.hypot(dx, dy);
        dx /= length;
        dy /= length;
        lens.x = clamp(lens.x + dx * FIREFLY_LENS.speed * step, 48, 552);
        lens.y = clamp(lens.y + dy * FIREFLY_LENS.speed * step, 72, 372);
      }
      const target = targetPoint(scene(), elapsed);
      if (distance(lens, target) <= FIREFLY_LENS.focusRadius)
        focus = Math.min(FIREFLY_LENS.focusNeeded, focus + step);
      else focus = Math.max(0, focus - step * 1.5);
      if (ready() && !message.includes('按下快门'))
        message = '对焦好啦，按下快门把这点微光收进相册';
      flash += (0 - flash) * Math.min(1, step * 6);
      if (!finished && elapsed >= FIREFLY_LENS.limit - 1e-9) finish(false);
    },
    input(type, payload = {}) {
      if (finished) return;
      const key = String(payload.key || '').toLowerCase();
      const direction = leftKeys.has(key)
        ? 'left'
        : rightKeys.has(key)
          ? 'right'
          : upKeys.has(key)
            ? 'up'
            : downKeys.has(key)
              ? 'down'
              : null;
      if (type === 'key-down') {
        if (direction) held.add(direction);
        else if (!payload.repeat && shutterKeys.has(key)) shutter();
      } else if (type === 'key-up' && direction) held.delete(direction);
      else if (type === 'primary-down') {
        if (isShutterPoint(payload)) shutter();
        else if (moveTo(payload)) dragging = true;
      } else if (type === 'primary-move' && dragging) moveTo(payload);
      else if (type === 'primary-up' || type === 'primary-cancel') dragging = false;
    },
    getState() {
      return {
        elapsed,
        score,
        captures,
        shots,
        lives,
        lens: { ...lens },
        focus,
        ready: ready(),
        finished,
        won,
        extra: `${captures} / ${FIREFLY_LENS.total} · 相纸 ${lives}`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f3eee5';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '萤窗追焦', 102, 34, 23);
      label(ctx, `相册 ${captures}/8 · 相纸 ${lives}`, 478, 34, 16, '#59685e');
      const sky = ctx.createLinearGradient(0, 60, 0, 386);
      sky.addColorStop(0, '#687282');
      sky.addColorStop(1, '#9eb59e');
      roundRect(ctx, 24, 58, 552, 330, 34, sky);
      drawGarden(ctx);
      const current = scene();
      for (const decoy of current.decoys) drawDecoy(ctx, decoy, elapsed);
      drawFirefly(ctx, targetPoint(current, elapsed), current.flower);
      drawLens(ctx, lens, focus / FIREFLY_LENS.focusNeeded, flash);
      roundRect(ctx, 235, 404, 130, 68, 30, ready() ? '#f0c96d' : '#ead9bf');
      label(ctx, ready() ? '按下快门' : '等待对焦', 300, 429, 15, '#5c594e');
      label(ctx, 'SPACE', 300, 450, 12, '#756b5f');
      roundRect(ctx, 42, 397, 170, 63, 24, '#fff9e8');
      label(
        ctx,
        `焦点 ${Math.round((focus / FIREFLY_LENS.focusNeeded) * 100)}%`,
        127,
        421,
        14,
        '#5d685f',
      );
      label(ctx, '拖动圆窗 · 方向键移动', 127, 443, 11, '#756b5f');
      roundRect(ctx, 388, 397, 170, 63, 24, '#fff9e8');
      label(ctx, message, 473, 428, 11, flash < 0 ? '#a45c58' : '#5d685f');
    },
    destroy() {
      finished = true;
      held.clear();
    },
  };
}

function drawGarden(ctx) {
  ctx.fillStyle = 'rgba(243,238,202,.18)';
  for (let x = 56; x < 570; x += 58) {
    ctx.beginPath();
    ctx.arc(x, 82 + ((x * 7) % 260), 8 + (x % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(245,237,206,.38)';
  ctx.lineWidth = 3;
  for (let x = 52; x < 570; x += 86) {
    ctx.beginPath();
    ctx.moveTo(x, 386);
    ctx.quadraticCurveTo(x - 18, 316, x + 12, 252);
    ctx.stroke();
  }
}

function drawFirefly(ctx, point, flower) {
  ctx.fillStyle = 'rgba(255,221,114,.22)';
  ctx.beginPath();
  ctx.arc(point.x, point.y, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ['#f4cc72', '#f0b875', '#efd37b', '#f2c26b'][flower];
  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 3) {
    ctx.beginPath();
    ctx.ellipse(
      point.x + Math.cos(angle) * 10,
      point.y + Math.sin(angle) * 10,
      6,
      11,
      angle,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.fillStyle = '#fff6ae';
  ctx.beginPath();
  ctx.arc(point.x, point.y, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawDecoy(ctx, decoy, elapsed) {
  const x = decoy.x + Math.cos(elapsed + decoy.phase) * 9;
  const y = decoy.y + Math.sin(elapsed * 1.2 + decoy.phase) * 7;
  ctx.fillStyle = 'rgba(203,222,220,.45)';
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226,239,232,.65)';
  ctx.beginPath();
  ctx.moveTo(x - 11, y);
  ctx.lineTo(x + 11, y);
  ctx.stroke();
}

function drawLens(ctx, lens, progress, flash) {
  ctx.save();
  ctx.strokeStyle = flash < 0 ? '#d47d72' : progress >= 1 ? '#f4d471' : '#fff5db';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(lens.x, lens.y, FIREFLY_LENS.lensRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#f4d471';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(
    lens.x,
    lens.y,
    FIREFLY_LENS.lensRadius - 10,
    -Math.PI / 2,
    -Math.PI / 2 + Math.PI * 2 * progress,
  );
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,249,223,.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lens.x - 74, lens.y);
  ctx.lineTo(lens.x + 74, lens.y);
  ctx.moveTo(lens.x, lens.y - 74);
  ctx.lineTo(lens.x, lens.y + 74);
  ctx.stroke();
  ctx.restore();
}
