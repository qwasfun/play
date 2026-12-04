import { rng } from '@playground/game-sdk';

export const BEE_SWAP = Object.freeze({
  rounds: 3,
  sizes: [2, 3, 4],
  roundScore: 400,
  limit: 180,
  transition: 0.7,
  bridgeLeft: 75,
  bridgeRight: 525,
  bridgeY: 264,
});

const PALETTES = [
  ['#e8b956', '#79a797'],
  ['#e6a66d', '#739eae'],
  ['#d9b64f', '#8a9dbf'],
  ['#e2a77f', '#76a38a'],
];

export function initialBoard(size) {
  return [...Array(size).fill(1), 0, ...Array(size).fill(-1)];
}

export function goalBoard(size) {
  return [...Array(size).fill(-1), 0, ...Array(size).fill(1)];
}

export function legalMoves(board) {
  const moves = [];
  for (let from = 0; from < board.length; from++) {
    const direction = board[from];
    if (direction !== 1 && direction !== -1) continue;
    const step = from + direction;
    if (board[step] === 0) moves.push({ from, to: step, distance: 1 });
    const jump = from + direction * 2;
    if (
      jump >= 0 &&
      jump < board.length &&
      board[step] !== undefined &&
      board[step] !== 0 &&
      board[jump] === 0
    )
      moves.push({ from, to: jump, distance: 2 });
  }
  return moves;
}

export function applyMove(board, move) {
  const legal = legalMoves(board).find(({ from, to }) => from === move?.from && to === move?.to);
  if (!legal) return null;
  const next = [...board];
  next[legal.to] = next[legal.from];
  next[legal.from] = 0;
  return next;
}

export function solveBoard(size) {
  const start = initialBoard(size);
  const target = goalBoard(size).join(',');
  const queue = [{ board: start, plan: [] }];
  const seen = new Set([start.join(',')]);
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const entry = queue[cursor];
    if (entry.board.join(',') === target) return entry.plan;
    for (const move of legalMoves(entry.board)) {
      const board = applyMove(entry.board, move);
      const key = board.join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ board, plan: [...entry.plan, move] });
    }
  }
  throw Error(`花桥 ${size}：没有可行换位路线`);
}

export function minimumMoves() {
  return BEE_SWAP.sizes.reduce((total, size) => total + solveBoard(size).length, 0);
}

export function generateRounds(seed) {
  const random = rng(`${seed}:bee-swap:v1`);
  let previous = -1;
  return BEE_SWAP.sizes.map((size) => {
    let palette = Math.floor(random() * PALETTES.length);
    if (palette === previous) palette = (palette + 1 + Math.floor(random() * 3)) % PALETTES.length;
    previous = palette;
    return { size, palette, colors: [...PALETTES[palette]] };
  });
}

export function beePoint(round, index) {
  const length = round.size * 2 + 1;
  const gap = (BEE_SWAP.bridgeRight - BEE_SWAP.bridgeLeft) / (length - 1);
  return { x: BEE_SWAP.bridgeLeft + index * gap, y: BEE_SWAP.bridgeY };
}
