export const GARDEN_TRAFFIC = {
  size: 6,
  rounds: 3,
  roundScore: 400,
  limit: 180,
  transition: 0.6,
  boardX: 132,
  boardY: 48,
  cell: 56,
  controlY: 438,
};

const BOARDS = [
  {
    name: '蔷薇小径',
    cars: [
      ['gold', 'h', 2, 2, 0],
      ['mint', 'v', 2, 1, 2],
      ['rose', 'v', 2, 2, 4],
      ['lilac', 'h', 2, 0, 3],
      ['leaf', 'h', 3, 5, 0],
    ],
  },
  {
    name: '山茶转角',
    cars: [
      ['gold', 'h', 2, 2, 0],
      ['mint', 'v', 3, 0, 3],
      ['rose', 'h', 2, 4, 2],
      ['lilac', 'v', 2, 2, 5],
      ['leaf', 'v', 2, 0, 0],
      ['honey', 'h', 2, 5, 4],
    ],
  },
  {
    name: '晚香花门',
    cars: [
      ['gold', 'h', 2, 2, 0],
      ['mint', 'v', 2, 1, 2],
      ['rose', 'h', 2, 0, 1],
      ['lilac', 'v', 2, 1, 4],
      ['leaf', 'h', 2, 3, 3],
      ['honey', 'h', 3, 5, 0],
      ['sky', 'v', 2, 4, 5],
    ],
  },
];

const cloneBoard = (board) => ({
  name: board.name,
  cars: board.cars.map((car) => {
    if (!Array.isArray(car)) return { ...car };
    const [color, axis, length, row, col] = car;
    return { color, axis, length, row, col };
  }),
});

function hashSeed(seed) {
  let value = 2166136261;
  for (const character of String(seed)) {
    value ^= character.codePointAt(0);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

export function generateBoards(seed) {
  const offset = hashSeed(seed) % BOARDS.length;
  return Array.from({ length: BOARDS.length }, (_, index) =>
    cloneBoard(BOARDS[(index + offset) % BOARDS.length]),
  );
}

export function occupied(cars, ignored = -1) {
  const cells = new Map();
  cars.forEach((car, index) => {
    if (index === ignored) return;
    for (let step = 0; step < car.length; step++) {
      const row = car.row + (car.axis === 'v' ? step : 0);
      const col = car.col + (car.axis === 'h' ? step : 0);
      cells.set(`${row},${col}`, index);
    }
  });
  return cells;
}

export function canMove(cars, index, delta) {
  const car = cars[index];
  if (!car || ![-1, 1].includes(delta)) return false;
  const row = car.row + (car.axis === 'v' ? delta : 0);
  const col = car.col + (car.axis === 'h' ? delta : 0);
  const endRow = row + (car.axis === 'v' ? car.length - 1 : 0);
  const endCol = col + (car.axis === 'h' ? car.length - 1 : 0);
  if (row < 0 || col < 0 || endRow >= GARDEN_TRAFFIC.size || endCol >= GARDEN_TRAFFIC.size)
    return false;
  const blocked = occupied(cars, index);
  for (let step = 0; step < car.length; step++) {
    const cellRow = row + (car.axis === 'v' ? step : 0);
    const cellCol = col + (car.axis === 'h' ? step : 0);
    if (blocked.has(`${cellRow},${cellCol}`)) return false;
  }
  return true;
}

export function applyMove(cars, index, delta) {
  if (!canMove(cars, index, delta)) return false;
  if (cars[index].axis === 'h') cars[index].col += delta;
  else cars[index].row += delta;
  return true;
}

const keyOf = (cars) => cars.map((car) => (car.axis === 'h' ? car.col : car.row)).join(',');
const solved = (cars) => cars[0].col === GARDEN_TRAFFIC.size - cars[0].length;

export function solveBoard(board) {
  const start = cloneBoard(board).cars;
  const queue = [{ cars: start, plan: [] }];
  const seen = new Set([keyOf(start)]);
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    if (solved(current.cars)) return current.plan;
    for (let index = 0; index < current.cars.length; index++) {
      for (const delta of [-1, 1]) {
        const next = current.cars.map((car) => ({ ...car }));
        if (!applyMove(next, index, delta)) continue;
        const key = keyOf(next);
        if (seen.has(key)) continue;
        seen.add(key);
        queue.push({ cars: next, plan: [...current.plan, [index, delta]] });
      }
    }
  }
  throw Error(`花园 ${board.name} 没有可行出口`);
}

export function minimumMoves() {
  return BOARDS.reduce((sum, board) => sum + solveBoard(cloneBoard(board)).length, 0);
}
