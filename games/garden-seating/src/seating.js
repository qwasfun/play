import { rng } from '@playground/game-sdk';

export const GARDEN_SEATING = Object.freeze({
  rounds: 3,
  seats: 4,
  roundScore: 400,
  limit: 180,
  transition: 0.7,
  seatY: 270,
  seatXs: [120, 240, 360, 480],
});

export const GUESTS = Object.freeze([
  Object.freeze({ id: 'bee', name: '蜜蜂', color: '#e8b85f' }),
  Object.freeze({ id: 'frog', name: '青蛙', color: '#78a982' }),
  Object.freeze({ id: 'moth', name: '月蛾', color: '#b58aa5' }),
  Object.freeze({ id: 'snail', name: '蜗牛', color: '#d58f73' }),
]);

export const guestName = (id) => GUESTS.find((guest) => guest.id === id)?.name || id;

function permutations(values) {
  if (values.length < 2) return [values];
  return values.flatMap((value, index) =>
    permutations(values.filter((_, other) => other !== index)).map((rest) => [value, ...rest]),
  );
}

export const ALL_ORDERS = Object.freeze(
  permutations(GUESTS.map(({ id }) => id)).map((order) => Object.freeze(order)),
);

function shuffle(values, random) {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

function clue(type, first, second = null, seat = null) {
  const a = guestName(first);
  const b = guestName(second);
  if (type === 'position') return { type, first, seat, text: `${a}坐在第 ${seat + 1} 把椅子` };
  if (type === 'adjacent') return { type, first, second, text: `${a}和${b}紧挨着` };
  if (type === 'leftOf') return { type, first, second, text: `${a}坐在${b}左边` };
  return { type, first, second, text: `${a}就在${b}左手边` };
}

export function matchesClue(order, entry) {
  const first = order.indexOf(entry.first);
  const second = order.indexOf(entry.second);
  if (entry.type === 'position') return first === entry.seat;
  if (entry.type === 'adjacent') return Math.abs(first - second) === 1;
  if (entry.type === 'leftOf') return first < second;
  if (entry.type === 'immediateLeft') return first + 1 === second;
  return false;
}

export const solvePuzzle = (clues) =>
  ALL_ORDERS.filter((order) => clues.every((entry) => matchesClue(order, entry))).map((order) => [
    ...order,
  ]);

export function minimumSwaps(start, target) {
  return solutionSwaps(start, target).length;
}

export function solutionSwaps(start, target) {
  const board = [...start];
  const swaps = [];
  for (let seat = 0; seat < board.length; seat++) {
    if (board[seat] === target[seat]) continue;
    const other = board.indexOf(target[seat], seat + 1);
    if (other < 0) return [];
    [board[seat], board[other]] = [board[other], board[seat]];
    swaps.push({ from: seat, to: other });
  }
  return swaps;
}

function cluesFor(target, variant) {
  const [a, b, c, d] = target;
  if (variant === 0)
    return [
      clue('position', a, null, 0),
      clue('adjacent', a, b),
      clue('leftOf', b, c),
      clue('immediateLeft', c, d),
    ];
  if (variant === 1)
    return [clue('immediateLeft', a, b), clue('immediateLeft', c, d), clue('leftOf', b, c)];
  return [
    clue('position', c, null, 2),
    clue('leftOf', a, b),
    clue('immediateLeft', b, c),
    clue('immediateLeft', c, d),
  ];
}

export function generateRounds(seed) {
  const random = rng(`${seed}:garden-seating:v1`);
  const rounds = [];
  for (let index = 0; index < GARDEN_SEATING.rounds; index++) {
    let target = shuffle(
      GUESTS.map(({ id }) => id),
      random,
    );
    while (rounds.some((round) => round.target.join() === target.join()))
      target = shuffle(target, random);
    let start = shuffle(target, random);
    while (minimumSwaps(start, target) < 2) start = shuffle(target, random);
    const clues = cluesFor(target, index);
    rounds.push({ target, start, clues, palette: Math.floor(random() * 4) });
  }
  return rounds;
}

export function seatPoint(index) {
  return { x: GARDEN_SEATING.seatXs[index], y: GARDEN_SEATING.seatY };
}
