import { label, roundRect } from '@playground/game-sdk';
import { BEE_FLUTTER, generateGates, isInsideGate } from './course.js';

export { BEE_FLUTTER, generateGates, isInsideGate } from './course.js';

const flapKeys = new Set([' ', 'Enter', 'ArrowUp', 'w']);
const validPoint = (point) =>
  Number.isFinite(point?.x) &&
  Number.isFinite(point?.y) &&
  point.x >= 0 &&
  point.x <= 600 &&
  point.y >= 0 &&
  point.y <= 480;

const palettes = [
  ['#d98f74', '#f0c96b'],
  ['#879f83', '#e3a58b'],
  ['#9b8fae', '#efc66d'],
  ['#7fa7a0', '#d99075'],
];

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const course = generateGates(seed);
  let elapsed = 0;
  let score = 0;
  let gates = 0;
  let lives = BEE_FLUTTER.lives;
  let flaps = 0;
  let crashes = 0;
  let beeY = 240;
  let velocity = 0;
  let gateX = BEE_FLUTTER.gateStart;
  let armed = false;
  let phase = 'flight';
  let transition = 0;
  let pulse = 0;
  let finished = false;
  let won = false;
  let message = '看准第一道花门，轻点让小蜂振翅';

  const gate = () => course[Math.min(gates, course.length - 1)];

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    message = success
      ? '十二道花篱都穿过啦，花香一路陪小蜂回家！'
      : '小蜂先在叶片上歇一歇，下次再顺着花香出发';
    onFinish({ score, elapsed, won, gates, lives, flaps, crashes });
  }

  function loadGate() {
    phase = 'flight';
    gateX = BEE_FLUTTER.gateStart;
    beeY = 240;
    velocity = 0;
    armed = false;
    message = `第 ${gates + 1} 道花门来了，留意缺口的高度`;
  }

  function crash(reason) {
    if (phase !== 'flight' || finished) return;
    crashes++;
    lives--;
    pulse = -1;
    sound('hit');
    message = reason;
    if (lives === 0) {
      finish(false);
      return;
    }
    phase = 'rest';
    transition = BEE_FLUTTER.resetTime;
  }

  function collect() {
    gates++;
    score = gates * BEE_FLUTTER.score;
    pulse = 1;
    sound('collect');
    if (gates === BEE_FLUTTER.total) {
      sound('win');
      finish(true);
      return;
    }
    phase = 'rest';
    transition = BEE_FLUTTER.transition;
    message = `穿过第 ${gates} 道花门，下一簇藤蔓正在展开`;
  }

  function flap() {
    if (finished || phase !== 'flight') return false;
    armed = true;
    velocity = BEE_FLUTTER.flapSpeed;
    flaps++;
    pulse = Math.max(0.35, pulse);
    sound('tap');
    message = '振翅啦，松一松就会顺着花香落下';
    return true;
  }

  function flightHint() {
    const target = gate().center;
    if (beeY > target + 18) return '花门在上方，轻点振翅往上飞';
    if (beeY < target - 38) return '飞得有点高，先别振翅，顺着花香落一点';
    return '高度刚刚好，稳稳穿过去';
  }

  function stepFlight(dt) {
    if (!armed) {
      message = '轻点振翅开始，第一下会托起小蜂';
      return;
    }
    velocity = Math.min(245, velocity + BEE_FLUTTER.gravity * dt);
    beeY += velocity * dt;
    gateX -= gate().speed * dt;
    if (beeY - BEE_FLUTTER.beeRadius <= BEE_FLUTTER.ceiling) {
      crash('飞得太高碰到藤叶啦，回到这道花门再试一次');
      return;
    }
    if (beeY + BEE_FLUTTER.beeRadius >= BEE_FLUTTER.floor) {
      crash('落得太低碰到花丛啦，回到这道花门再试一次');
      return;
    }
    const reach = BEE_FLUTTER.gateWidth / 2 + BEE_FLUTTER.beeRadius;
    if (Math.abs(gateX - BEE_FLUTTER.beeX) <= reach && !isInsideGate(beeY, gate())) {
      crash('擦到花篱啦，找准缺口中央再穿过去');
      return;
    }
    if (gateX + BEE_FLUTTER.gateWidth / 2 < BEE_FLUTTER.beeX - BEE_FLUTTER.beeRadius) {
      collect();
      return;
    }
    message = flightHint();
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, BEE_FLUTTER.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        const step = Math.min(remaining, 0.016);
        remaining -= step;
        elapsed += step;
        pulse += (0 - pulse) * Math.min(1, step * 5);
        if (phase === 'flight') stepFlight(step);
        else {
          transition -= step;
          if (transition <= 0) loadGate();
        }
        if (!finished && elapsed >= BEE_FLUTTER.limit - 1e-9) finish(false);
      }
    },
    input(type, payload = {}) {
      if (finished) return;
      if (type === 'primary-down' && validPoint(payload)) flap();
      if (type === 'key-down' && !payload.repeat) {
        const key = payload.key === 'W' ? 'w' : payload.key;
        if (flapKeys.has(key)) flap();
      }
    },
    getState() {
      return {
        elapsed,
        score,
        gates,
        lives,
        flaps,
        crashes,
        beeY,
        velocity,
        gateX,
        armed,
        gate: { ...gate() },
        course: course.map((entry) => ({ ...entry })),
        phase,
        finished,
        won,
        extra: `${gates} / ${BEE_FLUTTER.total} 门 · 护叶 ${lives} · 振翅 ${flaps} 次`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f4ecdd';
      ctx.fillRect(0, 0, 600, 480);
      const sky = ctx.createLinearGradient(0, 60, 0, 430);
      sky.addColorStop(0, '#eaf0df');
      sky.addColorStop(1, '#b8d0b5');
      roundRect(ctx, 24, 66, 552, 360, 34, sky, '#8eaa8c');
      label(ctx, '小蜂穿篱', 104, 32, 24);
      label(ctx, `花门 ${gates}/12 · 护叶 ${lives}`, 478, 32, 15, '#5d6d5e');
      drawGarden(ctx);
      drawGate(ctx);
      drawBee(ctx);
      roundRect(ctx, 63, 438, 474, 26, 13, '#fff8e7');
      label(ctx, message, 300, 451, 12, '#625e56');
      label(ctx, '轻点画布 / 空格、回车、↑ 或 W 振翅', 300, 474, 10, '#756f65');
    },
    destroy() {
      finished = true;
    },
  };

  function drawGarden(ctx) {
    ctx.fillStyle = '#94b896';
    ctx.beginPath();
    ctx.moveTo(24, 382);
    for (let x = 24; x <= 576; x += 46)
      ctx.quadraticCurveTo(x + 23, 350 + Math.sin(x * 0.05) * 7, x + 46, 382);
    ctx.lineTo(576, 426);
    ctx.lineTo(24, 426);
    ctx.closePath();
    ctx.fill();
    for (let index = 0; index < 7; index++) {
      const x = 58 + index * 82;
      const y = 395 + Math.sin(index * 1.7) * 9;
      ctx.fillStyle = index % 2 ? '#e3a18b' : '#efca70';
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGate(ctx) {
    if (finished) return;
    const current = gate();
    const [flower, center] = palettes[current.palette];
    const top = current.center - current.gap / 2;
    const bottom = current.center + current.gap / 2;
    ctx.save();
    ctx.strokeStyle = '#62856a';
    ctx.lineWidth = BEE_FLUTTER.gateWidth;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gateX, 76);
    ctx.lineTo(gateX, top);
    ctx.moveTo(gateX, bottom);
    ctx.lineTo(gateX, 410);
    ctx.stroke();
    ctx.strokeStyle = '#a8c39e';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(gateX, 76);
    ctx.lineTo(gateX, top);
    ctx.moveTo(gateX, bottom);
    ctx.lineTo(gateX, 410);
    ctx.stroke();
    for (const y of [top - 5, bottom + 5]) {
      ctx.save();
      ctx.translate(gateX, y);
      ctx.fillStyle = flower;
      for (let petal = 0; petal < 6; petal++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.ellipse(15, 0, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = center;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(239, 199, 109, 0.72)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(gateX - 25, current.center);
    ctx.lineTo(gateX + 25, current.center);
    ctx.stroke();
    ctx.restore();
  }

  function drawBee(ctx) {
    ctx.save();
    ctx.translate(BEE_FLUTTER.beeX, beeY);
    ctx.rotate(Math.max(-0.35, Math.min(0.4, velocity / 520)));
    const wing = 10 + Math.abs(Math.sin(elapsed * 19)) * 9;
    ctx.fillStyle = 'rgba(231, 243, 235, 0.9)';
    ctx.strokeStyle = '#78978b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-10, -wing, 20, 9, -0.45, 0, Math.PI * 2);
    ctx.ellipse(12, -wing, 20, 9, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pulse < 0 ? '#cf7f70' : '#e9b957';
    ctx.strokeStyle = '#6f5c48';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 27, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#6f5c48';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-9, -14);
    ctx.lineTo(-9, 14);
    ctx.moveTo(8, -14);
    ctx.lineTo(8, 14);
    ctx.stroke();
    ctx.fillStyle = '#6f5c48';
    ctx.beginPath();
    ctx.arc(24, -1, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8e7';
    ctx.beginPath();
    ctx.arc(28, -5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
