import { label, roundRect } from '@playground/game-sdk';
import {
  DEW_UNTANGLE,
  clampNode,
  crossingCount,
  crossingEdges,
  generatePuzzles,
  nodeAt,
} from './puzzles.js';

export {
  DEW_UNTANGLE,
  clampNode,
  crossingCount,
  crossingEdges,
  generatePuzzles,
  nodeAt,
  segmentsCross,
} from './puzzles.js';

const previousKeys = new Set(['q', '[']);
const nextKeys = new Set(['e', ']']);
const directions = {
  arrowleft: [-1, 0],
  a: [-1, 0],
  arrowright: [1, 0],
  d: [1, 0],
  arrowup: [0, -1],
  w: [0, -1],
  arrowdown: [0, 1],
  s: [0, 1],
};

const copyPuzzle = (puzzle) => ({
  ...puzzle,
  nodes: puzzle.nodes.map((point) => ({ ...point })),
  solution: puzzle.solution.map((point) => ({ ...point })),
  edges: puzzle.edges.map((edge) => [...edge]),
});

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const puzzles = generatePuzzles(seed);
  let round = 0;
  let nodes = puzzles[0].nodes.map((point) => ({ ...point }));
  let elapsed = 0;
  let score = 0;
  let moves = 0;
  let selected = 0;
  let dragging = -1;
  let dragStart = null;
  let phase = 'play';
  let transition = 0;
  let finished = false;
  let won = false;
  let pulse = 0;
  let message = '拖动露珠，把交叉的藤线一根根舒展开';

  const puzzle = () => puzzles[Math.min(round, puzzles.length - 1)];
  const activePuzzle = () =>
    puzzles[Math.min(phase === 'transition' ? Math.max(0, round - 1) : round, puzzles.length - 1)];
  const crossings = () => crossingCount(nodes, activePuzzle().edges);

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    dragging = -1;
    message = success
      ? '三串露珠都舒展开啦，藤线在晨光里轻轻发亮！'
      : `解开了 ${round} 串露珠，剩下的结留给下次慢慢看`;
    onFinish({ score, elapsed, won, puzzles: round, moves });
  }

  function loadRound() {
    nodes = puzzle().nodes.map((point) => ({ ...point }));
    selected = 0;
    dragging = -1;
    phase = 'play';
    message = `第 ${round + 1} 丛藤线：还有 ${crossings()} 根交叉线待解开`;
  }

  function checkSolved() {
    const left = crossings();
    if (left) {
      message = `线结松开了一点，还剩 ${left} 根交叉线`;
      return false;
    }
    round++;
    score = round * DEW_UNTANGLE.score;
    pulse = 1;
    sound('collect');
    if (round === DEW_UNTANGLE.rounds) {
      sound('win');
      finish(true);
    } else {
      phase = 'transition';
      transition = DEW_UNTANGLE.transition;
      message = `第 ${round} 串露珠舒展开啦，下一丛会多一颗晨露`;
    }
    return true;
  }

  function moveSelected(point, countMove = false) {
    const next = clampNode(point);
    if (!next || finished || phase !== 'play') return false;
    nodes[selected] = next;
    if (countMove) moves++;
    return true;
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, DEW_UNTANGLE.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        const slice = Math.min(remaining, 0.05);
        remaining -= slice;
        elapsed += slice;
        pulse += (0 - pulse) * Math.min(1, slice * 5);
        if (phase === 'transition') {
          transition -= slice;
          if (transition <= 0) loadRound();
        }
        if (!finished && elapsed >= DEW_UNTANGLE.limit - 1e-9) {
          elapsed = DEW_UNTANGLE.limit;
          finish(false);
        }
      }
    },
    input(type, payload = {}) {
      if (finished || phase !== 'play') return;
      if (type === 'primary-down') {
        const found = nodeAt(nodes, payload);
        if (found >= 0) {
          selected = found;
          dragging = found;
          dragStart = { ...nodes[found] };
          sound('tap');
        }
      } else if (type === 'primary-move' && dragging >= 0) {
        selected = dragging;
        moveSelected(payload);
      } else if (type === 'primary-up' || type === 'primary-cancel') {
        if (dragging >= 0) {
          const moved =
            dragStart &&
            Math.hypot(nodes[dragging].x - dragStart.x, nodes[dragging].y - dragStart.y) > 2;
          dragging = -1;
          dragStart = null;
          if (moved) {
            moves++;
            checkSolved();
          }
        }
      } else if (type === 'key-down' && !payload.repeat) {
        const key = String(payload.key || '').toLowerCase();
        if (/^[1-8]$/.test(key) && Number(key) <= nodes.length) {
          selected = Number(key) - 1;
          message = `选中第 ${selected + 1} 颗露珠，用方向键轻轻挪动`;
        } else if (previousKeys.has(key)) {
          selected = (selected + nodes.length - 1) % nodes.length;
        } else if (nextKeys.has(key)) {
          selected = (selected + 1) % nodes.length;
        } else if (directions[key]) {
          const [dx, dy] = directions[key];
          const step = payload.shiftKey ? DEW_UNTANGLE.keyboardStep / 2 : DEW_UNTANGLE.keyboardStep;
          moveSelected(
            { x: nodes[selected].x + dx * step, y: nodes[selected].y + dy * step },
            true,
          );
          checkSolved();
        }
      }
    },
    getState() {
      return {
        elapsed,
        score,
        puzzles: round,
        moves,
        selected,
        nodes: nodes.map((point) => ({ ...point })),
        puzzle: copyPuzzle(activePuzzle()),
        crossings: crossings(),
        phase,
        finished,
        won,
        extra: `${round} / ${DEW_UNTANGLE.rounds} 丛 · 交叉 ${crossings()}`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f4eee3';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '露珠解结', 101, 32, 24);
      label(ctx, `藤丛 ${round}/3 · 移动 ${moves}`, 480, 32, 15, '#5c695f');
      const garden = ctx.createLinearGradient(0, 56, 0, 400);
      garden.addColorStop(0, '#e4eee2');
      garden.addColorStop(1, '#b9ceb8');
      roundRect(ctx, 22, 56, 556, 346, 34, garden, '#8fa68f');
      drawVines(ctx);
      drawDews(ctx);
      roundRect(ctx, 52, 414, 496, 47, 21, '#fff9e9');
      label(ctx, message, 300, 434, 12, '#59655d');
      label(ctx, '拖动露珠 / 数字选中 · 方向键移动 · Q E 换珠', 300, 452, 10, '#766f65');
    },
    destroy() {
      finished = true;
      dragging = -1;
    },
  };

  function drawVines(ctx) {
    const crossed = crossingEdges(nodes, activePuzzle().edges);
    activePuzzle().edges.forEach(([from, to], index) => {
      ctx.strokeStyle = crossed.has(index) ? '#cf776d' : '#6f9a82';
      ctx.lineWidth = crossed.has(index) ? 5 : 4;
      ctx.beginPath();
      ctx.moveTo(nodes[from].x, nodes[from].y);
      ctx.lineTo(nodes[to].x, nodes[to].y);
      ctx.stroke();
    });
  }

  function drawDews(ctx) {
    nodes.forEach((point, index) => {
      ctx.save();
      ctx.shadowColor = index === selected ? '#fff4bd' : 'rgba(72,105,91,.28)';
      ctx.shadowBlur = index === selected ? 16 + pulse * 12 : 8;
      ctx.fillStyle = index === 0 ? '#f0c978' : ['#9fc7bf', '#9cb9cf', '#b8c99e'][index % 3];
      ctx.beginPath();
      ctx.arc(point.x, point.y, DEW_UNTANGLE.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = index === selected ? '#fff5c6' : '#f8fbef';
      ctx.lineWidth = index === selected ? 5 : 3;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.58)';
      ctx.beginPath();
      ctx.arc(point.x - 8, point.y - 9, 7, 0, Math.PI * 2);
      ctx.fill();
      label(ctx, String(index + 1), point.x, point.y + 2, 13, '#52645c');
      ctx.restore();
    });
  }
}
