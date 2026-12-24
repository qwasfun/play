import { label, roundRect } from '@playground/game-sdk';
import {
  BOARD,
  GOAL,
  LIMIT,
  POINTS,
  ROUNDS,
  SWITCH,
  makePuzzles,
  pivotPoint,
  solved,
  turn,
} from './mechanics.js';

const arrowKeys = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const clampAxis = (value) => Math.max(0, Math.min(1, value));
const tileColors = [
  '#bddacf',
  '#d6e5bd',
  '#f0daa5',
  '#a9cacc',
  '#ecc3aa',
  '#e9b6b3',
  '#d8c9e1',
  '#c1cfe4',
  '#f4c992',
];

export function createGame({ seed = 0, onFinish = () => {}, sound = () => {} } = {}) {
  const puzzles = makePuzzles(seed);
  let board = puzzles[0].board;
  let windows = 0;
  let elapsed = 0;
  let transition = 0;
  let selection = 0;
  let direction = 1;
  let finished = false;
  let hint = '点圆轴转动四块窗花，照着右侧小窗复原';
  const history = [];

  function finish(won) {
    if (finished) return;
    finished = true;
    hint = won ? '三扇冬窗都拼好啦！' : `时间到，已复原 ${windows} 扇冬窗`;
    onFinish({ score: windows * POINTS, elapsed, won, windows });
  }

  function rotate(pivot) {
    selection = pivot;
    history.push(board);
    board = turn(board, pivot, direction);
    if (!solved(board)) {
      hint = '用「换向」切换顺转和逆转，按 Z 可撤销';
      return;
    }
    windows++;
    sound('collect');
    if (windows === ROUNDS) {
      finish(true);
      return;
    }
    hint = '这一扇拼好了，下一扇马上打开';
    history.length = 0;
    transition = 0.6;
  }

  function undo() {
    if (history.length) {
      board = history.pop();
      hint = '已退回上一次转动';
    }
  }

  function changeDirection() {
    direction *= -1;
    hint = direction === 1 ? '已换向：顺时针转动' : '已换向：逆时针转动';
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      elapsed = Math.min(LIMIT, elapsed + dt);
      if (elapsed >= LIMIT) {
        finish(false);
        return;
      }
      if (transition > 0) {
        transition = Math.max(0, transition - dt);
        if (transition === 0) {
          board = puzzles[windows].board;
          selection = 0;
          direction = 1;
          hint = '新的冬窗打开了，看看哪四块能一起转回去';
        }
      }
    },
    input(type, payload = {}) {
      if (finished || transition > 0) return;
      if (type === 'undo') undo();
      if (type === 'primary-down') {
        const { x, y } = payload;
        if (
          x >= SWITCH.x &&
          x <= SWITCH.x + SWITCH.width &&
          y >= SWITCH.y &&
          y <= SWITCH.y + SWITCH.height
        ) {
          changeDirection();
          return;
        }
        const pivot = [0, 1, 2, 3].find((index) => {
          const point = pivotPoint(index);
          return Math.hypot(x - point.x, y - point.y) <= 32;
        });
        if (pivot !== undefined) rotate(pivot);
      }
      if (type !== 'key-down' || payload.repeat) return;
      const key = payload.key?.toLowerCase();
      if (key === ' ' || key === 'enter') rotate(selection);
      if (key === '1') changeDirection();
      if (key === 'z') undo();
      if (Object.hasOwn(arrowKeys, payload.key)) {
        const [dx, dy] = arrowKeys[payload.key];
        selection = clampAxis((selection % 2) + dx) + 2 * clampAxis(Math.floor(selection / 2) + dy);
        hint = `已选${['左上', '右上', '左下', '右下'][selection]}转轴，按空格或回车转动`;
      }
    },
    getState() {
      return {
        elapsed,
        score: windows * POINTS,
        board: [...board],
        selection,
        direction,
        finished,
        extra: `${windows} / ${ROUNDS} 扇`,
        hint,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#eef2e7';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '冬窗拼花', 127, 42, 30, '#435951');
      label(ctx, `第 ${Math.min(windows + 1, ROUNDS)} 扇窗`, 463, 44, 23, '#556d61');
      roundRect(ctx, 42, 78, 336, 336, 23, '#916b54');
      drawTiles(ctx, board, BOARD.x, BOARD.y, BOARD.cell);
      const selected = pivotPoint(selection);
      ctx.lineWidth = 4;
      roundRect(ctx, selected.x - 102, selected.y - 102, 204, 204, 13, 'transparent', '#fff9df');
      ctx.lineWidth = 2;
      for (let pivot = 0; pivot < 4; pivot++) {
        const { x, y } = pivotPoint(pivot);
        const active = pivot === selection;
        roundRect(ctx, x - 26, y - 26, 52, 52, 26, active ? '#fff5d5' : '#fffdf0', '#694c39');
        label(ctx, direction === 1 ? '↻' : '↺', x, y, 31, '#634634');
      }
      label(ctx, '目标小窗', 466, 107, 23, '#435951');
      roundRect(ctx, 396, 132, 140, 140, 15, '#916b54');
      drawTiles(ctx, GOAL, 403, 139, 42);
      label(ctx, direction === 1 ? '顺时针' : '逆时针', 466, 309, 22, '#435951');
      roundRect(ctx, SWITCH.x, SWITCH.y, SWITCH.width, SWITCH.height, 16, '#d3e3d7', '#698679');
      label(ctx, '\u21c4 换向', 466, 364, 24, '#354f43');
      label(ctx, '转轴周围四格一起转动', 300, 447, 20, '#435951');
    },
    destroy() {
      finished = true;
    },
  };
}

function drawTiles(ctx, board, x, y, size) {
  const large = size === BOARD.cell;
  for (const [index, tile] of board.entries()) {
    const left = x + (index % 3) * size;
    const top = y + Math.floor(index / 3) * size;
    roundRect(ctx, left + 3, top + 3, size - 6, size - 6, large ? 12 : 6, tileColors[tile - 1]);
    if (large) {
      ctx.strokeStyle = 'rgba(255, 255, 255, .48)';
      ctx.lineWidth = 3;
      const cx = left + size / 2;
      const cy = top + size / 2;
      for (let ray = 0; ray < 3 + (tile % 5); ray++) {
        const angle = (ray * Math.PI * 2) / (3 + (tile % 5)) + tile * 0.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * 21, cy + Math.sin(angle) * 21);
        ctx.lineTo(cx + Math.cos(angle) * 33, cy + Math.sin(angle) * 33);
        ctx.stroke();
      }
    }
    label(ctx, String(tile), left + size / 2, top + size / 2, large ? 35 : 20, '#3d4c42');
  }
}
