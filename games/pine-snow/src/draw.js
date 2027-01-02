import { label, roundRect } from '@playground/game-sdk';
import { OVERLOAD, READY, TARGET, branchX } from './mechanics.js';

const ink = '#334b46';

function snowball(ctx, x, y, radius, fill = '#fffaf0') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function drawSnow(ctx, { branches, elapsed, cleared, message }) {
  ctx.fillStyle = '#edf1e8';
  ctx.fillRect(0, 0, 600, 480);
  const sky = ctx.createLinearGradient(0, 45, 0, 430);
  sky.addColorStop(0, '#d6e7e6');
  sky.addColorStop(1, '#eef0de');
  roundRect(ctx, 16, 20, 568, 424, 30, sky);
  snowball(ctx, 492, 77, 30, '#f9e3b9');
  label(ctx, '松枝抖雪', 135, 56, 28, ink);
  label(ctx, `抖好 ${cleared} / ${TARGET} 捧`, 301, 87, 20, ink);
  for (let i = 0; i < 28; i++) {
    snowball(ctx, 28 + ((i * 79) % 544), 112 + ((i * 39 + elapsed * 22) % 305), 1 + (i % 3));
  }
  for (const [index, branch] of branches.entries()) {
    drawBranch(ctx, branchX(index), index, branch, elapsed);
  }
  roundRect(ctx, 55, 425, 490, 41, 16, '#fbf2dc', '#dfd1b8');
  label(ctx, message, 300, 445, 18, ink);
}

function drawBranch(ctx, x, index, branch, elapsed) {
  const ready = branch.snow >= READY;
  const urgent = branch.snow === OVERLOAD - 1;
  roundRect(
    ctx,
    x - 61,
    113,
    122,
    294,
    20,
    ready ? '#fff0cb' : '#f4f4e9',
    ready ? '#ad7840' : '#9ab2a3',
  );
  const sinceShake = elapsed - branch.shakenAt;
  const sway = sinceShake < 0.32 ? Math.sin(sinceShake * 66) * (1 - sinceShake / 0.32) * 0.16 : 0;
  ctx.save();
  ctx.translate(x, 213);
  ctx.rotate(sway + branch.snow * 0.036);
  ctx.strokeStyle = '#94775b';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-30, 36);
  ctx.lineTo(29, -43);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const dx = -26 + i * 14;
    const dy = 26 - i * 19;
    ctx.fillStyle = i % 2 ? '#719583' : '#526f61';
    ctx.beginPath();
    ctx.moveTo(dx + 20, dy - 29);
    ctx.lineTo(dx - 29, dy + 4);
    ctx.lineTo(dx + 32, dy + 10);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < branch.snow; i++) snowball(ctx, -23 + 14 * i, 11 - i * 15, 10);
  ctx.restore();

  const progress = (elapsed - branch.last) / (branch.next - branch.last);
  roundRect(ctx, x - 44, 287, 88, 8, 4, '#dddccc');
  if (progress > 0.04)
    roundRect(ctx, x - 44, 287, 88 * progress, 8, 4, urgent ? '#aa6541' : '#749889');
  label(ctx, `${branch.snow} 团`, x, 321, 24, ink);
  label(ctx, urgent ? '快满' : ready ? '可以抖' : '积雪中', x, 353, 17, urgent ? '#7d4329' : ink);
  roundRect(ctx, x - 22, 370, 44, 28, 9, ready ? '#9c6a44' : '#507065');
  label(ctx, index + 1, x, 384, 17, '#fff9e8');
}
