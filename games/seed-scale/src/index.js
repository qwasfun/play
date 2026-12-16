import { label, roundRect } from '@playground/game-sdk';
import { SEED_SCALE, bagAt, bagLayout, generateRounds, inRect, weighBags } from './mechanics.js';

export { SEED_SCALE, bagAt, bagLayout, generateRounds, inRect, weighBags } from './mechanics.js';

const WEIGH_BUTTON = { x: 56, y: 389, width: 230, height: 46 };
const GUESS_BUTTON = { x: 314, y: 389, width: 230, height: 46 };
const zoneKeys = { a: 'left', d: 'right', s: 'shelf' };
const resultLabels = { left: '左盘更沉', right: '右盘更沉', balanced: '两边一样重' };

const copyRound = (round) => ({ ...round });

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const rounds = generateRounds(seed);
  let completed = 0;
  let elapsed = 0;
  let score = 0;
  let zones = Array(rounds[0].count).fill('shelf');
  let selected = 0;
  let history = [];
  let weighings = 0;
  let guesses = 0;
  let mistakes = 0;
  let phase = 'play';
  let transition = 0;
  let finished = false;
  let won = false;
  let pulse = 0;
  let message = '轻点花籽袋，把同样数量分到天平两边';

  const current = () => rounds[Math.min(completed, rounds.length - 1)];
  const positions = () => bagLayout(current().count, zones);

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    message = success
      ? '三袋重花籽都找到了，花圃今天会开得格外热闹！'
      : mistakes
        ? `这袋不是更重的那一袋，已经辨出 ${completed} 轮`
        : `时间到了，已经辨出 ${completed} 袋重花籽`;
    onFinish({ score, elapsed, won, puzzles: completed, weighings, guesses, mistakes });
  }

  function loadRound() {
    zones = Array(current().count).fill('shelf');
    selected = 0;
    history = [];
    phase = 'play';
    message = `第 ${completed + 1} 轮：${current().count} 袋花籽，先安排第一次称量`;
  }

  function setZone(index, zone) {
    if (finished || phase !== 'play' || !['shelf', 'left', 'right'].includes(zone)) return false;
    if (!Number.isInteger(index) || index < 0 || index >= zones.length) return false;
    selected = index;
    zones[index] = zone;
    message =
      zone === 'left'
        ? `第 ${index + 1} 袋放到左盘`
        : zone === 'right'
          ? `第 ${index + 1} 袋放到右盘`
          : `第 ${index + 1} 袋收回架上`;
    sound('tap');
    return true;
  }

  function cycleBag(index) {
    const next = { shelf: 'left', left: 'right', right: 'shelf' }[zones[index]];
    return setZone(index, next);
  }

  function doWeigh() {
    if (finished || phase !== 'play') return false;
    if (history.length >= SEED_SCALE.weighsPerRound) {
      message = '两次称量已经用完，选中一袋后确认答案';
      return false;
    }
    const result = weighBags(current(), zones);
    if (result === 'invalid') {
      message = '左右两盘要放同样数量的花籽袋，而且不能空着';
      return false;
    }
    history.push(result);
    weighings++;
    pulse = 1;
    sound('collect');
    message = `${resultLabels[result]} · 已称 ${history.length} / ${SEED_SCALE.weighsPerRound} 次`;
    return true;
  }

  function confirmGuess() {
    if (finished || phase !== 'play') return false;
    if (history.length !== SEED_SCALE.weighsPerRound) {
      message = `还要完成 ${SEED_SCALE.weighsPerRound - history.length} 次有效称量，才能确认`;
      return false;
    }
    guesses++;
    if (selected !== current().heavy) {
      mistakes = 1;
      sound('lose');
      finish(false);
      return false;
    }
    completed++;
    score = completed * SEED_SCALE.score;
    pulse = 1;
    sound('win');
    if (completed === SEED_SCALE.rounds) {
      finish(true);
    } else {
      zones = Array(current().count).fill('shelf');
      selected = 0;
      history = [];
      phase = 'transition';
      transition = SEED_SCALE.transition;
      message = `第 ${completed} 袋辨对啦，下一轮有 ${current().count} 袋花籽`;
    }
    return true;
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, SEED_SCALE.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        const slice = Math.min(remaining, 0.05);
        remaining -= slice;
        elapsed += slice;
        pulse += (0 - pulse) * Math.min(1, slice * 5);
        if (phase === 'transition') {
          transition -= slice;
          if (transition <= 0) loadRound();
        }
        if (!finished && elapsed >= SEED_SCALE.limit - 1e-9) {
          elapsed = SEED_SCALE.limit;
          finish(false);
        }
      }
    },
    input(type, payload = {}) {
      if (finished || phase !== 'play') return;
      if (type === 'primary-down') {
        const found = bagAt(positions(), payload);
        if (found >= 0) cycleBag(found);
        else if (inRect(payload, WEIGH_BUTTON)) doWeigh();
        else if (inRect(payload, GUESS_BUTTON)) confirmGuess();
      } else if (type === 'key-down' && !payload.repeat) {
        const key = String(payload.key || '').toLowerCase();
        if (/^[1-8]$/.test(key) && Number(key) <= zones.length) {
          selected = Number(key) - 1;
          message = `选中第 ${selected + 1} 袋花籽`;
        } else if (key === 'arrowleft' || key === 'q') {
          selected = (selected + zones.length - 1) % zones.length;
        } else if (key === 'arrowright' || key === 'e') {
          selected = (selected + 1) % zones.length;
        } else if (zoneKeys[key]) {
          setZone(selected, zoneKeys[key]);
        } else if (key === ' ' || key === 'space' || key === 'spacebar') {
          doWeigh();
        } else if (key === 'enter') {
          confirmGuess();
        }
      }
    },
    getState() {
      return {
        elapsed,
        score,
        puzzles: completed,
        weighings,
        guesses,
        mistakes,
        selected,
        zones: [...zones],
        positions: positions().map((point) => ({ ...point })),
        history: [...history],
        round: copyRound(current()),
        phase,
        finished,
        won,
        extra: `${completed} / ${SEED_SCALE.rounds} 轮 · 称量 ${history.length} / ${SEED_SCALE.weighsPerRound}`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f4eee3';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '花籽辨重', 104, 31, 24);
      label(ctx, `轮次 ${completed + 1}/3 · ${current().count} 袋`, 486, 31, 14, '#5f6a5c');
      const garden = ctx.createLinearGradient(0, 50, 0, 370);
      garden.addColorStop(0, '#e8ead0');
      garden.addColorStop(1, '#c7d5b8');
      roundRect(ctx, 22, 52, 556, 316, 32, garden, '#9baa8d');
      drawShelf(ctx);
      drawScale(ctx);
      drawBags(ctx);
      roundRect(
        ctx,
        WEIGH_BUTTON.x,
        WEIGH_BUTTON.y,
        WEIGH_BUTTON.width,
        WEIGH_BUTTON.height,
        20,
        '#f4cf7c',
      );
      roundRect(
        ctx,
        GUESS_BUTTON.x,
        GUESS_BUTTON.y,
        GUESS_BUTTON.width,
        GUESS_BUTTON.height,
        20,
        '#d98578',
      );
      label(ctx, `称一称 ${history.length}/${SEED_SCALE.weighsPerRound}`, 171, 407, 15, '#5c5144');
      label(ctx, `确认第 ${selected + 1} 袋`, 429, 407, 15, '#fff9e9');
      label(ctx, message, 300, 456, 11, '#5b655c');
    },
    destroy() {
      finished = true;
    },
  };

  function drawShelf(ctx) {
    ctx.strokeStyle = '#a68664';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(48, 143);
    ctx.lineTo(552, 143);
    ctx.stroke();
  }

  function drawScale(ctx) {
    const last = history.at(-1);
    const tilt = last === 'left' ? -7 : last === 'right' ? 7 : 0;
    ctx.save();
    ctx.translate(300, 226);
    ctx.rotate((tilt * Math.PI) / 180);
    ctx.strokeStyle = '#866f57';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-176, 0);
    ctx.lineTo(176, 0);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = '#687762';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(300, 187);
    ctx.lineTo(300, 329);
    ctx.moveTo(253, 330);
    ctx.lineTo(347, 330);
    ctx.stroke();
    ctx.fillStyle = '#f0d486';
    ctx.beginPath();
    ctx.moveTo(92, 285);
    ctx.lineTo(244, 285);
    ctx.lineTo(218, 319);
    ctx.lineTo(118, 319);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(356, 285);
    ctx.lineTo(508, 285);
    ctx.lineTo(482, 319);
    ctx.lineTo(382, 319);
    ctx.closePath();
    ctx.fill();
    if (last) label(ctx, resultLabels[last], 300, 354, 12, '#5c6258');
  }

  function drawBags(ctx) {
    positions().forEach((point, index) => {
      ctx.save();
      ctx.shadowColor = index === selected ? '#fff3ae' : 'rgba(85,79,62,.2)';
      ctx.shadowBlur = index === selected ? 15 + pulse * 10 : 5;
      ctx.fillStyle = ['#d98779', '#ddb36f', '#91b39b', '#9ba9c1'][index % 4];
      ctx.beginPath();
      ctx.moveTo(point.x - 20, point.y - 12);
      ctx.quadraticCurveTo(point.x - 28, point.y + 18, point.x, point.y + 23);
      ctx.quadraticCurveTo(point.x + 28, point.y + 18, point.x + 20, point.y - 12);
      ctx.quadraticCurveTo(point.x, point.y - 25, point.x - 20, point.y - 12);
      ctx.fill();
      ctx.strokeStyle = index === selected ? '#fff6c9' : '#f8f1da';
      ctx.lineWidth = index === selected ? 5 : 3;
      ctx.stroke();
      ctx.fillStyle = '#fff0b2';
      for (const offset of [-8, 0, 8]) {
        ctx.beginPath();
        ctx.arc(point.x + offset, point.y + 4 + Math.abs(offset) / 3, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      label(ctx, String(index + 1), point.x, point.y - 4, 12, '#4f594f');
      ctx.restore();
    });
  }
}
