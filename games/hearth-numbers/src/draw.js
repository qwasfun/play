import { label, roundRect } from '@playground/game-sdk';
import { cardPoint, operationPoint, operations } from './mechanics.js';

const ink = '#52392c';
const moss = '#3c5b48';

export function drawTable(ctx, { cards, selected, puzzle, lastEquation, hint }) {
  ctx.fillStyle = '#ece5d6';
  ctx.fillRect(0, 0, 600, 480);
  const tabletop = ctx.createLinearGradient(0, 16, 600, 464);
  tabletop.addColorStop(0, '#f5dec3');
  tabletop.addColorStop(1, '#e2b994');
  roundRect(ctx, 19, 18, 562, 444, 32, tabletop);
  roundRect(ctx, 39, 36, 522, 406, 23, undefined, '#c8926b');

  roundRect(ctx, 212, 50, 176, 111, 25, '#a05037');
  label(ctx, '目标数', 300, 77, 16, '#ffe9c6');
  label(ctx, puzzle.target, 300, 116, 46, '#fff6e2');
  drawSprig(ctx, 103, 129, -1);
  drawSprig(ctx, 497, 129, 1);

  for (let index = 0; index < puzzle.cards.length; index++) {
    const { x, y } = cardPoint(index);
    const value = cards[index];
    if (value === undefined) {
      roundRect(ctx, x - 53, y - 55, 106, 110, 17, '#e3be9b', '#c69370');
      continue;
    }
    const order = selected.indexOf(index) + 1;
    roundRect(ctx, x - 53, y - 51, 106, 110, 17, '#bb8b6b');
    roundRect(ctx, x - 53, y - 55, 106, 110, 17, order ? '#fae6a7' : '#fff6df', '#b58867');
    label(ctx, index + 1, x - 32, y - 34, 14, ink);
    if (order) {
      roundRect(ctx, x + 16, y - 48, 30, 25, 7, moss);
      label(ctx, order === 1 ? '先' : '后', x + 31, y - 35, 14, '#fff8e4');
    }
    label(ctx, value, x, y + 5, 35, ink);
  }

  label(ctx, lastEquation || '选两张数字签', 300, 319, 21, ink);
  for (const [index, { symbol, name }] of operations.entries()) {
    const { x, y } = operationPoint(index);
    const available = index < puzzle.operationCount;
    roundRect(ctx, x - 63, y - 32, 126, 64, 16, available ? moss : '#d9ba9b');
    label(ctx, `${symbol} ${name}`, x, y - 5, 22, available ? '#fff5da' : '#624738');
    label(
      ctx,
      available ? String(index + 5) : '下一桌开放',
      x,
      y + 18,
      13,
      available ? '#f1e8cb' : '#624738',
    );
  }
  label(ctx, hint, 300, 424, 16, ink);
}

function drawSprig(ctx, x, y, direction) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction, 1);
  ctx.strokeStyle = '#6b7961';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-33, 8);
  ctx.quadraticCurveTo(5, -12, 31, -42);
  ctx.stroke();
  ctx.fillStyle = '#6f8969';
  for (const [dx, dy] of [
    [-10, -6],
    [6, -19],
    [23, -34],
  ]) {
    ctx.beginPath();
    ctx.ellipse(dx, dy - 8, 5, 14, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
