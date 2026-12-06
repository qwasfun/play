import { label, roundRect } from '@playground/game-sdk';
import { GARDEN_SEATING, generateRounds, GUESTS, seatPoint } from './seating.js';

export {
  ALL_ORDERS,
  GARDEN_SEATING,
  generateRounds,
  GUESTS,
  guestName,
  matchesClue,
  minimumSwaps,
  seatPoint,
  solutionSwaps,
  solvePuzzle,
} from './seating.js';

const sameOrder = (left, right) => left.every((guest, index) => guest === right[index]);

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const roundsData = generateRounds(seed);
  let roundIndex = 0;
  let tables = 0;
  let score = 0;
  let swaps = 0;
  let elapsed = 0;
  let board = [...roundsData[0].start];
  let cursor = 0;
  let selected = null;
  let history = [];
  let phase = 'play';
  let transition = 0;
  let finished = false;
  let won = false;
  let message = '先读线索，再依次点两位客人交换座位';

  const round = () => roundsData[Math.min(roundIndex, roundsData.length - 1)];

  function finish(success) {
    if (finished) return;
    finished = true;
    selected = null;
    won = success;
    message = success
      ? '三桌花宴都排好啦，客人们举起花露轻轻碰杯！'
      : '晚风吹来，花宴先点起小灯，下次再慢慢读线索';
    onFinish({ score, elapsed, won, tables, swaps });
  }

  function completeRound() {
    tables++;
    score += GARDEN_SEATING.roundScore;
    sound('win');
    if (tables === GARDEN_SEATING.rounds) {
      finish(true);
      return;
    }
    phase = 'transition';
    transition = GARDEN_SEATING.transition;
    selected = null;
    message = `第 ${tables} 桌坐好啦，下一桌的花椅正在摆开`;
  }

  function choose(seat) {
    if (!Number.isInteger(seat) || seat < 0 || seat >= board.length || phase !== 'play')
      return false;
    cursor = seat;
    if (selected === null) {
      selected = seat;
      message = `已请${guestAt(seat).name}起身，再选一位客人交换`;
      sound('tap');
      return true;
    }
    if (selected === seat) {
      selected = null;
      message = '已放回原位，重新选择两位客人吧';
      return false;
    }
    history.push([...board]);
    [board[selected], board[seat]] = [board[seat], board[selected]];
    selected = null;
    swaps++;
    sound('collect');
    message = '交换好啦，再对照每一条线索看看';
    if (sameOrder(board, round().target)) completeRound();
    return true;
  }

  function undo() {
    if (phase !== 'play' || finished || !history.length) {
      message = phase === 'transition' ? '这一桌已经排好啦' : '现在还没有可以撤销的交换';
      return false;
    }
    board = history.pop();
    selected = null;
    sound('tap');
    message = '上一次交换已撤销，交换次数仍会如实保留';
    return true;
  }

  function guestAt(seat) {
    return GUESTS.find((guest) => guest.id === board[seat]);
  }

  function cellAt(point) {
    if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return null;
    if (point.y < 190 || point.y > 350) return null;
    const seat = GARDEN_SEATING.seatXs.findIndex((x) => Math.abs(point.x - x) <= 48);
    return seat < 0 ? null : seat;
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, GARDEN_SEATING.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        if (phase === 'transition') {
          const step = Math.min(remaining, transition);
          transition -= step;
          elapsed += step;
          remaining -= step;
          if (transition <= 1e-9) {
            roundIndex = tables;
            board = [...round().start];
            cursor = 0;
            selected = null;
            history = [];
            phase = 'play';
            message = `第 ${roundIndex + 1} 桌：读懂新线索，再来排座`;
          }
          continue;
        }
        elapsed += remaining;
        remaining = 0;
      }
      if (!finished && elapsed >= GARDEN_SEATING.limit - 1e-9) finish(false);
    },
    input(type, payload = {}) {
      if (finished) return;
      if (type === 'primary-down') {
        const seat = cellAt(payload);
        if (seat !== null) choose(seat);
      }
      if (type === 'undo') undo();
      if (type === 'key-down' && !payload.repeat && phase === 'play') {
        const key = String(payload.key).toLowerCase();
        if (key === 'arrowleft' || key === 'a') cursor = Math.max(0, cursor - 1);
        if (key === 'arrowright' || key === 'd') cursor = Math.min(board.length - 1, cursor + 1);
        if (key === ' ' || key === 'space' || key === 'spacebar' || key === 'enter') choose(cursor);
        if (key === 'z' || key === 'backspace' || key === 'delete') undo();
      }
    },
    getState() {
      return {
        elapsed,
        score,
        tables,
        swaps,
        roundIndex,
        board: [...board],
        round: {
          ...round(),
          start: [...round().start],
          target: [...round().target],
          clues: round().clues.map((entry) => ({ ...entry })),
        },
        cursor,
        selected,
        history: history.map((order) => [...order]),
        phase,
        finished,
        won,
        extra: `${tables} / ${GARDEN_SEATING.rounds} 桌 · 交换 ${swaps} 次`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f4eddf';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '花宴排座', 105, 28, 25);
      label(ctx, `${score} 分 · 第 ${Math.min(roundIndex + 1, 3)} 桌`, 485, 28, 15, '#68645c');
      roundRect(ctx, 30, 48, 540, 352, 30, '#dce9dd', '#91aa8c');
      drawClues(ctx);
      drawSeats(ctx);
      roundRect(ctx, 52, 414, 496, 27, 13, '#fff9e9');
      label(ctx, message, 300, 428, 12, '#625e57');
      label(ctx, '点两位客人交换 · 左右键选择 · 空格交换 · Z 撤销', 300, 465, 11, '#746e65');
    },
    destroy() {
      finished = true;
      history = [];
      selected = null;
    },
  };

  function drawClues(ctx) {
    const clues = round().clues;
    const columns = clues.length === 3 ? [102, 300, 498] : [165, 435, 165, 435];
    clues.forEach((entry, index) => {
      const x = columns[index];
      const y = clues.length === 3 ? 101 : index < 2 ? 91 : 139;
      const width = clues.length === 3 ? 178 : 245;
      roundRect(ctx, x - width / 2, y - 21, width, 42, 14, '#fff9e9', '#c5b896');
      label(ctx, entry.text, x, y, 13, '#625f56');
    });
  }

  function drawSeats(ctx) {
    ctx.strokeStyle = '#ae835d';
    ctx.lineWidth = 17;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(62, 334);
    ctx.lineTo(538, 334);
    ctx.stroke();
    board.forEach((_, index) => {
      const point = seatPoint(index);
      const guest = guestAt(index);
      roundRect(ctx, point.x - 49, point.y - 58, 98, 112, 20, '#fff8e7', '#8a735d');
      if (cursor === index && phase === 'play') {
        ctx.strokeStyle = '#54735b';
        ctx.lineWidth = 5;
        ctx.strokeRect(point.x - 43, point.y - 52, 86, 100);
      }
      if (selected === index) {
        ctx.strokeStyle = '#e4aa50';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(point.x, point.y - 11, 39, 0, Math.PI * 2);
        ctx.stroke();
      }
      drawGuest(ctx, guest, point.x, point.y - 11);
      label(ctx, guest.name, point.x, point.y + 38, 14, '#625d55');
      label(ctx, String(index + 1), point.x, 363, 12, '#7b6d5d');
    });
  }
}

function drawGuest(ctx, guest, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = guest.color;
  ctx.strokeStyle = '#66594d';
  ctx.lineWidth = 4;
  if (guest.id === 'bee') {
    ctx.beginPath();
    ctx.ellipse(0, 0, 27, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, -18);
    ctx.lineTo(-10, 18);
    ctx.moveTo(7, -18);
    ctx.lineTo(7, 18);
    ctx.stroke();
  } else if (guest.id === 'frog') {
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (const eye of [-14, 14]) {
      ctx.beginPath();
      ctx.arc(eye, -22, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (guest.id === 'moth') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 18, 0, 21, 30, side * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#776374';
    ctx.fillRect(-6, -25, 12, 50);
  } else {
    ctx.beginPath();
    ctx.arc(-7, 0, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(18, 17);
    ctx.quadraticCurveTo(32, -11, 43, 10);
    ctx.lineTo(43, 22);
    ctx.lineTo(7, 22);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
