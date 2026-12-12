import { label, roundRect } from '@playground/game-sdk';
import { PETAL_FLOOD, connectedRegion, floodBoard, generatePuzzles, isFlooded } from './puzzles.js';

export {
  PETAL_FLOOD,
  cellPoint,
  connectedRegion,
  floodBoard,
  generatePuzzles,
  isFlooded,
  palettePoint,
} from './puzzles.js';

const fills = ['#d78372', '#e4b85f', '#82a77e', '#78a6b2'];
const names = ['珊瑚', '金盏', '嫩叶', '晨露'];
const selectKeys = new Set([' ', 'Enter']);
const leftKeys = new Set(['ArrowLeft', 'a']);
const rightKeys = new Set(['ArrowRight', 'd']);

const validPoint = (point) =>
  Number.isFinite(point?.x) &&
  Number.isFinite(point?.y) &&
  point.x >= 0 &&
  point.x <= 600 &&
  point.y >= 0 &&
  point.y <= 480;

const copyPuzzle = (puzzle) => ({
  board: [...puzzle.board],
  solution: [...puzzle.solution],
  maxMoves: puzzle.maxMoves,
});

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const puzzles = generatePuzzles(seed);
  let elapsed = 0;
  let score = 0;
  let completed = 0;
  let moves = 0;
  let failed = 0;
  let board = [...puzzles[0].board];
  let roundMoves = 0;
  let selected = 0;
  let history = [];
  let phase = 'play';
  let transition = 0;
  let finished = false;
  let won = false;
  let pulse = 0;
  let message = '从左上角出发，选一种花染把相连花格一起铺开';

  const puzzle = () => puzzles[Math.min(completed, puzzles.length - 1)];

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    message = success
      ? '三张花毯都染得柔柔亮亮，整座花圃像一片小晚霞！'
      : failed
        ? '这座花圃的花染用完啦，下次换个颜色顺序再铺开'
        : '今天的颜色先留在花毯上，下次再慢慢铺满';
    onFinish({ score, elapsed, won, puzzles: completed, moves, failed });
  }

  function loadPuzzle() {
    board = [...puzzle().board];
    roundMoves = 0;
    selected = 0;
    history = [];
    phase = 'play';
    message = `第 ${completed + 1} 座花圃：还可以漫染 ${puzzle().maxMoves} 次`;
  }

  function completePuzzle() {
    completed++;
    score = completed * PETAL_FLOOD.score;
    pulse = 1;
    history = [];
    sound('collect');
    if (completed === PETAL_FLOOD.rounds) {
      sound('win');
      finish(true);
      return;
    }
    phase = 'transition';
    transition = PETAL_FLOOD.transition;
    message = `第 ${completed} 张花毯染满啦，下一座会多一种颜色转折`;
  }

  function choose(color) {
    if (finished || phase !== 'play' || !Number.isInteger(color)) return false;
    if (color < 0 || color >= PETAL_FLOOD.colors) return false;
    selected = color;
    if (color === board[0]) {
      message = `${names[color]}色已经铺在左上角，换一碟花染试试`;
      sound('tap');
      return false;
    }
    history.push({ board: [...board], roundMoves, selected: board[0] });
    board = floodBoard(board, color);
    roundMoves++;
    moves++;
    sound('tap');
    if (isFlooded(board)) {
      completePuzzle();
      return true;
    }
    const spread = connectedRegion(board).size;
    const left = puzzle().maxMoves - roundMoves;
    message = `${names[color]}色铺到 ${spread} 格，还可以漫染 ${left} 次`;
    if (left === 0) {
      failed = 1;
      sound('hit');
      finish(false);
    }
    return true;
  }

  function undo() {
    if (finished || phase !== 'play') return false;
    const previous = history.pop();
    if (!previous) {
      message = '还没有可以撤销的花染';
      return false;
    }
    board = previous.board;
    roundMoves = previous.roundMoves;
    selected = previous.selected;
    message = '退回上一碟花染，重新看看颜色边界';
    sound('tap');
    return true;
  }

  function colorAt(point) {
    if (!validPoint(point) || Math.abs(point.y - PETAL_FLOOD.paletteY) > 42) return -1;
    let best = -1;
    let distance = Infinity;
    for (let color = 0; color < PETAL_FLOOD.colors; color++) {
      const current = Math.abs(point.x - PETAL_FLOOD.paletteX[color]);
      if (current < distance) {
        distance = current;
        best = color;
      }
    }
    return distance <= 45 ? best : -1;
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, PETAL_FLOOD.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        const slice = Math.min(remaining, 0.05);
        remaining -= slice;
        elapsed += slice;
        pulse += (0 - pulse) * Math.min(1, slice * 5);
        if (phase === 'transition') {
          transition -= slice;
          if (transition <= 0) loadPuzzle();
        }
        if (!finished && elapsed >= PETAL_FLOOD.limit - 1e-9) {
          elapsed = PETAL_FLOOD.limit;
          finish(false);
        }
      }
    },
    input(type, payload = {}) {
      if (finished) return;
      if (type === 'primary-down') choose(colorAt(payload));
      if (type === 'undo') undo();
      if (type === 'key-down' && !payload.repeat) {
        const key = payload.key?.length === 1 ? payload.key.toLowerCase() : payload.key;
        if (leftKeys.has(key)) selected = (selected + PETAL_FLOOD.colors - 1) % PETAL_FLOOD.colors;
        else if (rightKeys.has(key)) selected = (selected + 1) % PETAL_FLOOD.colors;
        else if (selectKeys.has(key)) choose(selected);
        else if (/^[1-4]$/.test(key)) choose(Number(key) - 1);
        else if (key === 'z') undo();
      }
    },
    getState() {
      return {
        elapsed,
        score,
        puzzles: completed,
        moves,
        failed,
        roundMoves,
        selected,
        board: [...board],
        history: history.map((entry) => ({ ...entry, board: [...entry.board] })),
        puzzle: copyPuzzle(puzzle()),
        phase,
        finished,
        won,
        extra: `${completed} / ${PETAL_FLOOD.rounds} 圃 · 漫染 ${roundMoves}/${puzzle().maxMoves}`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f5eee1';
      ctx.fillRect(0, 0, 600, 480);
      const garden = ctx.createLinearGradient(0, 55, 0, 455);
      garden.addColorStop(0, '#eef2df');
      garden.addColorStop(1, '#c6d5b9');
      roundRect(ctx, 22, 60, 556, 398, 34, garden, '#8fa58a');
      label(ctx, '花毯漫染', 104, 31, 24);
      label(
        ctx,
        `花圃 ${completed}/3 · 第 ${roundMoves}/${puzzle().maxMoves} 步`,
        474,
        31,
        15,
        '#5e685b',
      );
      drawBoard(ctx);
      drawPalette(ctx);
      roundRect(ctx, 66, 449, 468, 25, 13, '#fff9e9');
      label(ctx, message, 300, 462, 11, '#625d55');
      label(ctx, '点花染碟 / ← → 选择、空格确认 / 1–4 直选 / Z 撤销', 300, 477, 9, '#756f64');
    },
    destroy() {
      finished = true;
    },
  };

  function drawBoard(ctx) {
    const region = connectedRegion(board);
    for (let index = 0; index < board.length; index++) {
      const row = Math.floor(index / PETAL_FLOOD.columns);
      const column = index % PETAL_FLOOD.columns;
      const x = PETAL_FLOOD.originX + column * (PETAL_FLOOD.cell + PETAL_FLOOD.gap);
      const y = PETAL_FLOOD.originY + row * (PETAL_FLOOD.cell + PETAL_FLOOD.gap);
      roundRect(
        ctx,
        x,
        y,
        PETAL_FLOOD.cell,
        PETAL_FLOOD.cell,
        13,
        fills[board[index]],
        region.has(index) ? '#fff6d8' : '#6f806d',
      );
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      ctx.beginPath();
      ctx.arc(x + 20, y + 20, 8 + ((index + board[index]) % 3) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + 36, y + 35, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    label(ctx, `已铺开 ${region.size} / ${board.length} 格`, 300, 390, 13, '#596655');
  }

  function drawPalette(ctx) {
    for (let color = 0; color < PETAL_FLOOD.colors; color++) {
      const x = PETAL_FLOOD.paletteX[color];
      ctx.save();
      ctx.shadowColor = selected === color ? '#6e795d' : 'transparent';
      ctx.shadowBlur = selected === color ? 10 : 0;
      roundRect(
        ctx,
        x - 42,
        PETAL_FLOOD.paletteY - 21,
        84,
        42,
        19,
        fills[color],
        selected === color ? '#fff8d8' : '#6f806d',
      );
      label(ctx, `${color + 1} ${names[color]}`, x, PETAL_FLOOD.paletteY + 1, 12, '#fffaf0');
      ctx.restore();
    }
  }
}
