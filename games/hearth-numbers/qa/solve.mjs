export function solve(cards, target, operationCount) {
  if (cards.length === 1) return cards[0] === target ? [] : null;
  for (const [left, a] of cards.entries()) {
    for (const [right, b] of cards.entries()) {
      if (left === right) continue;
      const remaining = cards.filter((_, index) => index !== left && index !== right);
      for (const [op, value] of [a + b, a - b, a * b].slice(0, operationCount).entries()) {
        const steps = solve([...remaining, value], target, operationCount);
        if (steps) return [[left, right, op], ...steps];
      }
    }
  }
  return null;
}
