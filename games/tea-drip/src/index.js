import { label, roundRect } from '@playground/game-sdk';
import {
  BOARDS,
  LIMIT,
  POINTS,
  REST,
  countDrops,
  cupPoint,
  edgeAt,
  edgePoint,
  makeTrays,
} from './mechanics.js';

export function createGame({ seed = 0, onFinish = () => {} } = {}) {
  const course = makeTrays(seed);
  let index = 0;
  let trays = 0;
  let elapsed = 0;
  let rest = 0;
  let selected = 0;
  let flow = [...course[0].flow];
  let counts = countDrops(course[0].size, course[0].edges, flow);
  let hint = '从目标为 0 的杯子看起，旁边的箭头都应该朝外';
  let finished = false;
  const history = [];
  const tray = () => course[index];

  function finish(won) {
    finished = true;
    hint = won ? '三张茶盘的露水都分好啦！' : `时间到，已配齐 ${trays} 张茶盘`;
    onFinish({ score: trays * POINTS, elapsed, won, trays });
  }

  function count() {
    counts = countDrops(tray().size, tray().edges, flow);
  }

  function flip(edge) {
    selected = edge;
    history.push(edge);
    flow[edge] = !flow[edge];
    count();
    if (counts.every((current, cup) => current === tray().target[cup])) {
      trays++;
      if (trays === BOARDS) finish(true);
      else {
        rest = REST;
        hint = '茶盘已配齐，准备换下一盘';
      }
    } else {
      const { a, b } = tray().edges[edge];
      const cup = flow[edge] ? b : a;
      hint = `这一滴送到第 ${Math.floor(cup / tray().cols) + 1} 行、第 ${(cup % tray().cols) + 1} 列`;
    }
  }

  function undo() {
    const edge = history.pop();
    if (edge === undefined) return;
    selected = edge;
    flow[edge] = !flow[edge];
    count();
    hint = '已退回上一次导槽转向';
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      const step = Math.min(dt, LIMIT - elapsed);
      elapsed += step;
      if (rest > 0) {
        rest = Math.max(0, rest - step);
        if (rest === 0) {
          index++;
          flow = [...tray().flow];
          selected = 0;
          history.length = 0;
          count();
          hint = '换上新茶盘，看看哪些杯子需要调整滴数';
        }
      }
      if (elapsed >= LIMIT - 1e-9) {
        elapsed = LIMIT;
        finish(false);
      }
    },
    input(type, payload = {}) {
      if (finished || rest) return;
      if (type === 'undo') {
        undo();
        return;
      }
      if (type === 'primary-down') {
        const edge = edgeAt(tray(), payload.x, payload.y);
        if (edge >= 0) flip(edge);
        return;
      }
      if (type !== 'key-down' || payload.repeat) return;
      const key = String(payload.key).toLowerCase();
      if (key === 'z') undo();
      if (key === ' ' || key === 'enter') flip(selected);
      const offset = key === 'arrowleft' ? -1 : key === 'arrowright' ? 1 : 0;
      if (offset) {
        const length = tray().edges.length;
        selected = (selected + offset + length) % length;
        hint = `已选第 ${selected + 1} 根导槽，按空格或回车翻转`;
      }
    },
    getState() {
      const matched = counts.filter((value, cup) => value === tray().target[cup]).length;
      return {
        elapsed,
        trays,
        score: trays * POINTS,
        finished,
        selected,
        counts: [...counts],
        flow: [...flow],
        extra: `${trays} / ${BOARDS} 盘 · ${matched}/${tray().size} 杯`,
        hint,
      };
    },
    draw(ctx) {
      const board = tray();
      ctx.fillStyle = '#e8ede0';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '茶盘分露', 126, 40, 28, '#3d5c50');
      label(ctx, `第 ${index + 1} 张茶盘`, 474, 40, 22, '#556a58');
      roundRect(ctx, 51, 68, 498, 329, 30, '#a48269');
      roundRect(ctx, 62, 79, 476, 307, 22, '#e9ddc6');
      for (const [edge, direction] of flow.entries()) {
        const { x, y, across } = edgePoint(board, edge);
        drawArrow(ctx, x, y, across, direction, edge === selected);
      }
      for (const [cup, current] of counts.entries()) {
        const { x, y } = cupPoint(board, cup);
        drawCup(ctx, x, y, current, board.target[cup]);
      }
      roundRect(ctx, 72, 418, 456, 47, 17, '#f8f2e1');
      label(ctx, '实际滴数 / 目标滴数', 300, 441, 21, '#3d5c50');
    },
    destroy() {
      finished = true;
    },
  };
}

function drawArrow(ctx, x, y, across, forwards, selected) {
  ctx.save();
  ctx.translate(x, y);
  if (!across) ctx.rotate(Math.PI / 2);
  roundRect(ctx, -25, -13, 50, 26, 10, selected ? '#f0c77c' : '#c2d6c9');
  if (!forwards) ctx.rotate(Math.PI);
  ctx.strokeStyle = '#345b54';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(13, 0);
  ctx.moveTo(5, -6);
  ctx.lineTo(13, 0);
  ctx.lineTo(5, 6);
  ctx.stroke();
  ctx.restore();
}

function drawCup(ctx, x, y, actual, target) {
  const matched = actual === target;
  roundRect(ctx, x + 21, y - 8, 14, 16, 7, '#ad846d');
  roundRect(ctx, x - 29, y - 28, 58, 56, 25, matched ? '#648d77' : '#b88469');
  roundRect(ctx, x - 24, y - 23, 48, 46, 21, matched ? '#eff2d2' : '#fff0d3');
  label(ctx, `${actual}/${target}`, x, y, 21, '#35564d');
}
