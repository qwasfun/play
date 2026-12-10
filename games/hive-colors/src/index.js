import { label, roundRect } from '@playground/game-sdk';
import { HIVE_COLORS, cellPoint, generatePuzzles, validColoring } from './puzzles.js';

export {
  HIVE_COLORS,
  cellPoint,
  countSolutions,
  generatePuzzles,
  validColoring,
} from './puzzles.js';

const fills = ['#dd8f79', '#89a985', '#82a9b0'];
const names = ['珊瑚', '嫩叶', '晨露'];
const directionKeys = new Map([
  ['ArrowRight', [1, 0]],
  ['d', [1, 0]],
  ['ArrowLeft', [-1, 0]],
  ['a', [-1, 0]],
  ['ArrowDown', [0, 1]],
  ['s', [0, 1]],
  ['ArrowUp', [0, -1]],
  ['w', [0, -1]],
]);
const cycleKeys = new Set([' ', 'Enter']);

function copyPuzzle(puzzle) {
  return {
    ...puzzle,
    cells: puzzle.cells.map((cell) => ({ ...cell })),
    edges: puzzle.edges.map((edge) => [...edge]),
    solution: [...puzzle.solution],
    fixed: [...puzzle.fixed],
    colors: [...puzzle.colors],
  };
}

function validPoint(point) {
  return (
    Number.isFinite(point?.x) &&
    Number.isFinite(point?.y) &&
    point.x >= 0 &&
    point.x <= 600 &&
    point.y >= 0 &&
    point.y <= 480
  );
}

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const puzzles = generatePuzzles(seed);
  let elapsed = 0;
  let score = 0;
  let completed = 0;
  let moves = 0;
  let cursor = 0;
  let colors = [...puzzles[0].colors];
  let history = [];
  let phase = 'play';
  let transition = 0;
  let finished = false;
  let won = false;
  let pulse = 0;
  let message = '轮换普通花房，让每对相邻花房都不撞色';

  const puzzle = () => puzzles[Math.min(completed, puzzles.length - 1)];
  const isFixed = (index) => puzzle().fixed.includes(index);

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    message = success
      ? '三座蜂巢都清清爽爽，花窗把晨光染成了小彩虹！'
      : '蜂房先留住今天的颜色，下次再慢慢理顺邻居';
    onFinish({ score, elapsed, won, puzzles: completed, moves });
  }

  function loadPuzzle() {
    colors = [...puzzle().colors];
    history = [];
    cursor = 0;
    phase = 'play';
    message = `第 ${completed + 1} 座蜂巢：金色花蕊是不能改色的提示`;
  }

  function finishPuzzle() {
    completed++;
    score = completed * HIVE_COLORS.score;
    pulse = 1;
    sound('collect');
    history = [];
    if (completed === HIVE_COLORS.rounds) {
      sound('win');
      finish(true);
      return;
    }
    phase = 'transition';
    transition = HIVE_COLORS.transition;
    message = `第 ${completed} 座蜂巢染好啦，下一座会多几间花房`;
  }

  function conflictCount() {
    return puzzle().edges.filter(([left, right]) => colors[left] === colors[right]).length;
  }

  function cycle(index) {
    if (finished || phase !== 'play' || !Number.isInteger(index)) return false;
    if (index < 0 || index >= colors.length) return false;
    cursor = index;
    if (isFixed(index)) {
      message = '金色花蕊是固定提示，换一间普通花房试试';
      sound('tap');
      return false;
    }
    history.push([...colors]);
    colors[index] = (colors[index] + 1) % fills.length;
    moves++;
    sound('tap');
    const conflicts = conflictCount();
    if (!conflicts && validColoring(puzzle(), colors)) finishPuzzle();
    else
      message = conflicts
        ? `这间变成${names[colors[index]]}色，还剩 ${conflicts} 对邻居撞色`
        : '颜色都不同了，再看看固定花蕊是否保持原色';
    return true;
  }

  function undo() {
    if (finished || phase !== 'play') return false;
    const previous = history.pop();
    if (!previous) {
      message = '还没有可以撤销的换色';
      return false;
    }
    colors = previous;
    message = '退回上一次换色，慢慢看邻边会更清楚';
    sound('tap');
    return true;
  }

  function indexAt(point) {
    if (!validPoint(point)) return -1;
    let best = -1;
    let distance = Infinity;
    for (let index = 0; index < puzzle().cells.length; index++) {
      const center = cellPoint(puzzle(), index);
      const current = Math.hypot(point.x - center.x, point.y - center.y);
      if (current < distance) {
        best = index;
        distance = current;
      }
    }
    return distance <= HIVE_COLORS.size * 0.94 ? best : -1;
  }

  function moveCursor(dq, dr) {
    if (phase !== 'play' || finished) return;
    const current = puzzle().cells[cursor];
    const next = puzzle().cells.findIndex(
      ({ q, r }) => q === current.q + dq && r === current.r + dr,
    );
    if (next >= 0) cursor = next;
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, HIVE_COLORS.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        const slice = Math.min(remaining, 0.05);
        remaining -= slice;
        elapsed += slice;
        pulse += (0 - pulse) * Math.min(1, slice * 5);
        if (phase === 'transition') {
          transition -= slice;
          if (transition <= 0) loadPuzzle();
        }
        if (!finished && elapsed >= HIVE_COLORS.limit - 1e-9) {
          elapsed = HIVE_COLORS.limit;
          finish(false);
        }
      }
    },
    input(type, payload = {}) {
      if (finished) return;
      if (type === 'primary-down') cycle(indexAt(payload));
      if (type === 'undo') undo();
      if (type === 'key-down' && !payload.repeat) {
        const key = payload.key?.length === 1 ? payload.key.toLowerCase() : payload.key;
        if (directionKeys.has(key)) moveCursor(...directionKeys.get(key));
        if (cycleKeys.has(key)) cycle(cursor);
        if (key === 'z') undo();
      }
    },
    getState() {
      return {
        elapsed,
        score,
        puzzles: completed,
        moves,
        cursor,
        colors: [...colors],
        history: history.map((entry) => [...entry]),
        puzzle: copyPuzzle(puzzle()),
        phase,
        finished,
        won,
        extra: `${completed} / ${HIVE_COLORS.rounds} 巢 · 换色 ${moves} 次`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f4ecdf';
      ctx.fillRect(0, 0, 600, 480);
      const wash = ctx.createLinearGradient(0, 60, 0, 430);
      wash.addColorStop(0, '#eef1df');
      wash.addColorStop(1, '#c7d7bd');
      roundRect(ctx, 24, 62, 552, 360, 34, wash, '#91a78c');
      label(ctx, '蜂巢染彩', 104, 31, 24);
      label(ctx, `蜂巢 ${completed}/3 · 换色 ${moves}`, 482, 31, 15, '#5d685a');
      drawVines(ctx);
      drawEdges(ctx);
      drawCells(ctx);
      roundRect(ctx, 68, 433, 464, 28, 14, '#fff9e9');
      label(ctx, message, 300, 447, 12, '#645e55');
      label(ctx, '点花房换色 / 方向键选择 / 空格换色 / Z 撤销', 300, 474, 10, '#756f64');
    },
    destroy() {
      finished = true;
    },
  };

  function drawVines(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(111, 145, 103, 0.35)';
    ctx.lineWidth = 3;
    for (let index = 0; index < 5; index++) {
      ctx.beginPath();
      ctx.moveTo(30 + index * 130, 395);
      ctx.quadraticCurveTo(90 + index * 88, 330, 60 + index * 126, 74);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEdges(ctx) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const [left, right] of puzzle().edges) {
      const start = cellPoint(puzzle(), left);
      const end = cellPoint(puzzle(), right);
      const conflict = colors[left] === colors[right];
      ctx.strokeStyle = conflict ? '#c56f62' : '#80967c';
      ctx.lineWidth = conflict ? 9 : 6;
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCells(ctx) {
    for (let index = 0; index < puzzle().cells.length; index++) {
      const center = cellPoint(puzzle(), index);
      const fixed = isFixed(index);
      hexagon(
        ctx,
        center.x,
        center.y,
        HIVE_COLORS.size,
        fills[colors[index]],
        fixed ? '#e7bd5e' : '#fff8ea',
        fixed ? 6 : 4,
      );
      if (index === cursor && phase === 'play') {
        ctx.save();
        ctx.strokeStyle = '#4f6e5a';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 4]);
        hexagon(ctx, center.x, center.y, HIVE_COLORS.size - 7, null, '#4f6e5a', 3);
        ctx.restore();
      }
      if (fixed) {
        ctx.fillStyle = '#f6d673';
        ctx.beginPath();
        ctx.arc(center.x, center.y, 8 + pulse * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#866b35';
        ctx.beginPath();
        ctx.arc(center.x, center.y, 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath();
        ctx.arc(center.x - 8, center.y - 9, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function hexagon(ctx, x, y, radius, fill, stroke, width) {
  ctx.beginPath();
  for (let corner = 0; corner < 6; corner++) {
    const angle = (Math.PI / 3) * corner - Math.PI / 6;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (corner) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}
