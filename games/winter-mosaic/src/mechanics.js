export const ROUNDS = 3;
export const POINTS = 400;
export const LIMIT = 150;
export const GOAL = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9]);
export const BOARD = { x: 54, y: 90, cell: 104 };
export const SWITCH = { x: 392, y: 335, width: 148, height: 58 };

export function pivotPoint(pivot) {
  return {
    x: BOARD.x + (1 + (pivot % 2)) * BOARD.cell,
    y: BOARD.y + (1 + Math.floor(pivot / 2)) * BOARD.cell,
  };
}

export function turn(board, pivot, direction) {
  const corner = pivot + Math.floor(pivot / 2);
  const cycle = [corner, corner + 1, corner + 4, corner + 3];
  const next = [...board];
  for (const [index, cell] of cycle.entries()) {
    next[cycle[(index + direction + 4) % 4]] = board[cell];
  }
  return next;
}

export function solved(board) {
  return GOAL.every((tile, index) => board[index] === tile);
}

export function makePuzzles(seed = 0) {
  const routes = [
    [0, 1, 3],
    [0, 1, 2, 3, 0],
    [0, 1, 3, 2, 0, 3, 1],
  ];
  const square = [0, 1, 3, 2];
  const value = Number(seed) >>> 0;
  return routes.map((route, round) => {
    const offset = (value >>> (2 * round)) & 3;
    const direction = value & (1 << (6 + round)) ? -1 : 1;
    const scramble = route.map((pivot) => square[(square.indexOf(pivot) + offset) % 4]);
    const board = scramble.reduce((tiles, pivot) => turn(tiles, pivot, direction), GOAL);
    return { board, solution: scramble.reverse(), direction: -direction };
  });
}
