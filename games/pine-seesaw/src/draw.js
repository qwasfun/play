import { label, roundRect } from '@playground/game-sdk';
import { CONTROLS, DWELL, EDGE, ROUND_LIMIT } from './mechanics.js';

const ink = '#344842';
const green = '#476455';

function circle(ctx, x, y, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function pinecone(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#884e36';
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d39361';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [offsetX, offsetY] of [
    [-6, -9],
    [6, -9],
    [0, -2],
    [-7, 5],
    [7, 5],
    [0, 12],
  ]) {
    ctx.beginPath();
    ctx.moveTo(offsetX - 4, offsetY);
    ctx.quadraticCurveTo(offsetX, offsetY + 6, offsetX + 4, offsetY);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBoard(ctx, state) {
  ctx.fillStyle = '#f8efe2';
  ctx.fillRect(0, 0, 600, 480);
  label(ctx, '松果跷板', 103, 30, 24, ink);
  label(ctx, state.extra, 479, 30, 17, green);
  const landscape = ctx.createLinearGradient(0, 58, 0, 335);
  landscape.addColorStop(0, '#d6e5e5');
  landscape.addColorStop(1, '#eff1e1');
  roundRect(ctx, 24, 55, 552, 280, 27, landscape);
  circle(ctx, 468, 127, 41, '#fae3b5');
  ctx.fillStyle = '#f9f4e8';
  ctx.beginPath();
  ctx.moveTo(29, 248);
  ctx.quadraticCurveTo(161, 202, 310, 252);
  ctx.quadraticCurveTo(455, 288, 571, 222);
  ctx.lineTo(571, 303);
  ctx.quadraticCurveTo(572, 329, 543, 332);
  ctx.lineTo(55, 332);
  ctx.quadraticCurveTo(29, 330, 29, 304);
  ctx.fill();
  for (const x of [73, 114, 166, 489, 532]) {
    const y = 248 + (x % 22);
    ctx.fillStyle = '#acc1af';
    ctx.beginPath();
    ctx.moveTo(x, y - 61);
    ctx.lineTo(x - 16, y);
    ctx.lineTo(x + 16, y);
    ctx.closePath();
    ctx.fill();
    roundRect(ctx, x - 2, y - 8, 4, 18, 2, '#9c927b');
  }

  const banner = state.settle || state.finished;
  label(
    ctx,
    banner ? state.feedback || '时间到' : '松手后，空心菱形就是预计停点',
    300,
    87,
    18,
    ink,
  );
  ctx.fillStyle = '#ab7858';
  ctx.beginPath();
  ctx.moveTo(300, 231);
  ctx.lineTo(253, 308);
  ctx.lineTo(347, 308);
  ctx.closePath();
  ctx.fill();
  roundRect(ctx, 223, 301, 154, 11, 5, '#966749');

  ctx.save();
  ctx.translate(300, 232);
  ctx.rotate(state.angle);
  roundRect(ctx, -EDGE, -8, EDGE * 2, 18, 8, '#a36e4e');
  roundRect(ctx, -EDGE, -8, EDGE * 2, 7, 3, '#d6aa7d');
  const { center, halfWidth } = state.target;
  roundRect(ctx, center - halfWidth, -12, halfWidth * 2, 11, 5, '#f0c46f', '#a7783b');

  if (!banner && Math.abs(state.coast) <= EDGE) {
    ctx.strokeStyle = '#465b57';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(state.coast, 17);
    ctx.lineTo(state.coast + 6, 24);
    ctx.lineTo(state.coast, 31);
    ctx.lineTo(state.coast - 6, 24);
    ctx.closePath();
    ctx.stroke();
  }
  if (Math.abs(state.x) <= EDGE) pinecone(ctx, state.x, -29, state.x / 18);
  ctx.restore();

  roundRect(ctx, 101, 112, 398, 9, 4, '#f4f3e6');
  const remaining = Math.max(0, 1 - state.roundTime / ROUND_LIMIT);
  const remainingWidth = 398 * remaining;
  if (remainingWidth > 1) roundRect(ctx, 101, 112, remainingWidth, 9, 4, '#7d9d8a');
  if (state.dwell > 0 && !banner) {
    roundRect(ctx, 223, 145, 154, 9, 4, '#fff5d9');
    roundRect(ctx, 223, 145, 154 * Math.min(1, state.dwell / DWELL), 9, 4, '#bb7e45');
    label(ctx, '停稳中', 300, 169, 15, green);
  }

  for (const { bounds, direction, caption } of [
    { bounds: CONTROLS.left, direction: -1, caption: '← 左倾' },
    { bounds: CONTROLS.right, direction: 1, caption: '右倾 →' },
  ]) {
    const [start, end] = bounds;
    const pressed = direction === state.tilt;
    roundRect(
      ctx,
      start,
      CONTROLS.top,
      end - start,
      CONTROLS.bottom - CONTROLS.top,
      21,
      pressed ? '#537565' : '#e3ebe0',
      '#8fa996',
    );
    label(ctx, caption, (start + end) / 2, 395, 25, pressed ? '#fff8ee' : ink);
  }
  label(ctx, '按住倾斜 · 松手回平', 300, 459, 16, green);
}
