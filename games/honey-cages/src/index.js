import { label, roundRect } from '@playground/game-sdk';
import { HONEY_CAGES, cageSatisfied, cellAt, generatePuzzles, isSolved } from './mechanics.js';

export {
  HONEY_CAGES,
  cageSatisfied,
  cellAt,
  cellCenter,
  countSolutions,
  generatePuzzles,
  isSolved,
} from './mechanics.js';

const nextKeys = new Set(['ArrowRight', 'd']);
const previousKeys = new Set(['ArrowLeft', 'a']);
const upKeys = new Set(['ArrowUp', 'w']);
const downKeys = new Set(['ArrowDown', 's']);
const cycleKeys = new Set([' ', 'Enter']);
const clearKeys = new Set(['0', 'Backspace', 'Delete']);
const fills = ['#fff8de', '#f5e8bd', '#e8efcf', '#f3dfc5', '#dce9d0', '#efe2d5'];

const copyPuzzle = (puzzle) => ({
  ...puzzle,
  solution: [...puzzle.solution],
  cages: puzzle.cages.map((cage) => ({ ...cage, cells: [...cage.cells] })),
});

function conflictCells(puzzle, state) {
  const conflicts = new Set();
  for (let row = 0; row < puzzle.size; row++) {
    const seen = new Map();
    for (let column = 0; column < puzzle.size; column++) {
      const index = row * puzzle.size + column;
      const value = state[index];
      if (!value) continue;
      if (seen.has(value)) {
        conflicts.add(index);
        conflicts.add(seen.get(value));
      } else seen.set(value, index);
    }
  }
  for (let column = 0; column < puzzle.size; column++) {
    const seen = new Map();
    for (let row = 0; row < puzzle.size; row++) {
      const index = row * puzzle.size + column;
      const value = state[index];
      if (!value) continue;
      if (seen.has(value)) {
        conflicts.add(index);
        conflicts.add(seen.get(value));
      } else seen.set(value, index);
    }
  }
  for (const cage of puzzle.cages) {
    const values = cage.cells.map((cell) => state[cell]);
    if (values.every((value) => value > 0) && !cageSatisfied(cage, values))
      cage.cells.forEach((cell) => conflicts.add(cell));
  }
  return conflicts;
}

export function createGame({ seed = 0, onFinish = () => {}, sound = () => {} }) {
  const puzzles = generatePuzzles(seed);
  let elapsed = 0;
  let score = 0;
  let completed = 0;
  let moves = 0;
  let undos = 0;
  let mistakes = 0;
  let cursor = 0;
  let state = Array(puzzles[0].size ** 2).fill(0);
  let history = [];
  let phase = 'play';
  let transition = 0;
  let finished = false;
  let won = false;
  let pulse = 0;
  let message = '看蜜格目标，也别忘了每行每列都不能重复';

  const puzzle = () => puzzles[Math.min(completed, puzzles.length - 1)];

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    message = success
      ? '三盘蜂房都算得清清爽爽，小蜜蜂捧着甜香回家啦！'
      : `今天先理好 ${completed} 盘蜂房，余下的算式下次再慢慢看`;
    onFinish({ score, elapsed, won, puzzles: completed, moves, undos, mistakes });
  }

  function loadPuzzle() {
    state = Array(puzzle().size ** 2).fill(0);
    history = [];
    cursor = 0;
    phase = 'play';
    message = `第 ${completed + 1} 盘：填好 ${puzzle().size}×${puzzle().size} 蜂房算格`;
  }

  function completePuzzle() {
    completed++;
    score = completed * HONEY_CAGES.score;
    history = [];
    pulse = 1;
    sound('collect');
    if (completed === HONEY_CAGES.rounds) {
      sound('win');
      finish(true);
      return;
    }
    phase = 'transition';
    transition = HONEY_CAGES.transition;
    message = `第 ${completed} 盘蜂房算清了，下一盘会多一点线索交织`;
  }

  function setCell(index, value) {
    if (finished || phase !== 'play' || !Number.isInteger(index)) return false;
    if (index < 0 || index >= state.length || !Number.isInteger(value)) return false;
    if (value < 0 || value > puzzle().size || state[index] === value) return false;
    cursor = index;
    history.push([...state]);
    state[index] = value;
    moves++;
    pulse = 0.65;
    sound('tap');
    if (isSolved(puzzle(), state)) completePuzzle();
    else if (state.every((entry) => entry > 0)) {
      mistakes++;
      message = '蜂房填满了，不过还有行列或算式没对上，再检查一下';
    } else if (value === 0) message = `清空第 ${index + 1} 格，给新想法留一点位置`;
    else message = `第 ${index + 1} 格填入 ${value} · 粗线内的算式也要刚刚好`;
    return true;
  }

  function undo() {
    if (finished || phase !== 'play') return false;
    const previous = history.pop();
    if (!previous) {
      message = '还没有可以撤销的填数';
      return false;
    }
    state = previous;
    undos++;
    sound('tap');
    message = '退回上一步，换个角度看看蜜格线索';
    return true;
  }

  function moveCursor(dx, dy) {
    if (finished || phase !== 'play') return;
    const size = puzzle().size;
    const row = (Math.floor(cursor / size) + dy + size) % size;
    const column = ((cursor % size) + dx + size) % size;
    cursor = row * size + column;
    message = `选中第 ${row + 1} 行第 ${column + 1} 格${state[cursor] ? `，现在是 ${state[cursor]}` : ''}`;
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, HONEY_CAGES.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        const slice = Math.min(remaining, 0.05);
        remaining -= slice;
        elapsed += slice;
        pulse += (0 - pulse) * Math.min(1, slice * 6);
        if (phase === 'transition') {
          transition -= slice;
          if (transition <= 0) loadPuzzle();
        }
        if (!finished && elapsed >= HONEY_CAGES.limit - 1e-9) {
          elapsed = HONEY_CAGES.limit;
          finish(false);
        }
      }
    },
    input(type, payload = {}) {
      if (finished) return;
      if (type === 'primary-down') {
        const index = cellAt(puzzle(), payload);
        if (index >= 0) setCell(index, (state[index] + 1) % (puzzle().size + 1));
      }
      if (type === 'undo') undo();
      if (type === 'key-down' && !payload.repeat) {
        const key = payload.key?.length === 1 ? payload.key.toLowerCase() : payload.key;
        if (nextKeys.has(key)) moveCursor(1, 0);
        if (previousKeys.has(key)) moveCursor(-1, 0);
        if (upKeys.has(key)) moveCursor(0, -1);
        if (downKeys.has(key)) moveCursor(0, 1);
        if (cycleKeys.has(key)) setCell(cursor, (state[cursor] + 1) % (puzzle().size + 1));
        if (clearKeys.has(key)) setCell(cursor, 0);
        if (key === 'z') undo();
        if (/^[1-4]$/.test(key) && Number(key) <= puzzle().size) setCell(cursor, Number(key));
      }
    },
    getState() {
      return {
        elapsed,
        score,
        puzzles: completed,
        moves,
        undos,
        mistakes,
        cursor,
        state: [...state],
        history: history.map((entry) => [...entry]),
        puzzle: copyPuzzle(puzzle()),
        phase,
        finished,
        won,
        extra: `${completed} / ${HONEY_CAGES.rounds} 盘 · 填数 ${moves} 次`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f5eee2';
      ctx.fillRect(0, 0, 600, 480);
      const wash = ctx.createLinearGradient(0, 58, 0, 440);
      wash.addColorStop(0, '#edf1d7');
      wash.addColorStop(1, '#c8d8b9');
      roundRect(ctx, 24, 56, 552, 386, 34, wash, '#8fa684');
      label(ctx, '蜂房算蜜', 104, 30, 24);
      label(ctx, `算蜜 ${completed}/3 · 填数 ${moves}`, 486, 30, 15, '#596756');
      drawBoard(ctx);
      roundRect(ctx, 100, 426, 400, 30, 15, '#fff8e8');
      label(ctx, message, 300, 437, 10, '#566155');
    },
    destroy() {
      finished = true;
    },
  };

  function drawBoard(ctx) {
    const current = puzzle();
    const cellSize = HONEY_CAGES.boardSize / current.size;
    const cageOf = new Map();
    current.cages.forEach((cage, cageIndex) =>
      cage.cells.forEach((cell) => cageOf.set(cell, cageIndex)),
    );
    const conflicts = conflictCells(current, state);
    roundRect(
      ctx,
      HONEY_CAGES.boardX - 12,
      HONEY_CAGES.boardY - 12,
      HONEY_CAGES.boardSize + 24,
      HONEY_CAGES.boardSize + 24,
      26,
      '#fffaf0',
      '#809477',
    );
    for (let index = 0; index < state.length; index++) {
      const row = Math.floor(index / current.size);
      const column = index % current.size;
      const x = HONEY_CAGES.boardX + column * cellSize;
      const y = HONEY_CAGES.boardY + row * cellSize;
      const cageIndex = cageOf.get(index);
      ctx.fillStyle = conflicts.has(index) ? '#f2c9ba' : fills[cageIndex % fills.length];
      ctx.fillRect(x + 2, y + 2, cellSize - 4, cellSize - 4);
      if (cursor === index && phase === 'play') {
        ctx.strokeStyle = '#f4c85d';
        ctx.lineWidth = 6 + pulse * 2;
        ctx.strokeRect(x + 7, y + 7, cellSize - 14, cellSize - 14);
      }
      const cage = current.cages[cageIndex];
      if (index === cage.cells[0])
        label(
          ctx,
          `${cage.target}${cage.operation === '=' ? '' : cage.operation}`,
          x + 11,
          y + 10,
          11,
          '#7b623e',
          'left',
        );
      if (state[index])
        label(
          ctx,
          String(state[index]),
          x + cellSize / 2,
          y + cellSize / 2 - 14,
          current.size === 3 ? 34 : 29,
          '#405d4c',
        );

      ctx.strokeStyle = '#668063';
      ctx.lineWidth = 5;
      ctx.beginPath();
      if (row === 0 || cageOf.get(index - current.size) !== cageIndex) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + cellSize, y);
      }
      if (row === current.size - 1 || cageOf.get(index + current.size) !== cageIndex) {
        ctx.moveTo(x, y + cellSize);
        ctx.lineTo(x + cellSize, y + cellSize);
      }
      if (column === 0 || cageOf.get(index - 1) !== cageIndex) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + cellSize);
      }
      if (column === current.size - 1 || cageOf.get(index + 1) !== cageIndex) {
        ctx.moveTo(x + cellSize, y);
        ctx.lineTo(x + cellSize, y + cellSize);
      }
      ctx.stroke();
    }
  }
}
