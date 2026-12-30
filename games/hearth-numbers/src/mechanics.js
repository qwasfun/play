import { rng } from '@playground/game-sdk';

export const ROUNDS = 3;
export const POINTS = 400;
export const LIMIT = 150;
export const REST = 0.5;

export const operations = [
  { symbol: '+', name: '相加', apply: (a, b) => a + b },
  { symbol: '−', name: '相减', apply: (a, b) => a - b },
  { symbol: '×', name: '相乘', apply: (a, b) => a * b },
];

export function makePuzzles(seed = 0) {
  const random = rng(seed);
  const number = (low, high) => low + Math.floor(random() * (high - low + 1));
  const a = [number(4, 8), number(3, 6), number(1, 3)];
  const b = [number(3, 5), number(5, 7), number(2, 6), number(1, 4)];
  const c = [number(4, 7), number(4, 8), number(8, 9), number(1, 3)];
  return [
    { cards: a, target: a[0] + a[1] - a[2], operationCount: 2 },
    { cards: b, target: b[0] * b[1] + b[2] - b[3], operationCount: 3 },
    { cards: c, target: (c[0] + c[1]) * (c[2] - c[3]), operationCount: 3 },
  ].map((puzzle) => {
    for (let i = puzzle.cards.length - 1; i > 0; i--) {
      const j = number(0, i);
      [puzzle.cards[i], puzzle.cards[j]] = [puzzle.cards[j], puzzle.cards[i]];
    }
    return puzzle;
  });
}

export const cardPoint = (index) => ({ x: 111 + index * 126, y: 246 });
export const operationPoint = (index) => ({ x: 151 + index * 149, y: 372 });

export function controlAt(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 0;
  for (let index = 0; index < 4; index++) {
    const card = cardPoint(index);
    if (Math.abs(x - card.x) <= 53 && Math.abs(y - card.y) <= 55) return index + 1;
  }
  for (let index = 0; index < 3; index++) {
    const operation = operationPoint(index);
    if (Math.abs(x - operation.x) <= 63 && Math.abs(y - operation.y) <= 32) return index + 5;
  }
  return 0;
}
