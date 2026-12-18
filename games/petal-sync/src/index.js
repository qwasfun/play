import { label, roundRect } from '@playground/game-sdk';
import {
  PETAL_SYNC,
  generatePuzzles,
  isSolved,
  neighborsOf,
  rotateWheel,
  wheelAt,
} from './mechanics.js';

export {
  PETAL_SYNC,
  generatePuzzles,
  isSolved,
  neighborsOf,
  rotateWheel,
  wheelAt,
} from './mechanics.js';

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
const turnKeys = new Set([' ', 'Enter']);
const fills = ['#d98f7b', '#80a99a', '#bd8aa7', '#e5ad79', '#7ea3b0'];

const copyPuzzle = (puzzle) => ({
  ...puzzle,
  points: puzzle.points.map((point) => ({ ...point })),
  edges: puzzle.edges.map((edge) => [...edge]),
  orientations: [...puzzle.orientations],
  scramble: [...puzzle.scramble],
  solution: [...puzzle.solution],
});

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const puzzles = generatePuzzles(seed);
  let elapsed = 0;
  let score = 0;
  let completed = 0;
  let moves = 0;
  let undos = 0;
  let cursor = 0;
  let orientations = [...puzzles[0].orientations];
  let history = [];
  let phase = 'play';
  let transition = 0;
  let finished = false;
  let won = false;
  let pulse = 0;
  let message = '点一枚花轮，它顺转，相连花轮会反转';

  const puzzle = () => puzzles[Math.min(completed, puzzles.length - 1)];

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    message = success
      ? '三组花轮都迎向晨光，花圃响起了轻轻的同调声！'
      : `晨光先停在这里，已经对齐 ${completed} 组花轮`;
    onFinish({ score, elapsed, won, puzzles: completed, moves, undos });
  }

  function loadPuzzle() {
    orientations = [...puzzle().orientations];
    history = [];
    cursor = 0;
    phase = 'play';
    message = `第 ${completed + 1} 组：让每片金色花瓣都朝上`;
  }

  function completePuzzle() {
    completed++;
    score = completed * PETAL_SYNC.score;
    pulse = 1;
    history = [];
    sound('collect');
    if (completed === PETAL_SYNC.rounds) {
      sound('win');
      finish(true);
      return;
    }
    phase = 'transition';
    transition = PETAL_SYNC.transition;
    message = `第 ${completed} 组同调啦，下一组会多一枚花轮`;
  }

  function turn(index) {
    if (finished || phase !== 'play' || !Number.isInteger(index)) return false;
    if (index < 0 || index >= orientations.length) return false;
    cursor = index;
    history.push([...orientations]);
    orientations = rotateWheel(orientations, puzzle(), index);
    moves++;
    sound('tap');
    if (isSolved(orientations)) completePuzzle();
    else {
      const aligned = orientations.filter((value) => value === 0).length;
      message = `这朵顺转、${neighborsOf(puzzle(), index).length} 朵邻花反转 · 已朝上 ${aligned}/${orientations.length}`;
    }
    return true;
  }

  function undo() {
    if (finished || phase !== 'play') return false;
    const previous = history.pop();
    if (!previous) {
      message = '还没有可以撤销的转动';
      return false;
    }
    orientations = previous;
    undos++;
    sound('tap');
    message = '退回上一步，慢慢看花藤的联动方向';
    return true;
  }

  function moveCursor(dx, dy) {
    if (finished || phase !== 'play') return;
    const current = puzzle().points[cursor];
    let best = -1;
    let score = -Infinity;
    puzzle().points.forEach((point, index) => {
      if (index === cursor) return;
      const vx = point.x - current.x;
      const vy = point.y - current.y;
      const distance = Math.hypot(vx, vy);
      const projection = (vx * dx + vy * dy) / distance;
      if (projection <= 0.2) return;
      const candidate = projection * 1000 - distance;
      if (candidate > score) {
        best = index;
        score = candidate;
      }
    });
    if (best >= 0) cursor = best;
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, PETAL_SYNC.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        const slice = Math.min(remaining, 0.05);
        remaining -= slice;
        elapsed += slice;
        pulse += (0 - pulse) * Math.min(1, slice * 5);
        if (phase === 'transition') {
          transition -= slice;
          if (transition <= 0) loadPuzzle();
        }
        if (!finished && elapsed >= PETAL_SYNC.limit - 1e-9) {
          elapsed = PETAL_SYNC.limit;
          finish(false);
        }
      }
    },
    input(type, payload = {}) {
      if (finished) return;
      if (type === 'primary-down') turn(wheelAt(puzzle(), payload));
      if (type === 'undo') undo();
      if (type === 'key-down' && !payload.repeat) {
        const key = payload.key?.length === 1 ? payload.key.toLowerCase() : payload.key;
        if (directionKeys.has(key)) moveCursor(...directionKeys.get(key));
        if (turnKeys.has(key)) turn(cursor);
        if (key === 'z') undo();
      }
    },
    getState() {
      return {
        elapsed,
        score,
        puzzles: completed,
        moves,
        undos,
        cursor,
        orientations: [...orientations],
        history: history.map((entry) => [...entry]),
        puzzle: copyPuzzle(puzzle()),
        phase,
        finished,
        won,
        extra: `${completed} / ${PETAL_SYNC.rounds} 组 · 转动 ${moves} 次`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f4ecdf';
      ctx.fillRect(0, 0, 600, 480);
      const wash = ctx.createLinearGradient(0, 60, 0, 430);
      wash.addColorStop(0, '#edf1dc');
      wash.addColorStop(1, '#c6d8bd');
      roundRect(ctx, 24, 62, 552, 360, 34, wash, '#91a78c');
      label(ctx, '花轮同调', 104, 31, 24);
      label(ctx, `花轮 ${completed}/3 · 转动 ${moves}`, 482, 31, 15, '#5d685a');
      label(ctx, '金色花瓣朝向晨光', 300, 83, 13, '#68745f');
      drawVines(ctx);
      puzzle().points.forEach((point, index) => drawWheel(ctx, point, index));
      roundRect(ctx, 154, 399, 292, 35, 18, '#fff8e8');
      label(ctx, message, 300, 412, 11, '#586256');
    },
    destroy() {
      finished = true;
    },
  };

  function drawVines(ctx) {
    ctx.strokeStyle = '#789374';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    for (const [left, right] of puzzle().edges) {
      ctx.beginPath();
      ctx.moveTo(puzzle().points[left].x, puzzle().points[left].y);
      ctx.lineTo(puzzle().points[right].x, puzzle().points[right].y);
      ctx.stroke();
    }
  }

  function drawWheel(ctx, point, index) {
    const selected = cursor === index && phase === 'play';
    ctx.save();
    ctx.translate(point.x, point.y);
    if (selected) {
      ctx.beginPath();
      ctx.arc(0, 0, PETAL_SYNC.radius + 7 + pulse * 3, 0, Math.PI * 2);
      ctx.strokeStyle = '#fff9df';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.rotate((orientations[index] * Math.PI) / 2);
    for (let petal = 0; petal < 8; petal++) {
      ctx.save();
      ctx.rotate((petal * Math.PI) / 4);
      ctx.beginPath();
      ctx.ellipse(0, -30, 13, 26, 0, 0, Math.PI * 2);
      ctx.fillStyle = petal === 0 ? '#f1c761' : fills[index % fills.length];
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#fff1bf';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#7f9872';
    ctx.fill();
    ctx.restore();
  }
}
