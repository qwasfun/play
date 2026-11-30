import { label, roundRect } from '@playground/game-sdk';
import { generateRounds, POT_HANOI } from './puzzles.js';

export { generateRounds, minimumMoves, POT_HANOI, solveRound } from './puzzles.js';

const validPeg = (peg) => Number.isInteger(peg) && peg >= 0 && peg < 3;

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const roundsData = generateRounds(seed);
  let roundIndex = 0;
  let rounds = 0;
  let score = 0;
  let moves = 0;
  let elapsed = 0;
  let cursor = roundsData[0].start;
  let selected = null;
  let stacks = createStacks(roundsData[0]);
  let history = [];
  let phase = 'play';
  let transition = 0;
  let finished = false;
  let won = false;
  let message = '先选有花盆的花架，再选要放下的花架';

  const round = () => roundsData[Math.min(roundIndex, roundsData.length - 1)];

  function createStacks(config) {
    const next = [[], [], []];
    next[config.start] = Array.from({ length: config.disks }, (_, index) => config.disks - index);
    return next;
  }

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    selected = null;
    message = success
      ? '三座花园都整理好啦，花盆从大到小稳稳排成一列！'
      : '暮色落上花架啦，记住小盆在上，下次继续慢慢搬';
    onFinish({ score, elapsed, won, rounds, moves });
  }

  function completeRound() {
    rounds++;
    score += POT_HANOI.roundScore;
    sound('win');
    if (rounds === POT_HANOI.rounds) {
      finish(true);
      return;
    }
    phase = 'transition';
    transition = POT_HANOI.transition;
    selected = null;
    message = `第 ${rounds} 座花园整理好啦，下一组花盆正在送来`;
  }

  function choose(peg) {
    if (!validPeg(peg) || phase !== 'play' || finished) return false;
    cursor = peg;
    if (selected === null) {
      if (!stacks[peg].length) {
        message = '这座花架是空的，换一座有花盆的花架';
        return false;
      }
      selected = peg;
      sound('tap');
      message = '花盆拿起来啦，选一座空架或更大的花盆放下';
      return true;
    }
    if (selected === peg) {
      selected = null;
      message = '已把花盆放回原处，可以重新选择';
      return false;
    }
    const disk = stacks[selected].at(-1);
    const top = stacks[peg].at(-1);
    if (top !== undefined && top < disk) {
      message = '大花盆不能压在小花盆上，换一座花架吧';
      sound('hit');
      return false;
    }
    history.push({ from: selected, to: peg, disk });
    stacks[selected].pop();
    stacks[peg].push(disk);
    moves++;
    selected = null;
    sound('tap');
    message = `第 ${moves} 次搬动稳稳落下，继续保持大小次序`;
    if (stacks[round().target].length === round().disks) completeRound();
    return true;
  }

  function undo() {
    if (phase !== 'play' || selected !== null || !history.length) {
      message = selected !== null ? '先把手里的花盆放下，再撤销上一步' : '现在还没有可以撤销的搬动';
      return false;
    }
    const last = history.pop();
    stacks[last.to].pop();
    stacks[last.from].push(last.disk);
    cursor = last.from;
    sound('tap');
    message = '上一步已撤销，搬动次数仍会如实记录';
    return true;
  }

  function pegAt(point) {
    if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) return null;
    if (point.x < 70 || point.x > 530 || point.y < 88 || point.y > 410) return null;
    return Math.max(0, Math.min(2, Math.floor((point.x - 75) / 150)));
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, POT_HANOI.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        if (phase === 'transition') {
          const step = Math.min(remaining, transition);
          transition -= step;
          elapsed += step;
          remaining -= step;
          if (transition <= 1e-9) {
            roundIndex = rounds;
            stacks = createStacks(round());
            cursor = round().start;
            history = [];
            phase = 'play';
            message = `第 ${roundIndex + 1} 座花园：把花盆搬到发光花环下`;
          }
          continue;
        }
        elapsed += remaining;
        remaining = 0;
      }
      if (!finished && elapsed >= POT_HANOI.limit - 1e-9) finish(false);
    },
    input(type, payload = {}) {
      if (type === 'primary-cancel') return;
      if (type === 'primary-down') {
        const peg = pegAt(payload);
        if (peg !== null) choose(peg);
      }
      if (type === 'undo') undo();
      if (type === 'key-down' && !payload.repeat && !finished && phase === 'play') {
        const key = String(payload.key).toLowerCase();
        if (key === 'arrowleft' || key === 'a') cursor = Math.max(0, cursor - 1);
        if (key === 'arrowright' || key === 'd') cursor = Math.min(2, cursor + 1);
        if (key === ' ' || key === 'space' || key === 'spacebar' || key === 'enter') choose(cursor);
        if (key === 'z' || key === 'backspace' || key === 'delete') undo();
      }
    },
    getState() {
      return {
        elapsed,
        score,
        moves,
        rounds,
        roundIndex,
        round: { ...round() },
        stacks: stacks.map((stack) => [...stack]),
        cursor,
        selected,
        history: history.map((move) => ({ ...move })),
        phase,
        finished,
        won,
        extra: `${rounds} / ${POT_HANOI.rounds} 座 · 搬动 ${moves} 次`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f4eadb';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '花盆搬家', 105, 28, 25);
      label(ctx, `${score} 分 · 第 ${Math.min(roundIndex + 1, 3)} 座`, 485, 28, 15, '#6b655c');
      roundRect(ctx, 42, 48, 516, 368, 30, '#dce7d7', '#92aa88');
      drawGarden(ctx);
      roundRect(ctx, 52, 430, 496, 25, 12, '#fff9e9');
      label(ctx, message, 300, 443, 12, '#655f57');
      label(ctx, '点来源再点目标 · 方向键选择 · 空格确认 · Z 撤销', 300, 472, 11, '#756e65');
    },
    destroy() {
      finished = true;
      selected = null;
      history = [];
    },
  };

  function drawGarden(ctx) {
    for (let peg = 0; peg < 3; peg++) {
      const x = POT_HANOI.pegXs[peg];
      if (peg === round().target) {
        ctx.strokeStyle = '#e4b95e';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(x, 105, 29, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = '#876f53';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, 126);
      ctx.lineTo(x, POT_HANOI.pegY);
      ctx.moveTo(x - 70, POT_HANOI.pegY);
      ctx.lineTo(x + 70, POT_HANOI.pegY);
      ctx.stroke();
      stacks[peg].forEach((disk, index) => {
        const width = 58 + disk * 22;
        const y = POT_HANOI.pegY - 36 - index * 39;
        const lifted = selected === peg && index === stacks[peg].length - 1 ? -18 : 0;
        roundRect(
          ctx,
          x - width / 2,
          y + lifted,
          width,
          31,
          12,
          ['#9fc5a4', '#edc77e', '#e7a791', '#c7b5d7'][disk - 1],
          '#816c58',
        );
        label(ctx, '✿', x, y + lifted + 16, 14, '#fff9e9');
      });
      ctx.strokeStyle = peg === cursor ? '#57765d' : 'rgba(87,118,93,.18)';
      ctx.lineWidth = peg === cursor ? 5 : 2;
      ctx.strokeRect(x - 73, 80, 146, 310);
      label(
        ctx,
        peg === round().start ? '起点' : peg === round().target ? '花环' : '空架',
        x,
        402,
        12,
        '#655f57',
      );
    }
  }
}
