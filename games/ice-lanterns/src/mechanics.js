import { rng } from '@playground/game-sdk';

export const LIMIT = 160;
export const POINTS = 400;
export const STAGES = 3;
export const REST = 0.48;
export const BOARD = { x: 54, y: 62, size: 336 };

const maps = [
  ['..#S.', 'G...L', '.#...', '..##.', '.#...'],
  ['.#G..', '....L', '....L', '#.S#.', '#.#.#'],
  ['L.S..#', '..#L..', '#G....', '#####.', 'L#....', '......'],
];

export const directions = [
  { key: 'ArrowLeft', letter: 'a', arrow: '←', name: '左', dx: -1, dy: 0 },
  { key: 'ArrowUp', letter: 'w', arrow: '↑', name: '上', dx: 0, dy: -1 },
  { key: 'ArrowDown', letter: 's', arrow: '↓', name: '下', dx: 0, dy: 1 },
  { key: 'ArrowRight', letter: 'd', arrow: '→', name: '右', dx: 1, dy: 0 },
];

export function padPoint(index) {
  return { x: 95 + index * 137, y: 444 };
}

export function makeCourse(seed = 0) {
  const random = rng(seed);
  return maps.map((rows) => {
    const size = rows.length;
    const transform = Math.floor(random() * 8);
    const tiles = Array(size * size).fill('.');
    for (const [y, row] of rows.entries()) {
      for (const [x, tile] of [...row].entries()) {
        let a = transform & 4 ? size - 1 - x : x;
        let b = y;
        for (let rotation = 0; rotation < (transform & 3); rotation++) {
          [a, b] = [size - 1 - b, a];
        }
        tiles[b * size + a] = tile;
      }
    }
    const lights = tiles.flatMap((tile, index) => (tile === 'L' ? [index] : []));
    return {
      size,
      tiles,
      lights,
      start: tiles.indexOf('S'),
      goal: tiles.indexOf('G'),
      all: (1 << lights.length) - 1,
    };
  });
}

export function slide(puzzle, position, mask, { dx, dy }) {
  const { size, tiles, lights } = puzzle;
  let x = position % size;
  let y = Math.floor(position / size);
  while (true) {
    const nextX = x + dx;
    const nextY = y + dy;
    if (
      nextX < 0 ||
      nextY < 0 ||
      nextX >= size ||
      nextY >= size ||
      tiles[nextY * size + nextX] === '#'
    )
      break;
    x = nextX;
    y = nextY;
  }
  const target = y * size + x;
  const lamp = lights.indexOf(target);
  return { position: target, mask: lamp >= 0 ? mask | (1 << lamp) : mask };
}
