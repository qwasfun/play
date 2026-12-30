import { drawTable } from './draw.js';
import { LIMIT, POINTS, REST, ROUNDS, controlAt, makePuzzles, operations } from './mechanics.js';

export function createGame({ seed = 0, onFinish = () => {}, sound = () => {} } = {}) {
  const puzzles = makePuzzles(seed);
  let tables = 0;
  let puzzle = puzzles[0];
  let cards = [...puzzle.cards];
  let elapsed = 0;
  let rest = 0;
  let selected = [];
  let lastEquation = '';
  let hint = '依次选两张签，再挑一个运算';
  let finished = false;
  const history = [];

  function finish(won) {
    finished = true;
    hint = won ? '三桌数字签都凑好啦' : `时间到，已配齐 ${tables} 桌`;
    sound(won ? 'win' : 'tap');
    onFinish({ tables, elapsed, score: tables * POINTS, won });
  }

  function choose(index) {
    if (index >= cards.length) return;
    if (selected.includes(index)) selected = selected.filter((value) => value !== index);
    else selected = [...selected.slice(0, 1), index];
    hint = ['依次选两张签', '再选一张不同的签', '选一个运算，把两张签合起来'][selected.length];
  }

  function merge(index) {
    if (index >= puzzle.operationCount) return;
    if (selected.length !== 2) {
      hint = '请先选两张不同的签';
      return;
    }
    const [left, right] = selected;
    const operation = operations[index];
    const value = operation.apply(cards[left], cards[right]);
    lastEquation = `${cards[left]} ${operation.symbol} ${cards[right]} = ${value}`;
    history.push(cards);
    cards = [...cards.filter((_, i) => i !== left && i !== right), value];
    selected = [];
    if (cards.length > 1) {
      hint = '继续合签，直到只剩一张';
    } else if (value === puzzle.target) {
      tables++;
      if (tables === ROUNDS) finish(true);
      else {
        hint = '凑齐了，准备下一桌';
        rest = REST;
        sound('collect');
      }
    } else {
      hint = '最后一张和目标不同，撤销再试';
    }
  }

  function undo() {
    const previous = history.pop();
    if (!previous) return;
    cards = previous;
    selected = [];
    lastEquation = '';
    hint = '已撤销上一次合签';
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      const step = Math.min(dt, LIMIT - elapsed);
      elapsed += step;
      if (elapsed >= LIMIT - 1e-9) {
        elapsed = LIMIT;
        finish(false);
        return;
      }
      if (!rest) return;
      rest = Math.max(0, rest - step);
      if (rest === 0) {
        puzzle = puzzles[tables];
        cards = [...puzzle.cards];
        history.length = 0;
        lastEquation = '';
        hint = '新的一桌，先看看目标数';
      }
    },
    input(type, payload = {}) {
      if (finished || rest) return;
      if (type === 'undo' || (type === 'key-down' && !payload.repeat && /^z$/i.test(payload.key))) {
        undo();
        return;
      }
      let control = 0;
      if (type === 'primary-down') control = controlAt(payload.x, payload.y);
      if (type === 'key-down' && !payload.repeat && /^[1-7]$/.test(payload.key)) {
        control = Number(payload.key);
      }
      if (control >= 1 && control <= 4) choose(control - 1);
      if (control >= 5) merge(control - 5);
    },
    getState() {
      return {
        cards: [...cards],
        selected: [...selected],
        target: puzzle.target,
        elapsed,
        tables,
        score: tables * POINTS,
        finished,
        extra: `${tables} / ${ROUNDS} 桌`,
        hint: `目标 ${puzzle.target} · 桌上 ${cards.join('、')} · ${hint}`,
      };
    },
    draw(ctx) {
      drawTable(ctx, { cards, selected, puzzle, lastEquation, hint });
    },
    destroy() {
      finished = true;
    },
  };
}
