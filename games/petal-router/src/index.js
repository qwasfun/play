import { label, roundRect } from '@playground/game-sdk';
import { PETAL_ROUTER, generateCourse, petalX } from './course.js';

export { PETAL_ROUTER, generateCourse, petalX, travelDuration } from './course.js';

const leftKeys = new Set(['ArrowLeft', 'a']);
const rightKeys = new Set(['ArrowRight', 'd']);
const toggleKeys = new Set([' ', 'Enter']);
const colors = ['#da8f77', '#7b9eaa'];
const validPoint = (point) =>
  Number.isFinite(point?.x) &&
  Number.isFinite(point?.y) &&
  point.x >= 0 &&
  point.x <= 600 &&
  point.y >= 0 &&
  point.y <= 480;

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const course = generateCourse(seed);
  let elapsed = 0;
  let score = 0;
  let routed = 0;
  let attempts = 0;
  let lives = PETAL_ROUTER.lives;
  let turns = 0;
  let direction = 0;
  let petalY = PETAL_ROUTER.startY;
  let phase = 'fall';
  let transition = 0;
  let finished = false;
  let won = false;
  let pulse = 0;
  let message = '看清花瓣颜色，轻点同色花篮拨动叶门';

  const entry = () => course[Math.min(attempts, course.length - 1)];

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    direction = 0;
    message = success
      ? '十六片花瓣都找到同色花篮啦，花香在两边轻轻堆满！'
      : '花瓣先在叶门旁歇一歇，下次再慢慢看清颜色';
    onFinish({ score, elapsed, won, routed, attempts, lives });
  }

  function loadPetal() {
    phase = 'fall';
    direction = 0;
    petalY = PETAL_ROUTER.startY;
    const colorName = entry().side === 0 ? '珊瑚' : '晨露';
    message = `第 ${attempts + 1} 片是${colorName}色，拨向${entry().side === 0 ? '左' : '右'}花篮`;
  }

  function settle(success) {
    if (phase !== 'fall' || finished) return;
    attempts++;
    if (success) {
      routed++;
      score = routed * PETAL_ROUTER.score;
      pulse = 1;
      sound('collect');
      message = `第 ${routed} 片稳稳落进同色花篮`;
    } else {
      lives--;
      pulse = -1;
      sound('hit');
      message = direction === 0 ? '叶门还没拨动，花瓣落在分岔口啦' : '叶门拨反啦，要送进同色花篮';
    }
    if (routed === PETAL_ROUTER.rounds) {
      sound('win');
      finish(true);
      return;
    }
    if (lives === 0 || attempts === PETAL_ROUTER.rounds) {
      finish(false);
      return;
    }
    phase = 'transition';
    transition = PETAL_ROUTER.transition;
  }

  function routeTo(nextDirection) {
    if (phase !== 'fall' || finished) return false;
    const next = Math.sign(nextDirection);
    if (!next) return false;
    if (direction !== next) turns++;
    direction = next;
    sound('tap');
    message = `叶门拨向${next < 0 ? '左' : '右'}边，等花瓣落下来`;
    return true;
  }

  function step(dt) {
    pulse += (0 - pulse) * Math.min(1, dt * 6);
    if (phase === 'fall') {
      petalY += entry().speed * dt;
      if (petalY >= PETAL_ROUTER.junctionY) settle(direction === (entry().side === 0 ? -1 : 1));
      return;
    }
    if (phase === 'transition') {
      transition -= dt;
      if (transition <= 0) loadPetal();
    }
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, PETAL_ROUTER.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        const slice = Math.min(remaining, 0.016);
        remaining -= slice;
        elapsed += slice;
        step(slice);
        if (!finished && elapsed >= PETAL_ROUTER.limit - 1e-9) {
          elapsed = PETAL_ROUTER.limit;
          finish(false);
        }
      }
    },
    input(type, payload = {}) {
      if (finished) return;
      if (type === 'primary-down' && validPoint(payload)) routeTo(payload.x < 300 ? -1 : 1);
      if (type === 'key-down' && !payload.repeat) {
        const key =
          typeof payload.key === 'string' && payload.key.length === 1
            ? payload.key.toLowerCase()
            : payload.key;
        if (leftKeys.has(key)) routeTo(-1);
        else if (rightKeys.has(key)) routeTo(1);
        else if (toggleKeys.has(key)) routeTo(direction <= 0 ? 1 : -1);
      }
    },
    getState() {
      return {
        elapsed,
        score,
        routed,
        attempts,
        lives,
        turns,
        direction,
        petalY,
        phase,
        entry: { ...entry() },
        course: course.map((item) => ({ ...item })),
        finished,
        won,
        extra: `${routed} / ${PETAL_ROUTER.rounds} 片 · 护叶 ${lives} · 导流 ${turns} 次`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f5eee2';
      ctx.fillRect(0, 0, 600, 480);
      const garden = ctx.createLinearGradient(0, 58, 0, 430);
      garden.addColorStop(0, '#edf3e2');
      garden.addColorStop(1, '#bfd2b4');
      roundRect(ctx, 24, 62, 552, 364, 34, garden, '#88a785');
      label(ctx, '花瓣分流', 104, 31, 24);
      label(ctx, `花瓣 ${routed}/${PETAL_ROUTER.rounds} · 护叶 ${lives}`, 476, 31, 15, '#5e6c5e');
      drawPaths(ctx);
      drawBaskets(ctx);
      drawGate(ctx);
      drawPetal(ctx);
      roundRect(ctx, 62, 436, 476, 27, 13, '#fff9eb');
      label(ctx, message, 300, 450, 12, '#625e56');
      label(ctx, '轻点左/右花篮 · ← → 或 A、D 拨叶 · 空格或回车换向', 300, 474, 10, '#756f65');
    },
    destroy() {
      finished = true;
    },
  };

  function drawPaths(ctx) {
    ctx.save();
    ctx.strokeStyle = '#99ae8d';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(300, 76);
    ctx.lineTo(300, PETAL_ROUTER.junctionY);
    ctx.lineTo(PETAL_ROUTER.basketX[0], 388);
    ctx.moveTo(300, PETAL_ROUTER.junctionY);
    ctx.lineTo(PETAL_ROUTER.basketX[1], 388);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.44)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  function drawBaskets(ctx) {
    for (let side = 0; side < 2; side++) {
      const x = PETAL_ROUTER.basketX[side];
      ctx.save();
      ctx.translate(x, 382);
      ctx.fillStyle = colors[side];
      ctx.globalAlpha = direction === (side === 0 ? -1 : 1) ? 1 : 0.76;
      ctx.beginPath();
      ctx.ellipse(0, 0, 67, 25, 0, 0, Math.PI * 2);
      ctx.fill();
      roundRect(ctx, -58, -5, 116, 47, 14, side === 0 ? '#d8a18d' : '#93b2b9', '#6f866f');
      ctx.strokeStyle = '#f7e8ce';
      ctx.lineWidth = 5;
      for (const offset of [-32, 0, 32]) {
        ctx.beginPath();
        ctx.moveTo(offset, 2);
        ctx.lineTo(offset * 0.75, 35);
        ctx.stroke();
      }
      label(ctx, side === 0 ? '珊瑚篮' : '晨露篮', 0, 24, 13, '#fffaf0');
      ctx.restore();
    }
  }

  function drawGate(ctx) {
    const targetX = direction < 0 ? 242 : direction > 0 ? 358 : 300;
    ctx.save();
    ctx.strokeStyle = pulse < 0 ? '#c87468' : '#5f8266';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(300, PETAL_ROUTER.junctionY + 4);
    ctx.lineTo(targetX, PETAL_ROUTER.junctionY + 31);
    ctx.stroke();
    ctx.fillStyle = '#edc66f';
    ctx.beginPath();
    ctx.arc(300, PETAL_ROUTER.junctionY + 4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPetal(ctx) {
    if (phase !== 'fall' || finished) return;
    const current = entry();
    const x = petalX(current, petalY);
    ctx.save();
    ctx.translate(x, petalY);
    ctx.rotate(current.turn * (0.25 + petalY * 0.004));
    ctx.shadowColor = 'rgba(77,91,69,.2)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = colors[current.side];
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 14, -0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7d28a';
    ctx.beginPath();
    ctx.arc(5, -2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
