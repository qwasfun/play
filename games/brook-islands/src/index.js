import { label, roundRect } from '@playground/game-sdk';
import { analyzeMarks, BROOK_ISLANDS, cellPoint, clueAt, generateRounds } from './islands.js';

export {
  analyzeMarks,
  BROOK_ISLANDS,
  cellPoint,
  clueAt,
  countSolutions,
  generateRounds,
  isWater,
  validWaterMask,
} from './islands.js';

const palettes = [
  ['#7da6a0', '#d98f74'],
  ['#829a80', '#e2aa78'],
  ['#8c9caf', '#d88f86'],
  ['#769fa7', '#d7a56e'],
];

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const roundsData = generateRounds(seed);
  let roundIndex = 0;
  let puzzles = 0;
  let score = 0;
  let moves = 0;
  let elapsed = 0;
  let marks = makeMarks(roundsData[0]);
  let cursor = 0;
  let history = [];
  let phase = 'play';
  let transition = 0;
  let finished = false;
  let won = false;
  let message = '点格标出溪水和花地，全部标完会自动检查';

  const puzzle = () => roundsData[Math.min(roundIndex, roundsData.length - 1)];

  function makeMarks(entry) {
    return Array.from({ length: 16 }, (_, index) => (clueAt(entry, index) ? 2 : 0));
  }

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    history = [];
    message = success
      ? '三座花圃都理好啦，溪水绕着花岛轻轻歌唱！'
      : '晚风来了，先让小溪歇一歇，下次再慢慢分岛';
    onFinish({ score, elapsed, won, puzzles, moves });
  }

  function completeRound() {
    puzzles++;
    score = puzzles * BROOK_ISLANDS.roundScore;
    sound('win');
    if (puzzles === BROOK_ISLANDS.rounds) {
      finish(true);
      return;
    }
    phase = 'transition';
    transition = BROOK_ISLANDS.transition;
    history = [];
    message = `第 ${puzzles} 座花圃的溪水通了，下一座正在醒来`;
  }

  function cycleCell(index) {
    if (!Number.isInteger(index) || index < 0 || index >= 16 || phase !== 'play') return false;
    cursor = index;
    if (clueAt(puzzle(), index)) {
      message = '数字花牌不能改动，它会告诉你花岛的大小';
      return false;
    }
    history.push([...marks]);
    marks[index] = (marks[index] + 1) % 3;
    moves++;
    sound('tap');
    const analysis = analyzeMarks(puzzle(), marks);
    if (analysis.correct) completeRound();
    else if (analysis.complete) {
      sound('hit');
      message = analysis.issue;
    } else {
      const name = marks[index] === 0 ? '未定' : marks[index] === 1 ? '溪水' : '花地';
      message = `这一格现在是${name}·${analysis.issue}`;
    }
    return true;
  }

  function undo() {
    if (phase !== 'play' || finished || !history.length) {
      message = phase === 'transition' ? '这座花圃已经理好啦' : '现在还没有可以撤销的标记';
      return false;
    }
    marks = history.pop();
    message = '已撤销上一次标记，标记次数仍会如实保留';
    sound('tap');
    return true;
  }

  function cellAt(point) {
    if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return null;
    const column = Math.floor((point.x - BROOK_ISLANDS.boardX) / BROOK_ISLANDS.cell);
    const row = Math.floor((point.y - BROOK_ISLANDS.boardY) / BROOK_ISLANDS.cell);
    if (row < 0 || row >= 4 || column < 0 || column >= 4) return null;
    return row * 4 + column;
  }

  function moveCursor(key) {
    const row = Math.floor(cursor / 4);
    const column = cursor % 4;
    if (key === 'arrowup' || key === 'w') cursor = Math.max(0, row - 1) * 4 + column;
    if (key === 'arrowdown' || key === 's') cursor = Math.min(3, row + 1) * 4 + column;
    if (key === 'arrowleft' || key === 'a') cursor = row * 4 + Math.max(0, column - 1);
    if (key === 'arrowright' || key === 'd') cursor = row * 4 + Math.min(3, column + 1);
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, BROOK_ISLANDS.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        if (phase === 'transition') {
          const step = Math.min(remaining, transition);
          transition -= step;
          elapsed += step;
          remaining -= step;
          if (transition <= 1e-9) {
            roundIndex = puzzles;
            marks = makeMarks(puzzle());
            cursor = 0;
            history = [];
            phase = 'play';
            message = `第 ${roundIndex + 1} 座花圃：先看数字，再找到溪水的去处`;
          }
          continue;
        }
        elapsed += remaining;
        remaining = 0;
      }
      if (!finished && elapsed >= BROOK_ISLANDS.limit - 1e-9) finish(false);
    },
    input(type, payload = {}) {
      if (finished) return;
      if (type === 'primary-down') {
        const index = cellAt(payload);
        if (index !== null) cycleCell(index);
      }
      if (type === 'undo') undo();
      if (type === 'key-down' && !payload.repeat && phase === 'play') {
        const key = String(payload.key).toLowerCase();
        moveCursor(key);
        if (key === ' ' || key === 'space' || key === 'spacebar' || key === 'enter')
          cycleCell(cursor);
        if (key === 'z' || key === 'backspace' || key === 'delete') undo();
      }
    },
    getState() {
      return {
        elapsed,
        score,
        puzzles,
        moves,
        roundIndex,
        marks: [...marks],
        puzzle: {
          ...puzzle(),
          clues: puzzle().clues.map((entry) => ({ ...entry })),
        },
        cursor,
        history: history.map((entry) => [...entry]),
        phase,
        finished,
        won,
        extra: `${puzzles} / ${BROOK_ISLANDS.rounds} 圃 · 标记 ${moves} 次`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f4eddf';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '花溪分岛', 105, 28, 25);
      label(ctx, `${score} 分 · 第 ${Math.min(roundIndex + 1, 3)} 圃`, 485, 28, 15, '#67655d');
      roundRect(ctx, 42, 49, 516, 342, 30, '#dce9dd', '#8ea78d');
      drawBoard(ctx);
      drawLegend(ctx);
      roundRect(ctx, 54, 408, 492, 28, 14, '#fff9e9');
      label(ctx, message, 300, 423, 12, '#625e57');
      label(ctx, '点格切换溪水/花地 · 方向键选择 · 空格标记 · Z 撤销', 300, 465, 11, '#746e65');
    },
    destroy() {
      finished = true;
      history = [];
    },
  };

  function drawBoard(ctx) {
    const [waterColor, flowerColor] = palettes[puzzle().palette];
    roundRect(
      ctx,
      BROOK_ISLANDS.boardX - 7,
      BROOK_ISLANDS.boardY - 7,
      BROOK_ISLANDS.cell * 4 + 14,
      BROOK_ISLANDS.cell * 4 + 14,
      20,
      '#fff8e7',
      '#7a8f7b',
    );
    for (let index = 0; index < 16; index++) {
      const point = cellPoint(index);
      const x = point.x - BROOK_ISLANDS.cell / 2;
      const y = point.y - BROOK_ISLANDS.cell / 2;
      const clue = clueAt(puzzle(), index);
      ctx.fillStyle = marks[index] === 1 ? waterColor : marks[index] === 2 ? '#fff5dc' : '#e4dfd1';
      ctx.fillRect(x + 2, y + 2, BROOK_ISLANDS.cell - 4, BROOK_ISLANDS.cell - 4);
      if (marks[index] === 1) drawWater(ctx, point.x, point.y);
      if (marks[index] === 2 && !clue) drawFlower(ctx, point.x, point.y, flowerColor);
      if (clue) {
        ctx.fillStyle = '#efca70';
        ctx.strokeStyle = '#8a765d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(point.x, point.y, 23, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        label(ctx, String(clue.size), point.x, point.y + 1, 21, '#5f594f');
      }
      if (cursor === index && phase === 'play') {
        ctx.strokeStyle = '#506c58';
        ctx.lineWidth = 5;
        ctx.strokeRect(x + 4, y + 4, BROOK_ISLANDS.cell - 8, BROOK_ISLANDS.cell - 8);
      }
    }
  }

  function drawWater(ctx, x, y) {
    ctx.strokeStyle = '#e8f2e7';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const offset of [-10, 10]) {
      ctx.beginPath();
      ctx.moveTo(x - 23, y + offset);
      ctx.quadraticCurveTo(x - 12, y + offset - 8, x, y + offset);
      ctx.quadraticCurveTo(x + 12, y + offset + 8, x + 23, y + offset);
      ctx.stroke();
    }
  }

  function drawFlower(ctx, x, y, color) {
    ctx.fillStyle = color;
    for (let petal = 0; petal < 6; petal++) {
      const angle = (Math.PI * petal) / 3;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(angle) * 14, y + Math.sin(angle) * 14, 11, 7, angle, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#efca70';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawLegend(ctx) {
    roundRect(ctx, 70, 365, 130, 21, 10, '#e4dfd1');
    label(ctx, '未定', 135, 376, 11, '#69655e');
    roundRect(ctx, 235, 365, 130, 21, 10, palettes[puzzle().palette][0]);
    label(ctx, '溪水', 300, 376, 11, '#f8f4e8');
    roundRect(ctx, 400, 365, 130, 21, 10, '#fff5dc');
    label(ctx, '花地', 465, 376, 11, '#69655e');
  }
}
