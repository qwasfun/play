import { label, roundRect } from '@playground/game-sdk';
import {
  applyMove,
  beePoint,
  BEE_SWAP,
  generateRounds,
  goalBoard,
  initialBoard,
  legalMoves,
} from './puzzles.js';

export {
  applyMove,
  beePoint,
  BEE_SWAP,
  generateRounds,
  goalBoard,
  initialBoard,
  legalMoves,
  minimumMoves,
  solveBoard,
} from './puzzles.js';

const sameBoard = (left, right) => left.every((piece, index) => piece === right[index]);

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const roundsData = generateRounds(seed);
  let roundIndex = 0;
  let rounds = 0;
  let score = 0;
  let moves = 0;
  let elapsed = 0;
  let board = initialBoard(roundsData[0].size);
  let cursor = roundsData[0].size - 1;
  let history = [];
  let phase = 'play';
  let transition = 0;
  let finished = false;
  let won = false;
  let message = '点靠近空位的小蜂，向前走一步或跃过一只同伴';

  const round = () => roundsData[Math.min(roundIndex, roundsData.length - 1)];

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    message = success
      ? '三座花桥都换好队啦，两队小蜂挥挥翅膀继续赶路！'
      : '晚风吹过花桥啦，记住小蜂只能向前，下次再慢慢换队';
    onFinish({ score, elapsed, won, rounds, moves });
  }

  function completeRound() {
    rounds++;
    score += BEE_SWAP.roundScore;
    sound('win');
    if (rounds === BEE_SWAP.rounds) {
      finish(true);
      return;
    }
    phase = 'transition';
    transition = BEE_SWAP.transition;
    message = `第 ${rounds} 座花桥换队成功，下一座桥正在花丛里亮起`;
  }

  function move(from) {
    if (!Number.isInteger(from) || phase !== 'play' || finished) return false;
    const legal = legalMoves(board).find((entry) => entry.from === from);
    if (!legal) {
      message = board[from]
        ? '这只小蜂不能后退，也没有刚好的空位可以向前'
        : '这里是空位，请点一只能够向前的小蜂';
      sound('hit');
      return false;
    }
    const next = applyMove(board, legal);
    history.push({ from: legal.from, to: legal.to });
    board = next;
    cursor = legal.to;
    moves++;
    sound('tap');
    message = legal.distance === 1 ? '向前一步，花桥又顺畅了一点' : '轻轻跃过一只小蜂，落得正好';
    if (sameBoard(board, goalBoard(round().size))) completeRound();
    return true;
  }

  function undo() {
    if (phase !== 'play' || finished || !history.length) {
      message = phase === 'transition' ? '这座花桥已经换好队啦' : '现在还没有可以撤销的移动';
      return false;
    }
    const last = history.pop();
    board[last.from] = board[last.to];
    board[last.to] = 0;
    cursor = last.from;
    sound('tap');
    message = '上一步已撤销，移动次数仍会如实保留';
    return true;
  }

  function cellAt(point) {
    if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return null;
    if (point.y < 145 || point.y > 355) return null;
    const points = board.map((_, index) => beePoint(round(), index));
    let closest = -1;
    let distance = Infinity;
    points.forEach((candidate, index) => {
      const next = Math.abs(candidate.x - point.x);
      if (next < distance) {
        distance = next;
        closest = index;
      }
    });
    const gap = points.length > 1 ? points[1].x - points[0].x : 60;
    return distance <= Math.min(34, gap * 0.45) ? closest : null;
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, BEE_SWAP.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        if (phase === 'transition') {
          const step = Math.min(remaining, transition);
          transition -= step;
          elapsed += step;
          remaining -= step;
          if (transition <= 1e-9) {
            roundIndex = rounds;
            board = initialBoard(round().size);
            cursor = round().size - 1;
            history = [];
            phase = 'play';
            message = `第 ${roundIndex + 1} 座花桥：两队小蜂准备交换两岸`;
          }
          continue;
        }
        elapsed += remaining;
        remaining = 0;
      }
      if (!finished && elapsed >= BEE_SWAP.limit - 1e-9) finish(false);
    },
    input(type, payload = {}) {
      if (finished) return;
      if (type === 'primary-cancel') return;
      if (type === 'primary-down') {
        const cell = cellAt(payload);
        if (cell !== null) {
          cursor = cell;
          move(cell);
        }
      }
      if (type === 'undo') undo();
      if (type === 'key-down' && !payload.repeat && !finished && phase === 'play') {
        const key = String(payload.key).toLowerCase();
        if (key === 'arrowleft' || key === 'a') cursor = Math.max(0, cursor - 1);
        if (key === 'arrowright' || key === 'd') cursor = Math.min(board.length - 1, cursor + 1);
        if (key === ' ' || key === 'space' || key === 'spacebar' || key === 'enter') move(cursor);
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
        round: { ...round(), colors: [...round().colors] },
        board: [...board],
        cursor,
        history: history.map((entry) => ({ ...entry })),
        legal: legalMoves(board).map((entry) => ({ ...entry })),
        phase,
        finished,
        won,
        extra: `${rounds} / ${BEE_SWAP.rounds} 座 · 移动 ${moves} 次`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f4eddf';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '花桥换队', 105, 28, 25);
      label(ctx, `${score} 分 · 第 ${Math.min(roundIndex + 1, 3)} 座`, 485, 28, 15, '#68645c');
      roundRect(ctx, 38, 48, 524, 352, 30, '#dce9dd', '#91aa8c');
      drawBridge(ctx);
      roundRect(ctx, 52, 414, 496, 27, 13, '#fff9e9');
      label(ctx, message, 300, 428, 12, '#625e57');
      label(ctx, '点小蜂移动 · 左右键选择 · 空格移动 · Z 撤销', 300, 465, 11, '#746e65');
    },
    destroy() {
      finished = true;
      history = [];
    },
  };

  function drawBridge(ctx) {
    ctx.fillStyle = '#89afb3';
    ctx.beginPath();
    ctx.moveTo(42, 170);
    ctx.bezierCurveTo(160, 125, 250, 200, 350, 155);
    ctx.bezierCurveTo(445, 113, 520, 165, 558, 145);
    ctx.lineTo(558, 340);
    ctx.bezierCurveTo(430, 370, 338, 305, 220, 346);
    ctx.bezierCurveTo(130, 380, 68, 327, 42, 350);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#a9825e';
    ctx.lineWidth = 38;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(BEE_SWAP.bridgeLeft - 15, BEE_SWAP.bridgeY);
    ctx.lineTo(BEE_SWAP.bridgeRight + 15, BEE_SWAP.bridgeY);
    ctx.stroke();
    ctx.strokeStyle = '#ead5a9';
    ctx.lineWidth = 24;
    ctx.setLineDash([34, 10]);
    ctx.stroke();
    ctx.setLineDash([]);

    board.forEach((piece, index) => {
      const point = beePoint(round(), index);
      ctx.beginPath();
      ctx.arc(point.x, point.y, 25, 0, Math.PI * 2);
      ctx.fillStyle = piece === 0 ? '#fff2ba' : 'rgba(255,250,230,.45)';
      ctx.fill();
      if (index === cursor && phase === 'play') {
        ctx.strokeStyle = '#55735b';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      if (piece === 0) {
        label(ctx, '✿', point.x, point.y + 1, 22, '#d8a858');
        return;
      }
      drawBee(ctx, point.x, point.y, piece);
    });

    label(ctx, '黄色向右 →', 120, 112, 14, round().colors[0]);
    label(ctx, '← 青绿向左', 480, 112, 14, round().colors[1]);
    label(ctx, `这一桥每队 ${round().size} 只小蜂`, 300, 370, 13, '#5f6e61');
  }

  function drawBee(ctx, x, y, direction) {
    ctx.save();
    ctx.translate(x, y);
    if (direction < 0) ctx.scale(-1, 1);
    ctx.fillStyle = 'rgba(255,250,224,.82)';
    ctx.beginPath();
    ctx.ellipse(-3, -19, 12, 8, -0.35, 0, Math.PI * 2);
    ctx.ellipse(10, -17, 12, 8, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6f624b';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = direction > 0 ? round().colors[0] : round().colors[1];
    ctx.beginPath();
    ctx.ellipse(2, 1, 24, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6f624b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(22, 1, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#715f44';
    ctx.fill();
    ctx.strokeStyle = '#fff5c9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, -12);
    ctx.lineTo(-8, 13);
    ctx.moveTo(5, -14);
    ctx.lineTo(5, 14);
    ctx.stroke();
    ctx.restore();
  }
}
