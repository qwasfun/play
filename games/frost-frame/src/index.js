import { label, roundRect } from '@playground/game-sdk';
import {
  AXES,
  CHANCES,
  LIMIT,
  PHOTOS,
  POINTS,
  REST,
  SHUTTER,
  aligned,
  cursorAt,
  makeScenes,
} from './mechanics.js';

const keys = new Set([' ', 'enter']);

export function createGame({ seed = 0, onFinish = () => {} } = {}) {
  const scenes = makeScenes(seed);
  let index = 0;
  let photos = 0;
  let misses = 0;
  let elapsed = 0;
  let sweep = 0;
  let rest = 0;
  let phase = 'x';
  let lockedX;
  let lockedY;
  let note = '';
  let finished = false;
  const scene = () => scenes[index];

  function cursor() {
    const subject = scene();
    return cursorAt(
      phase,
      subject.level,
      phase === 'x' ? subject.reverseX : subject.reverseY,
      sweep,
    );
  }

  function finish(won, message) {
    finished = true;
    note = message;
    onFinish({ score: photos * POINTS, elapsed, won, photos, misses });
  }

  function lock() {
    const subject = scene();
    const value = cursor();
    const correct = aligned(value, subject[phase], subject.radius);
    if (phase === 'x') lockedX = value;
    else lockedY = value;
    if (correct && phase === 'x') {
      phase = 'y';
      sweep = 0;
      return;
    }
    if (correct) photos++;
    else misses++;
    note = correct ? '霜花入册！' : '游标在金框外，再试一次';
    phase = 'rest';
    rest = REST;
    if (photos === PHOTOS) finish(true, '十二朵霜花都拍进相册啦！');
    else if (misses === CHANCES) finish(false, '三次机会用完了，已拍的照片计入成绩');
  }

  function hint() {
    if (finished || phase === 'rest') return note;
    const subject = scene();
    const axis = phase === 'x' ? '横向' : '纵向';
    return aligned(cursor(), subject[phase], subject.radius)
      ? `现在锁定${axis}！`
      : `等游标进入金框，再锁定${axis}`;
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      const step = Math.min(dt, LIMIT - elapsed);
      elapsed += step;
      if (phase === 'rest') {
        if (step >= rest) {
          index = photos;
          phase = 'x';
          sweep = step - rest;
          rest = 0;
          lockedX = undefined;
          lockedY = undefined;
        } else rest -= step;
      } else sweep += step;
      if (elapsed >= LIMIT - 1e-9) {
        elapsed = LIMIT;
        finish(false, '时间到，已拍的照片都留在相册里');
      }
    },
    input(type, payload = {}) {
      if (finished || phase === 'rest') return;
      const key =
        type === 'key-down' && !payload.repeat && keys.has(String(payload.key).toLowerCase());
      const press =
        type === 'primary-down' &&
        payload.x >= SHUTTER.left &&
        payload.x <= SHUTTER.right &&
        payload.y >= SHUTTER.top &&
        payload.y <= SHUTTER.bottom;
      if (key || press) lock();
    },
    getState() {
      return {
        elapsed,
        phase,
        photos,
        misses,
        lockedX,
        lockedY,
        finished,
        cursor: phase === 'rest' ? null : cursor(),
        score: photos * POINTS,
        extra: `${photos} / ${PHOTOS} 张 · 剩 ${CHANCES - misses} 次机会`,
        hint: hint(),
      };
    },
    draw(ctx) {
      const { x, y, radius } = scene();
      const active = !finished && phase !== 'rest';
      const value = active ? cursor() : null;
      const ready = active && aligned(value, scene()[phase], radius);
      const xLine = phase === 'x' && active ? value : lockedX;
      const yLine = phase === 'y' && active ? value : lockedY;
      ctx.fillStyle = '#eee8dc';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '霜窗取景', 119, 37, 29, '#514f44');
      label(ctx, `相册 ${photos} / ${PHOTOS}`, 466, 40, 22, '#516b61');
      roundRect(ctx, 60, 74, 480, 280, 24, '#a57c61');
      roundRect(ctx, 73, 87, 454, 254, 14, '#bfd8df');
      for (const [px, py, r] of [
        [96, 111, 12],
        [498, 314, 16],
        [101, 313, 17],
        [496, 112, 13],
      ]) {
        drawFlake(ctx, px, py, r, '#e9f1eb');
      }
      ctx.lineWidth = 3;
      roundRect(ctx, x - radius, y - radius, 2 * radius, 2 * radius, 7, '#f8e4a4', '#8f603c');
      drawFlake(ctx, x, y, Math.min(16, radius - 4), '#fff9e9');
      if (xLine != null) drawCursor(ctx, 'x', xLine, phase === 'x' && ready);
      if (yLine != null) drawCursor(ctx, 'y', yLine, phase === 'y' && ready);
      const { left, right, top, bottom } = SHUTTER;
      roundRect(
        ctx,
        left,
        top,
        right - left,
        bottom - top,
        18,
        ready ? '#f1ca79' : active ? '#396b60' : '#d5ded2',
      );
      label(
        ctx,
        active ? (phase === 'x' ? '锁定横向' : '锁定纵向') : '拍霜花',
        300,
        399,
        26,
        active && !ready ? '#fff9e9' : '#344b42',
      );
      label(ctx, hint(), 300, 453, 18, '#465b54');
    },
    destroy() {
      finished = true;
    },
  };
}

function drawCursor(ctx, axis, value, ready) {
  const vertical = axis === 'x';
  ctx.save();
  ctx.lineWidth = ready ? 4 : 2.5;
  ctx.strokeStyle = ready ? '#854722' : '#31665f';
  ctx.setLineDash(ready ? [] : [6, 5]);
  ctx.beginPath();
  ctx.moveTo(vertical ? value : AXES.x.min, vertical ? AXES.y.min : value);
  ctx.lineTo(vertical ? value : AXES.x.max, vertical ? AXES.y.max : value);
  ctx.stroke();
  ctx.restore();
}

function drawFlake(ctx, x, y, radius, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    ctx.moveTo(-radius * 0.24, -radius * 0.66);
    ctx.lineTo(0, -radius * 0.39);
    ctx.lineTo(radius * 0.24, -radius * 0.66);
    ctx.stroke();
    ctx.rotate(Math.PI / 3);
  }
  ctx.restore();
}
