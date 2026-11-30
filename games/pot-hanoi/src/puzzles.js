export const POT_HANOI = {
  rounds: 3,
  diskCounts: [3, 4, 4],
  roundScore: 400,
  limit: 150,
  transition: 0.65,
  pegXs: [150, 300, 450],
  pegY: 366,
};

function hashSeed(seed) {
  let value = 2166136261;
  for (const character of String(seed)) {
    value ^= character.codePointAt(0);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

export function generateRounds(seed) {
  let value = hashSeed(seed) || 1;
  return POT_HANOI.diskCounts.map((disks, index) => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    const start = (value + index) % 3;
    const target = (start + 1 + ((value >>> 8) & 1)) % 3;
    return { disks, start, target, spare: 3 - start - target };
  });
}

export function solveRound({ disks, start, target, spare }) {
  const moves = [];
  function move(count, from, to, via) {
    if (!count) return;
    move(count - 1, from, via, to);
    moves.push([from, to]);
    move(count - 1, via, to, from);
  }
  move(disks, start, target, spare);
  return moves;
}

export const minimumMoves = () =>
  POT_HANOI.diskCounts.reduce((sum, count) => sum + 2 ** count - 1, 0);
