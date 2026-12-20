import { label, roundRect } from '@playground/game-sdk';
import { SEED_SOWING, generatePuzzles, isBalanced, potAt, sowSeeds } from './mechanics.js';

export {
  SEED_SOWING,
  generatePuzzles,
  isBalanced,
  potAt,
  solveSowing,
  sowSeeds,
} from './mechanics.js';

const clockwiseKeys = new Set(['ArrowRight', 'ArrowDown', 'd', 's']);
const counterKeys = new Set(['ArrowLeft', 'ArrowUp', 'a', 'w']);
const sowKeys = new Set([' ', 'Enter']);
const colors = ['#d98f7b', '#7fa69a', '#bd8aa7', '#dfaa72', '#789eb0', '#a2ad72', '#cb8f73'];

const copyPuzzle = (puzzle) => ({
  ...puzzle,
  state: [...puzzle.state],
  solution: [...puzzle.solution],
  points: puzzle.points.map((point) => ({ ...point })),
});

export function createGame({ seed = 0, onFinish = () => {}, sound = () => {} }) {
  const puzzles = generatePuzzles(seed);
  let elapsed = 0;
  let score = 0;
  let gardens = 0;
  let moves = 0;
  let undos = 0;
  let cursor = 0;
  let state = [...puzzles[0].state];
  let history = [];
  let phase = 'play';
  let transition = 0;
  let finished = false;
  let won = false;
  let pulse = 0;
  let message = '选一只花盆，把其中花籽顺时针一颗颗播下';

  const puzzle = () => puzzles[Math.min(gardens, puzzles.length - 1)];

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    message = success
      ? '三圈花籽都匀匀落好，花盆里冒出了整齐的小芽！'
      : `今天先匀好 ${gardens} 圈花籽，余下的慢慢播也很好`;
    onFinish({ score, elapsed, won, gardens, moves, undos });
  }

  function loadPuzzle() {
    state = [...puzzle().state];
    history = [];
    cursor = 0;
    phase = 'play';
    message = `第 ${gardens + 1} 圈：让每盆都装 ${puzzle().target} 颗花籽`;
  }

  function completePuzzle() {
    gardens++;
    score = gardens * SEED_SOWING.score;
    history = [];
    pulse = 1;
    sound('collect');
    if (gardens === SEED_SOWING.rounds) {
      sound('win');
      finish(true);
      return;
    }
    phase = 'transition';
    transition = SEED_SOWING.transition;
    message = `第 ${gardens} 圈匀好了，下一圈会多一只花盆`;
  }

  function sow(index) {
    if (finished || phase !== 'play' || !Number.isInteger(index)) return false;
    if (index < 0 || index >= state.length) return false;
    cursor = index;
    if (state[index] === 0) {
      message = `第 ${index + 1} 盆已经空了，换一盆有花籽的试试`;
      return false;
    }
    const seeds = state[index];
    history.push([...state]);
    state = sowSeeds(state, index);
    moves++;
    pulse = 0.7;
    sound('tap');
    if (isBalanced(state)) completePuzzle();
    else message = `从第 ${index + 1} 盆播出 ${seeds} 颗 · 还差一点点就均匀了`;
    return true;
  }

  function undo() {
    if (finished || phase !== 'play') return false;
    const previous = history.pop();
    if (!previous) {
      message = '还没有可以撤销的播种';
      return false;
    }
    state = previous;
    undos++;
    sound('tap');
    message = '退回上一步，再看看哪只花盆适合先播';
    return true;
  }

  function moveCursor(offset) {
    if (finished || phase !== 'play') return;
    cursor = (cursor + offset + state.length) % state.length;
    message = `选中第 ${cursor + 1} 盆，共 ${state[cursor]} 颗花籽`;
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, SEED_SOWING.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        const slice = Math.min(remaining, 0.05);
        remaining -= slice;
        elapsed += slice;
        pulse += (0 - pulse) * Math.min(1, slice * 6);
        if (phase === 'transition') {
          transition -= slice;
          if (transition <= 0) loadPuzzle();
        }
        if (!finished && elapsed >= SEED_SOWING.limit - 1e-9) {
          elapsed = SEED_SOWING.limit;
          finish(false);
        }
      }
    },
    input(type, payload = {}) {
      if (finished) return;
      if (type === 'primary-down') sow(potAt(puzzle(), payload));
      if (type === 'undo') undo();
      if (type === 'key-down' && !payload.repeat) {
        const key = payload.key?.length === 1 ? payload.key.toLowerCase() : payload.key;
        if (clockwiseKeys.has(key)) moveCursor(1);
        if (counterKeys.has(key)) moveCursor(-1);
        if (sowKeys.has(key)) sow(cursor);
        if (key === 'z') undo();
        if (/^[1-7]$/.test(key)) sow(Number(key) - 1);
      }
    },
    getState() {
      return {
        elapsed,
        score,
        gardens,
        moves,
        undos,
        cursor,
        state: [...state],
        history: history.map((entry) => [...entry]),
        puzzle: copyPuzzle(puzzle()),
        phase,
        finished,
        won,
        extra: `${gardens} / ${SEED_SOWING.rounds} 圈 · 播种 ${moves} 次`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f5eee2';
      ctx.fillRect(0, 0, 600, 480);
      const wash = ctx.createLinearGradient(0, 60, 0, 432);
      wash.addColorStop(0, '#edf1db');
      wash.addColorStop(1, '#c5d8bc');
      roundRect(ctx, 24, 58, 552, 370, 34, wash, '#8fa789');
      label(ctx, '花籽匀盘', 104, 31, 24);
      label(ctx, `匀盘 ${gardens}/3 · 播种 ${moves}`, 478, 31, 15, '#5d6859');
      drawRing(ctx);
      puzzle().points.forEach((point, index) => drawPot(ctx, point, index));
      roundRect(ctx, 214, 200, 172, 84, 30, '#fff8e7', '#d6c699');
      label(ctx, `每盆 ${puzzle().target} 颗`, 300, 222, 14, '#7d6a55');
      label(ctx, '顺时针播种', 300, 252, 20, '#5f705e');
      roundRect(ctx, 112, 398, 376, 36, 18, '#fff8e8');
      label(ctx, message, 300, 412, 11, '#586256');
    },
    destroy() {
      finished = true;
    },
  };

  function drawRing(ctx) {
    const points = puzzle().points;
    ctx.strokeStyle = 'rgba(116,145,106,.58)';
    ctx.lineWidth = 7;
    ctx.setLineDash([7, 12]);
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawPot(ctx, point, index) {
    const selected = cursor === index && phase === 'play';
    if (selected) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, SEED_SOWING.potRadius + 7 + pulse * 3, 0, Math.PI * 2);
      ctx.strokeStyle = '#fff7cf';
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(point.x, point.y, SEED_SOWING.potRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#fff4db';
    ctx.fill();
    ctx.strokeStyle = colors[index % colors.length];
    ctx.lineWidth = 7;
    ctx.stroke();
    const seeds = state[index];
    for (let seed = 0; seed < Math.min(seeds, 12); seed++) {
      const angle = (seed * 2.4 + index) % (Math.PI * 2);
      const radius = 8 + (seed % 3) * 6;
      ctx.beginPath();
      ctx.ellipse(
        point.x + Math.cos(angle) * radius,
        point.y + Math.sin(angle) * radius,
        4,
        6,
        angle,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = '#9a694a';
      ctx.fill();
    }
    roundRect(ctx, point.x + 20, point.y - 34, 28, 24, 12, colors[index % colors.length]);
    label(ctx, String(seeds), point.x + 34, point.y - 29, 13, '#fffaf0');
    label(ctx, String(index + 1), point.x, point.y + 46, 10, '#61705e');
  }
}
