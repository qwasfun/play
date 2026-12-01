import { label, roundRect } from '@playground/game-sdk';
import { FROG_CROSSING, generateCrossings, padX } from './course.js';

export { FROG_CROSSING, generateCrossings, padX } from './course.js';

const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));
const validDirection = (direction) => ['left', 'right', 'up', 'down'].includes(direction);

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const course = generateCrossings(seed);
  let crossingIndex = 0;
  let crossings = 0;
  let score = 0;
  let hops = 0;
  let splashes = 0;
  let elapsed = 0;
  let roundTime = 0;
  let row = 0;
  let x = 300;
  let onPad = null;
  let cooldown = 0;
  let phase = 'play';
  let phaseLeft = 0;
  let finished = false;
  let won = false;
  let message = '看准第一道水流的荷叶，向上轻轻一跳';

  const config = () => course[Math.min(crossingIndex, course.length - 1)];
  const padPosition = (lane, pad) => padX(config(), lane, pad, roundTime);

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    onPad = null;
    message = success
      ? '三次都稳稳抵岸，小蛙把溪边的花香带回来啦！'
      : '小蛙先在岸边歇一歇，下次再看准荷叶出发';
    onFinish({ score, elapsed, won, crossings, hops, splashes });
  }

  function resetToBank(nextMessage) {
    row = 0;
    x = 300;
    onPad = null;
    cooldown = 0;
    message = nextMessage;
  }

  function startCrossing() {
    crossingIndex = crossings;
    roundTime = 0;
    phase = 'play';
    resetToBank(`第 ${crossingIndex + 1} 次渡溪，荷叶从新的方向漂来啦`);
  }

  function splash() {
    splashes++;
    sound('hit');
    if (splashes >= FROG_CROSSING.maxSplashes) {
      finish(false);
      return;
    }
    roundTime = 0;
    resetToBank(`扑通！还有 ${FROG_CROSSING.maxSplashes - splashes} 次机会，回到岸边再试试`);
    cooldown = 0.35;
  }

  function findPad(lane, targetX) {
    let best = null;
    for (let pad = 0; pad < FROG_CROSSING.padCount; pad++) {
      const center = padPosition(lane, pad);
      const distance = Math.abs(center - targetX);
      if (distance <= FROG_CROSSING.padHalf && (!best || distance < best.distance))
        best = { lane, pad, center, distance };
    }
    return best;
  }

  function completeCrossing() {
    crossings++;
    score += FROG_CROSSING.crossingScore;
    sound('win');
    if (crossings === FROG_CROSSING.crossings) {
      finish(true);
      return;
    }
    phase = 'transition';
    phaseLeft = FROG_CROSSING.transition;
    onPad = null;
    message = `第 ${crossings} 次渡溪完成，下一片荷塘正缓缓漂来`;
  }

  function jump(direction) {
    if (!validDirection(direction) || finished || phase !== 'play' || cooldown > 1e-9) return false;
    hops++;
    let nextRow = row;
    let nextX = x;
    if (direction === 'up') nextRow++;
    if (direction === 'down') nextRow--;
    if (direction === 'left') nextX -= 80;
    if (direction === 'right') nextX += 80;
    nextRow = clamp(nextRow, 0, FROG_CROSSING.lanes + 1);
    nextX = clamp(nextX, 60, 540);
    cooldown = FROG_CROSSING.jumpCooldown;

    if (nextRow === FROG_CROSSING.lanes + 1) {
      row = nextRow;
      x = nextX;
      onPad = null;
      completeCrossing();
      return true;
    }
    if (nextRow === 0) {
      row = 0;
      x = nextX;
      onPad = null;
      sound('tap');
      message = '岸边很稳，选好位置再向荷叶出发';
      return true;
    }
    const landing = findPad(nextRow - 1, nextX);
    if (!landing) {
      splash();
      return false;
    }
    row = nextRow;
    x = landing.center;
    onPad = { lane: landing.lane, pad: landing.pad };
    sound('tap');
    message =
      row === FROG_CROSSING.lanes
        ? '最后一片荷叶啦，再向上就是花岸'
        : `踩稳第 ${row} 道荷叶，看看下一道水流`;
    return true;
  }

  function directionAt(point) {
    if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y) || point.y < 390) return null;
    if (point.x < 215) return 'left';
    if (point.x < 300) return 'up';
    if (point.x < 385) return 'down';
    return 'right';
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, FROG_CROSSING.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        if (phase === 'transition') {
          const step = Math.min(remaining, phaseLeft);
          phaseLeft -= step;
          elapsed += step;
          remaining -= step;
          cooldown = Math.max(0, cooldown - step);
          if (phaseLeft <= 1e-9) startCrossing();
          continue;
        }
        elapsed += remaining;
        roundTime += remaining;
        cooldown = Math.max(0, cooldown - remaining);
        remaining = 0;
        if (onPad) x = padPosition(onPad.lane, onPad.pad);
      }
      if (!finished && elapsed >= FROG_CROSSING.limit - 1e-9) finish(false);
    },
    input(type, payload = {}) {
      if (type === 'primary-cancel') return;
      if (type === 'primary-down') {
        const direction = directionAt(payload);
        if (direction) jump(direction);
      }
      if (type === 'key-down' && !payload.repeat) {
        const key = String(payload.key).toLowerCase();
        const direction =
          key === 'arrowleft' || key === 'a'
            ? 'left'
            : key === 'arrowright' || key === 'd'
              ? 'right'
              : key === 'arrowup' || key === 'w'
                ? 'up'
                : key === 'arrowdown' || key === 's'
                  ? 'down'
                  : null;
        if (direction) jump(direction);
      }
    },
    getState() {
      return {
        course: course.map((crossing) => ({ lanes: crossing.lanes.map((lane) => ({ ...lane })) })),
        crossingIndex,
        crossings,
        score,
        hops,
        splashes,
        elapsed,
        roundTime,
        row,
        x,
        onPad: onPad ? { ...onPad } : null,
        cooldown,
        phase,
        finished,
        won,
        extra: `${crossings} / ${FROG_CROSSING.crossings} 次 · 落水 ${splashes} / ${FROG_CROSSING.maxSplashes}`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f4eadb';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '小蛙渡溪', 110, 27, 25);
      label(ctx, `${score} 分 · 第 ${Math.min(crossingIndex + 1, 3)} 次`, 486, 27, 15, '#655f57');
      roundRect(ctx, 36, 44, 528, 318, 28, '#9ccbd0', '#759e96');
      drawBanks(ctx);
      for (let lane = 0; lane < FROG_CROSSING.lanes; lane++) drawLane(ctx, lane);
      drawFrog(ctx, x, FROG_CROSSING.rowYs[row]);
      roundRect(ctx, 44, 366, 512, 25, 12, '#fff9e9');
      label(ctx, message, 300, 379, 12, '#655e55');
      drawControls(ctx);
    },
    destroy() {
      finished = true;
      onPad = null;
    },
  };

  function drawBanks(ctx) {
    ctx.fillStyle = '#a9c394';
    ctx.fillRect(42, 44, 516, 25);
    ctx.fillRect(42, 316, 516, 40);
    ctx.fillStyle = '#efc66d';
    for (const flowerX of [86, 154, 448, 516]) {
      ctx.beginPath();
      ctx.arc(flowerX, 54, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    label(ctx, '花岸', 300, 57, 12, '#5f7655');
    label(ctx, '出发岸', 300, 347, 12, '#5f7655');
  }

  function drawLane(ctx, lane) {
    const y = FROG_CROSSING.rowYs[lane + 1];
    ctx.strokeStyle = 'rgba(255,255,255,.32)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 14]);
    ctx.beginPath();
    ctx.moveTo(50, y);
    ctx.lineTo(550, y);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let pad = 0; pad < FROG_CROSSING.padCount; pad++) {
      const center = padPosition(lane, pad);
      ctx.fillStyle = '#78a66f';
      ctx.beginPath();
      ctx.ellipse(center, y, FROG_CROSSING.padHalf, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e9c56f';
      ctx.beginPath();
      ctx.arc(center + 18, y - 5, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFrog(ctx, frogX, frogY) {
    ctx.fillStyle = '#6fa86c';
    ctx.beginPath();
    ctx.ellipse(frogX, frogY - 9, 20, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const dx of [-9, 9]) {
      ctx.beginPath();
      ctx.arc(frogX + dx, frogY - 23, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#263d35';
      ctx.beginPath();
      ctx.arc(frogX + dx, frogY - 24, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6fa86c';
    }
    ctx.strokeStyle = '#fff8e6';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(frogX, frogY - 10, 7, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }

  function drawControls(ctx) {
    const controls = [
      ['←', 160],
      ['↑', 258],
      ['↓', 342],
      ['→', 440],
    ];
    for (const [arrow, center] of controls) {
      roundRect(ctx, center - 34, 406, 68, 49, 18, '#dce8d7', '#91a987');
      label(ctx, arrow, center, FROG_CROSSING.controlY, 24, '#4f6e57');
    }
    label(ctx, '点四向花瓣 · 方向键或 WASD', 300, 470, 11, '#756e65');
  }
}
