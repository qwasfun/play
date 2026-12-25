import { label, roundRect } from '@playground/game-sdk';
import {
  BRAKE_PAD,
  CHANCES,
  LIMIT,
  POINTS,
  REST,
  START_X,
  STOPS,
  inStation,
  makeRoute,
  stoppingDistance,
} from './mechanics.js';

const brakeKeys = new Set([' ', 'enter', 'arrowdown']);

export function createGame({ seed = 0, onFinish = () => {} } = {}) {
  const route = makeRoute(seed);
  let elapsed = 0;
  let stops = 0;
  let stationIndex = 0;
  let misses = 0;
  let x = START_X;
  let speed = route[0].speed;
  let phase = 'coast';
  let rest = 0;
  let note = '';
  let finished = false;
  const station = () => route[stationIndex];
  const predicted = () => x + stoppingDistance(speed, station().grip);
  const ready = () => phase === 'coast' && inStation(predicted(), station());

  function finish(won, message) {
    finished = true;
    note = message;
    onFinish({ score: stops * POINTS, elapsed, won, stops, misses });
  }

  function settle(success, message) {
    if (success) stops++;
    else misses++;
    speed = 0;
    if (stops === STOPS) {
      finish(true, '十二份包裹都安全送达！');
    } else if (misses === CHANCES) {
      finish(false, '雪橇歇一歇，包裹已按送达站数结算');
    } else {
      phase = 'rest';
      rest = REST;
      note = message;
    }
  }

  function begin() {
    stationIndex = stops;
    phase = 'coast';
    x = START_X;
    speed = route[stops].speed;
    note = '';
  }

  function step(remaining) {
    const { center, width, grip } = station();
    if (phase === 'rest') {
      const duration = Math.min(remaining, rest);
      elapsed += duration;
      rest -= duration;
      if (rest === 0) begin();
      return duration;
    }
    if (phase === 'coast') {
      const timeToEdge = Math.max(0, (center + width / 2 - x) / speed);
      const duration = Math.min(remaining, timeToEdge);
      elapsed += duration;
      x += speed * duration;
      if (duration === timeToEdge) settle(false, '滑过站台了，再试一次');
      return duration;
    }
    const timeToStop = speed / grip;
    const duration = Math.min(remaining, timeToStop);
    elapsed += duration;
    x += speed * duration - (grip * duration * duration) / 2;
    speed -= grip * duration;
    if (duration === timeToStop) {
      const landed = inStation(x, station());
      settle(
        landed,
        landed ? '包裹送达！' : x < center ? '刹早了，再滑近一点' : '刹晚了，下次早一点',
      );
    }
    return duration;
  }

  function hint() {
    if (finished || phase === 'rest') return note;
    if (phase === 'brake') return '正在刹车，等雪橇慢慢停下';
    if (ready()) return '预计停点进入站台，现在刹车！';
    return '看虚线末端，等预计停点进入金色站台';
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, LIMIT - elapsed);
      while (remaining > 1e-9 && !finished) remaining -= step(remaining);
      if (!finished && elapsed >= LIMIT - 1e-9) {
        elapsed = LIMIT;
        finish(false, '时间到，已安全送达的包裹都计入成绩');
      }
    },
    input(type, payload = {}) {
      if (finished || phase !== 'coast') return;
      const key =
        type === 'key-down' && !payload.repeat && brakeKeys.has(String(payload.key).toLowerCase());
      const pointer =
        type === 'primary-down' &&
        payload.x >= BRAKE_PAD.left &&
        payload.x <= BRAKE_PAD.right &&
        payload.y >= BRAKE_PAD.top &&
        payload.y <= BRAKE_PAD.bottom;
      if (key || pointer) phase = 'brake';
    },
    getState() {
      return {
        score: stops * POINTS,
        elapsed,
        phase,
        x,
        speed,
        finished,
        extra: `${stops} / ${STOPS} 站 · 剩 ${CHANCES - misses} 次机会`,
        hint: hint(),
      };
    },
    draw(ctx) {
      const { ice, center, width } = station();
      const marker = predicted();
      const cue = ready();
      const active = phase === 'coast' && !finished;
      ctx.fillStyle = '#e1ece6';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '雪橇停站', 112, 45, 30, '#344e45');
      label(ctx, ice ? '薄冰 · 慢停' : '软雪 · 较快停', 466, 43, 23, '#405e54');
      roundRect(ctx, 22, 76, 556, 258, 34, '#fbf7eb');
      drawPines(ctx);
      roundRect(ctx, 32, 213, 536, 88, 24, ice ? '#c2dce4' : '#e0e8dd');
      roundRect(ctx, center - width / 2, 213, width, 88, 9, '#f1ca73');
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#906637';
      ctx.beginPath();
      ctx.moveTo(center, 186);
      ctx.lineTo(center, 216);
      ctx.stroke();
      roundRect(ctx, center - 25, 147, 50, 39, 8, '#f8e1a1', '#906637');
      label(ctx, String(stationIndex + 1), center, 167, 22, '#6d4a32');
      if (phase === 'coast' && !finished) drawForecast(ctx, x, marker, cue);
      drawSled(ctx, Math.min(533, x));
      const { left, right, top, bottom } = BRAKE_PAD;
      roundRect(
        ctx,
        left,
        top,
        right - left,
        bottom - top,
        20,
        cue ? '#f1ca73' : active ? '#386d61' : '#dce6dc',
      );
      label(
        ctx,
        active ? '刹车' : phase === 'brake' && !finished ? '制动中' : '停站',
        300,
        393,
        31,
        active && !cue ? '#fff9ea' : '#384e43',
      );
      label(ctx, hint(), 300, 453, 18, '#435d53');
    },
    destroy() {
      finished = true;
    },
  };
}

function drawForecast(ctx, x, projected, ready) {
  const marker = Math.min(558, projected);
  ctx.save();
  ctx.strokeStyle = ready ? '#755828' : '#587974';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(x, 284);
  ctx.lineTo(marker, 284);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.translate(marker, 284);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = ready ? '#755828' : '#587974';
  ctx.fillRect(-6, -6, 12, 12);
  ctx.restore();
}

function drawPines(ctx) {
  ctx.fillStyle = '#9cb9a8';
  for (const [x, height] of [
    [64, 41],
    [106, 56],
    [496, 50],
    [536, 67],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x, 193 - height);
    ctx.lineTo(x - height * 0.34, 193);
    ctx.lineTo(x + height * 0.34, 193);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSled(ctx, x) {
  ctx.save();
  ctx.translate(x, 257);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#7f5043';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-25, 13);
  ctx.lineTo(17, 13);
  ctx.quadraticCurveTo(27, 13, 30, 4);
  ctx.moveTo(-16, 13);
  ctx.lineTo(-16, 3);
  ctx.moveTo(15, 13);
  ctx.lineTo(15, 3);
  ctx.stroke();
  roundRect(ctx, -24, -1, 48, 7, 3, '#ba7458');
  roundRect(ctx, -16, -23, 23, 22, 4, '#da9e8e');
  roundRect(ctx, 7, -16, 13, 15, 3, '#d9a960');
  ctx.fillStyle = '#fff2d1';
  ctx.fillRect(-7, -23, 4, 22);
  ctx.fillRect(-16, -15, 23, 4);
  ctx.restore();
}
