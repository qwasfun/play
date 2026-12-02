import { label, roundRect } from '@playground/game-sdk';
import { applyMove, GARDEN_TRAFFIC, generateBoards } from './puzzles.js';

export {
  applyMove,
  canMove,
  GARDEN_TRAFFIC,
  generateBoards,
  minimumMoves,
  occupied,
  solveBoard,
} from './puzzles.js';

const COLORS = {
  gold: '#e6b65f',
  mint: '#91b99b',
  rose: '#df9d8e',
  lilac: '#b7a5cb',
  leaf: '#789c78',
  honey: '#d9bd78',
  sky: '#8fb8c1',
};

const cloneCars = (source) => source.map((car) => ({ ...car }));

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const boards = generateBoards(seed);
  let roundIndex = 0;
  let rounds = 0;
  let score = 0;
  let moves = 0;
  let elapsed = 0;
  let selected = 0;
  let cars = cloneCars(boards[0].cars);
  let history = [];
  let phase = 'play';
  let transition = 0;
  let finished = false;
  let won = false;
  let message = '点一辆花车，再沿它自己的方向轻轻挪动';

  const board = () => boards[Math.min(roundIndex, boards.length - 1)];

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    message = success
      ? '三座花园都通畅啦，金色花车载着花香出门！'
      : '暮色落进花园啦，记住腾挪顺序，下次再慢慢试';
    onFinish({ score, elapsed, won, rounds, moves });
  }

  function completeRound() {
    rounds++;
    score += GARDEN_TRAFFIC.roundScore;
    sound('win');
    if (rounds === GARDEN_TRAFFIC.rounds) return finish(true);
    phase = 'transition';
    transition = GARDEN_TRAFFIC.transition;
    message = `第 ${rounds} 座花园通畅啦，下一扇花门正在打开`;
  }

  function move(delta) {
    if (finished || phase !== 'play' || ![-1, 1].includes(delta)) return false;
    if (!applyMove(cars, selected, delta)) {
      message = cars[selected].axis === 'h' ? '这辆花车左右都挤住啦' : '这辆花车上下都挤住啦';
      sound('hit');
      return false;
    }
    history.push({ index: selected, delta });
    moves++;
    sound('tap');
    message = `第 ${moves} 次挪动落稳，继续为金色花车让路`;
    if (cars[0].col === GARDEN_TRAFFIC.size - cars[0].length) completeRound();
    return true;
  }

  function undo() {
    if (phase !== 'play' || !history.length) {
      message = '现在还没有可以撤销的挪动';
      return false;
    }
    const last = history.pop();
    const car = cars[last.index];
    if (car.axis === 'h') car.col -= last.delta;
    else car.row -= last.delta;
    selected = last.index;
    sound('tap');
    message = '上一步已撤销，挪车次数仍会如实记录';
    return true;
  }

  function selectAt(point) {
    if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return false;
    const col = Math.floor((point.x - GARDEN_TRAFFIC.boardX) / GARDEN_TRAFFIC.cell);
    const row = Math.floor((point.y - GARDEN_TRAFFIC.boardY) / GARDEN_TRAFFIC.cell);
    if (row < 0 || col < 0 || row >= GARDEN_TRAFFIC.size || col >= GARDEN_TRAFFIC.size)
      return false;
    const index = cars.findIndex((car) => {
      const endRow = car.row + (car.axis === 'v' ? car.length - 1 : 0);
      const endCol = car.col + (car.axis === 'h' ? car.length - 1 : 0);
      return row >= car.row && row <= endRow && col >= car.col && col <= endCol;
    });
    if (index < 0) return false;
    selected = index;
    sound('tap');
    message = index === 0 ? '金色花车选好啦，向右清出花门' : '花车选好啦，只能顺着车身方向挪动';
    return true;
  }

  function controlAt(point) {
    if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y) || point.y < 399) return null;
    if (point.x < 215) return 'left';
    if (point.x < 300) return 'up';
    if (point.x < 385) return 'down';
    return 'right';
  }

  function direction(direction) {
    const car = cars[selected];
    if (
      ((direction === 'left' || direction === 'right') && car.axis !== 'h') ||
      ((direction === 'up' || direction === 'down') && car.axis !== 'v')
    ) {
      message = car.axis === 'h' ? '横向花车只能左右挪动' : '竖向花车只能上下挪动';
      sound('hit');
      return false;
    }
    return move(direction === 'left' || direction === 'up' ? -1 : 1);
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, GARDEN_TRAFFIC.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        if (phase === 'transition') {
          const step = Math.min(remaining, transition);
          transition -= step;
          elapsed += step;
          remaining -= step;
          if (transition <= 1e-9) {
            roundIndex = rounds;
            cars = cloneCars(board().cars);
            selected = 0;
            history = [];
            phase = 'play';
            message = `第 ${roundIndex + 1} 座花园：先找挡住金色花车的伙伴`;
          }
          continue;
        }
        elapsed += remaining;
        remaining = 0;
      }
      if (!finished && elapsed >= GARDEN_TRAFFIC.limit - 1e-9) finish(false);
    },
    input(type, payload = {}) {
      if (type === 'primary-cancel') return;
      if (type === 'primary-down' && phase === 'play' && !finished) {
        const control = controlAt(payload);
        if (control) direction(control);
        else selectAt(payload);
      }
      if (type === 'undo') undo();
      if (type === 'key-down' && !payload.repeat && phase === 'play' && !finished) {
        const key = String(payload.key).toLowerCase();
        if (key === ' ' || key === 'space' || key === 'spacebar' || key === 'enter') {
          selected = (selected + 1) % cars.length;
          message = `已选第 ${selected + 1} 辆花车`;
        }
        if (key === 'arrowleft' || key === 'a') direction('left');
        if (key === 'arrowright' || key === 'd') direction('right');
        if (key === 'arrowup' || key === 'w') direction('up');
        if (key === 'arrowdown' || key === 's') direction('down');
        if (key === 'z' || key === 'backspace' || key === 'delete') undo();
      }
    },
    getState() {
      return {
        elapsed,
        score,
        moves,
        rounds,
        roundIndex,
        board: board().name,
        cars: cloneCars(cars),
        selected,
        history: history.map((entry) => ({ ...entry })),
        phase,
        finished,
        won,
        extra: `${rounds} / ${GARDEN_TRAFFIC.rounds} 座 · 挪动 ${moves} 次`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f4eadb';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '花车出园', 104, 27, 25);
      label(ctx, `${score} 分 · ${board().name}`, 480, 27, 14, '#655f57');
      drawBoard(ctx);
      roundRect(ctx, 48, 376, 504, 22, 11, '#fff9e9');
      label(ctx, message, 300, 387, 11, '#655f57');
      drawControls(ctx);
      label(ctx, '点花车与方向花瓣 · 空格换车 · 方向键移动 · Z 撤销', 300, 472, 11, '#756e65');
    },
    destroy() {
      finished = true;
      history = [];
    },
  };

  function drawBoard(ctx) {
    const { boardX: x, boardY: y, cell, size } = GARDEN_TRAFFIC;
    roundRect(ctx, x - 9, y - 9, cell * size + 18, cell * size + 18, 25, '#e6dcc5', '#8fa383');
    ctx.strokeStyle = 'rgba(255,255,255,.7)';
    ctx.lineWidth = 2;
    for (let line = 1; line < size; line++) {
      ctx.beginPath();
      ctx.moveTo(x + line * cell, y);
      ctx.lineTo(x + line * cell, y + size * cell);
      ctx.moveTo(x, y + line * cell);
      ctx.lineTo(x + size * cell, y + line * cell);
      ctx.stroke();
    }
    ctx.fillStyle = '#d8ad55';
    ctx.fillRect(x + size * cell + 3, y + 2 * cell + 12, 30, cell - 24);
    label(ctx, '→', x + size * cell + 20, y + 2.5 * cell, 23, '#fff9e9');
    cars.forEach((car, index) => {
      const carX = x + car.col * cell + 5;
      const carY = y + car.row * cell + 5;
      const width = (car.axis === 'h' ? car.length : 1) * cell - 10;
      const height = (car.axis === 'v' ? car.length : 1) * cell - 10;
      roundRect(
        ctx,
        carX,
        carY,
        width,
        height,
        15,
        COLORS[car.color],
        index === selected ? '#4f7057' : '#806f5e',
      );
      label(
        ctx,
        index === 0 ? '✿' : car.axis === 'h' ? '↔' : '↕',
        carX + width / 2,
        carY + height / 2,
        index === 0 ? 20 : 15,
        '#fff9e9',
      );
    });
  }

  function drawControls(ctx) {
    for (const [arrow, center] of [
      ['←', 160],
      ['↑', 258],
      ['↓', 342],
      ['→', 440],
    ]) {
      roundRect(ctx, center - 34, 405, 68, 50, 18, '#dce8d7', '#91a987');
      label(ctx, arrow, center, GARDEN_TRAFFIC.controlY, 24, '#4f6e57');
    }
  }
}
