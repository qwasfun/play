import { label, roundRect } from '@playground/game-sdk';
import {
  BOARD,
  LIMIT,
  POINTS,
  REST,
  STAGES,
  directions,
  makeCourse,
  padPoint,
  slide,
} from './mechanics.js';

const keyDirections = new Map(
  directions.flatMap((direction) => [
    [direction.key.toLowerCase(), direction],
    [direction.letter, direction],
  ]),
);

export function createGame({ seed = 0, onFinish = () => {} } = {}) {
  const course = makeCourse(seed);
  let stage = 0;
  let boards = 0;
  let position = course[0].start;
  let mask = 0;
  let elapsed = 0;
  let rest = 0;
  let motion;
  let finished = false;
  let hint = '先看岩石在哪，再选一个方向滑行';
  const history = [];
  const puzzle = () => course[stage];

  function finish(won) {
    finished = true;
    hint = won ? '三片冰面的灯都亮了，小企鹅到家啦！' : `时间到，已走完 ${boards} 片冰面`;
    onFinish({ score: boards * POINTS, elapsed, won, boards });
  }

  function glide(direction) {
    const next = slide(puzzle(), position, mask, direction);
    if (next.position === position) {
      hint = '这边滑不动，试试其他方向';
      return;
    }
    history.push({ position, mask });
    motion = { ...next, duration: 0.17, remaining: 0.17 };
    hint = '小企鹅正在滑行';
  }

  function land() {
    const previous = mask;
    ({ position, mask } = motion);
    motion = undefined;
    const { all, goal } = puzzle();
    if (position === goal && mask === all) {
      boards++;
      if (boards === STAGES) finish(true);
      else {
        rest = REST;
        hint = '顺利到家，下一片冰面马上打开';
      }
    } else if (mask === all) hint = '灯都亮了，滑到小屋格停下';
    else if (position === goal) hint = '还要点亮剩下的灯笼，小屋才会开门';
    else if (previous !== mask) hint = '点亮了一盏灯，再找下一盏';
    else hint = '只有停在灯笼格才会点亮，继续找落点';
  }

  function nextBoard() {
    stage++;
    position = puzzle().start;
    mask = 0;
    history.length = 0;
    hint = '新冰面打开了，先看看灯笼和岩石的位置';
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, LIMIT - elapsed);
      while (remaining > 1e-9 && !finished) {
        const step = Math.min(remaining, motion?.remaining ?? (rest || remaining));
        remaining -= step;
        elapsed += step;
        if (motion) {
          motion.remaining -= step;
          if (motion.remaining === 0) land();
        } else if (rest) {
          rest -= step;
          if (rest === 0) nextBoard();
        }
      }
      if (!finished && elapsed >= LIMIT - 1e-9) {
        elapsed = LIMIT;
        finish(false);
      }
    },
    input(type, payload = {}) {
      if (finished || motion || rest) return;
      const key = type === 'key-down' && !payload.repeat ? String(payload.key).toLowerCase() : '';
      if (key === 'z' || type === 'undo') {
        const last = history.pop();
        if (last) {
          ({ position, mask } = last);
          hint = '已退回上一次滑行';
        }
        return;
      }
      if (keyDirections.has(key)) glide(keyDirections.get(key));
      if (type === 'primary-down' && payload.y >= 413 && payload.y <= 475) {
        const index = directions.findIndex((_, i) => Math.abs(payload.x - padPoint(i).x) <= 61);
        if (index >= 0) glide(directions[index]);
      }
    },
    getState() {
      return {
        elapsed,
        score: boards * POINTS,
        boards,
        position,
        mask,
        sliding: !!motion,
        finished,
        extra: `${boards} / ${STAGES} 片`,
        hint,
      };
    },
    draw(ctx) {
      const board = puzzle();
      const cell = BOARD.size / board.size;
      ctx.fillStyle = '#e9f0e6';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '冰径点灯', 129, 35, 28, '#395950');
      label(ctx, `第 ${stage + 1} 片冰面`, 456, 35, 22, '#526c62');
      roundRect(ctx, BOARD.x - 9, BOARD.y - 8, BOARD.size + 18, BOARD.size + 16, 19, '#9cbab8');
      const center = (index) => ({
        x: BOARD.x + ((index % board.size) + 0.5) * cell,
        y: BOARD.y + (Math.floor(index / board.size) + 0.5) * cell,
      });
      for (const [index, tile] of board.tiles.entries()) {
        const { x, y } = center(index);
        roundRect(
          ctx,
          x - cell / 2 + 2,
          y - cell / 2 + 2,
          cell - 4,
          cell - 4,
          8,
          index % 2 ? '#d9eaf0' : '#d2e5eb',
        );
        if (tile === '#') drawRock(ctx, x, y);
        if (tile === 'G') drawHouse(ctx, x, y, mask === board.all);
        if (tile === 'L') drawLamp(ctx, x, y, (mask & (1 << board.lights.indexOf(index))) !== 0);
      }
      const origin = center(position);
      const target = center(motion?.position ?? position);
      const progress = motion ? 1 - motion.remaining / motion.duration : 0;
      drawPenguin(
        ctx,
        origin.x + (target.x - origin.x) * progress,
        origin.y + (target.y - origin.y) * progress,
      );

      roundRect(ctx, 414, 114, 153, 232, 21, '#f9f5e7');
      label(ctx, '灯笼', 490, 150, 24, '#395950');
      for (let i = 0; i < board.lights.length; i++) {
        drawLamp(ctx, 490 + (i - (board.lights.length - 1) / 2) * 38, 194, (mask & (1 << i)) !== 0);
      }
      drawHouse(ctx, 490, 252, mask === board.all);
      label(ctx, mask === board.all ? '小屋已开门' : '先点亮所有灯', 490, 294, 18, '#395950');
      label(ctx, '停住才算', 490, 321, 17, '#567265');

      for (const [index, direction] of directions.entries()) {
        const { x, y } = padPoint(index);
        const clear = slide(board, position, mask, direction).position !== position;
        roundRect(ctx, x - 61, y - 31, 122, 62, 16, clear ? '#4f7972' : '#cadad1');
        label(ctx, direction.arrow, x - 12, y, 27, clear ? '#fff9e7' : '#526c61');
        label(ctx, direction.name, x + 20, y, 18, clear ? '#fff9e7' : '#526c61');
      }
    },
    destroy() {
      finished = true;
    },
  };
}

function drawRock(ctx, x, y) {
  ctx.fillStyle = '#7b9a9e';
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 19, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, x - 14, y - 10, 25, 6, 3, '#f4f8ee');
}

function drawLamp(ctx, x, y, lit) {
  if (lit) {
    ctx.fillStyle = '#ffe9a4';
    ctx.beginPath();
    ctx.arc(x, y + 2, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  roundRect(ctx, x - 4, y - 14, 8, 7, 2, '#577678');
  roundRect(ctx, x - 9, y - 8, 18, 21, 5, lit ? '#b86f33' : '#7c9a99');
  roundRect(ctx, x - 5, y - 3, 10, 11, 3, lit ? '#fff4c7' : '#cbdcda');
}

function drawHouse(ctx, x, y, open) {
  roundRect(ctx, x - 14, y - 1, 28, 16, 3, '#b48d6b');
  ctx.beginPath();
  ctx.moveTo(x - 19, y + 2);
  ctx.lineTo(x, y - 16);
  ctx.lineTo(x + 19, y + 2);
  ctx.fillStyle = '#89685a';
  ctx.fill();
  roundRect(ctx, x - 4, y + 4, 8, 11, 2, open ? '#ffe4a1' : '#566e65');
}

function drawPenguin(ctx, x, y) {
  ctx.fillStyle = '#2f5265';
  ctx.beginPath();
  ctx.ellipse(x, y, 13, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff8e9';
  ctx.beginPath();
  ctx.ellipse(x + 1, y + 5, 8, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, x + 1, y - 9, 4, 4, 2, '#fff8e9');
  roundRect(ctx, x + 7, y - 4, 9, 4, 2, '#dda14d');
}
