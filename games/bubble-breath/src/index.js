import { label, roundRect } from '@playground/game-sdk';
import { BUBBLE_BREATH, generateCourse, inSizeBand, targetX } from './course.js';

export {
  BUBBLE_BREATH,
  flightDuration,
  generateCourse,
  inSizeBand,
  inflateDuration,
  targetX,
} from './course.js';

const breathKeys = new Set([' ', 'Enter', 'ArrowUp', 'w']);
const leftKeys = new Set(['ArrowLeft', 'a']);
const rightKeys = new Set(['ArrowRight', 'd']);
const palettes = [
  ['#d98f75', '#efc76d'],
  ['#879f83', '#e4aa7d'],
  ['#8e96ad', '#edc86f'],
  ['#76a3a2', '#db927d'],
];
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
  let bubbles = 0;
  let attempts = 0;
  let lives = BUBBLE_BREATH.lives;
  let breaths = 0;
  let steers = 0;
  let radius = BUBBLE_BREATH.startRadius;
  let bubbleX = BUBBLE_BREATH.startX;
  let bubbleY = BUBBLE_BREATH.startY;
  let steer = 0;
  let phase = 'ready';
  let transition = 0;
  let pressed = false;
  let tapMode = false;
  let activeBreath = null;
  let finished = false;
  let won = false;
  let pulse = 0;
  let message = '按住吹气，泡泡边缘落进金色大小环时松开';

  const entry = () => course[Math.min(bubbles, course.length - 1)];

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    steer = 0;
    pressed = false;
    message = success
      ? '八颗花露泡都穿过花环啦，晨风把花香送得好远！'
      : '花露泡先躲进叶窝歇一歇，下次再迎着微风出发';
    onFinish({ score, elapsed, won, bubbles, attempts, lives });
  }

  function loadBubble() {
    phase = 'ready';
    radius = BUBBLE_BREATH.startRadius;
    bubbleX = BUBBLE_BREATH.startX;
    bubbleY = BUBBLE_BREATH.startY;
    steer = 0;
    pressed = false;
    tapMode = false;
    activeBreath = null;
    message = `第 ${bubbles + 1} 颗花露泡，先对准金色大小环`;
  }

  function settle(success, reason) {
    if (phase === 'transition' || finished) return;
    attempts++;
    steer = 0;
    pressed = false;
    tapMode = false;
    activeBreath = null;
    if (success) {
      bubbles++;
      score = bubbles * BUBBLE_BREATH.score;
      pulse = 1;
      sound('collect');
      if (bubbles === BUBBLE_BREATH.rounds) {
        sound('win');
        finish(true);
        return;
      }
      message = `第 ${bubbles} 颗花露泡穿过去啦，下一朵花环亮起来了`;
    } else {
      lives--;
      pulse = -1;
      sound('hit');
      message = reason;
      if (lives === 0) {
        finish(false);
        return;
      }
    }
    phase = 'transition';
    transition = BUBBLE_BREATH.transition;
  }

  function startInflating(source) {
    if (phase !== 'ready' || finished) return false;
    phase = 'inflate';
    pressed = true;
    tapMode = false;
    activeBreath = source;
    breaths++;
    sound('tap');
    message = '花露泡正在长大，边缘进到金色环里就松开';
    return true;
  }

  function releaseBubble() {
    if (phase !== 'inflate' || finished) return false;
    pressed = false;
    tapMode = false;
    activeBreath = null;
    if (!inSizeBand(radius, entry())) {
      settle(
        false,
        radius < entry().targetRadius ? '泡泡还小了一点，再多吹一口' : '泡泡大了一点，轻轻早些松手',
      );
      return false;
    }
    phase = 'rise';
    bubbleX = BUBBLE_BREATH.startX;
    bubbleY = BUBBLE_BREATH.startY;
    pulse = 0.55;
    sound('launch');
    message = '泡泡升起来啦，轻点左右半边把它送向亮花环';
    return true;
  }

  function stopOrRelease() {
    if (phase !== 'inflate' || !pressed) return;
    pressed = false;
    activeBreath = null;
    if (radius - BUBBLE_BREATH.startRadius < 3) {
      tapMode = true;
      message = '泡泡会继续变大，再点一下就把它放飞';
    } else releaseBubble();
  }

  function steerTo(direction, nudge = false) {
    if (phase !== 'rise' || finished) return false;
    const next = Math.sign(direction);
    if (!next) return false;
    if (steer !== next || nudge) steers++;
    steer = next;
    if (nudge) bubbleX = Math.max(55, Math.min(545, bubbleX + next * BUBBLE_BREATH.tapNudge));
    message = next < 0 ? '向左借一点风，瞄准亮花环' : '向右借一点风，瞄准亮花环';
    return true;
  }

  function step(dt) {
    pulse += (0 - pulse) * Math.min(1, dt * 5);
    if (phase === 'inflate') {
      radius += BUBBLE_BREATH.inflateRate * dt;
      if (radius >= BUBBLE_BREATH.popRadius) settle(false, '噗的一声吹破啦，下一颗要记得早些松手');
      return;
    }
    if (phase === 'rise') {
      bubbleX += (steer * BUBBLE_BREATH.steerSpeed + entry().wind) * dt;
      bubbleX = Math.max(55, Math.min(545, bubbleX));
      bubbleY -= entry().riseSpeed * dt;
      if (bubbleY <= BUBBLE_BREATH.gateY) {
        const aligned = Math.abs(bubbleX - targetX(entry())) <= 34;
        settle(aligned, aligned ? '' : '泡泡从花环旁边飘过去啦，左右轻推会更稳');
      }
      return;
    }
    if (phase === 'transition') {
      transition -= dt;
      if (transition <= 0) loadBubble();
    }
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, BUBBLE_BREATH.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        const slice = Math.min(remaining, 0.016);
        remaining -= slice;
        elapsed += slice;
        step(slice);
        if (!finished && elapsed >= BUBBLE_BREATH.limit - 1e-9) finish(false);
      }
    },
    input(type, payload = {}) {
      if (finished) return;
      if (type === 'primary-down' && validPoint(payload)) {
        if (phase === 'ready') startInflating('pointer');
        else if (phase === 'inflate' && tapMode) releaseBubble();
        else if (phase === 'rise') steerTo(payload.x < 300 ? -1 : 1, true);
      }
      if (type === 'primary-move' && validPoint(payload) && phase === 'rise')
        steerTo(payload.x < 300 ? -1 : 1);
      if (type === 'primary-up') {
        if (phase === 'inflate' && activeBreath === 'pointer') stopOrRelease();
        if (phase === 'rise') steer = 0;
      }
      if (type === 'primary-cancel') {
        if (phase === 'inflate' && activeBreath === 'pointer') {
          pressed = false;
          tapMode = true;
          activeBreath = null;
        }
        if (phase === 'rise') steer = 0;
      }
      if (type === 'key-down' && !payload.repeat) {
        const key = payload.key === 'W' ? 'w' : payload.key;
        if (breathKeys.has(key)) {
          if (phase === 'ready') startInflating(key);
          else if (phase === 'inflate' && tapMode) releaseBubble();
        }
        if (leftKeys.has(key)) steerTo(-1);
        if (rightKeys.has(key)) steerTo(1);
      }
      if (type === 'key-up') {
        const key = payload.key === 'W' ? 'w' : payload.key;
        if (phase === 'inflate' && activeBreath === key) stopOrRelease();
        if (phase === 'rise' && (leftKeys.has(key) || rightKeys.has(key))) steer = 0;
      }
    },
    getState() {
      return {
        elapsed,
        score,
        bubbles,
        attempts,
        lives,
        breaths,
        steers,
        radius,
        bubbleX,
        bubbleY,
        steer,
        phase,
        tapMode,
        entry: { ...entry() },
        course: course.map((item) => ({ ...item })),
        finished,
        won,
        extra: `${bubbles} / ${BUBBLE_BREATH.rounds} 泡 · 护叶 ${lives} · 引导 ${steers} 次`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f4ecdf';
      ctx.fillRect(0, 0, 600, 480);
      const sky = ctx.createLinearGradient(0, 58, 0, 426);
      sky.addColorStop(0, '#e9f1e2');
      sky.addColorStop(1, '#bed4c1');
      roundRect(ctx, 24, 64, 552, 362, 34, sky, '#89a991');
      label(ctx, '花露吹泡', 104, 31, 24);
      label(ctx, `花露泡 ${bubbles}/8 · 护叶 ${lives}`, 480, 31, 15, '#5d6d5e');
      drawGarden(ctx);
      drawHoops(ctx);
      drawBubble(ctx);
      roundRect(ctx, 62, 436, 476, 27, 13, '#fff8e8');
      label(ctx, message, 300, 450, 12, '#625e56');
      label(ctx, '按住吹泡、松开发射 / 轻点或 ← →、A D 引导', 300, 474, 10, '#756f65');
    },
    destroy() {
      finished = true;
    },
  };

  function drawGarden(ctx) {
    ctx.fillStyle = '#96b899';
    ctx.beginPath();
    ctx.moveTo(24, 392);
    for (let x = 24; x <= 576; x += 46)
      ctx.quadraticCurveTo(x + 23, 358 + Math.sin(x * 0.05) * 6, x + 46, 392);
    ctx.lineTo(576, 426);
    ctx.lineTo(24, 426);
    ctx.closePath();
    ctx.fill();
  }

  function drawHoops(ctx) {
    for (let lane = 0; lane < BUBBLE_BREATH.slots.length; lane++) {
      const x = BUBBLE_BREATH.slots[lane];
      const active = lane === entry().lane;
      const hoopRadius = active ? entry().targetRadius + 8 : 30;
      const [petal, center] = palettes[(entry().palette + lane) % palettes.length];
      ctx.save();
      ctx.strokeStyle = active ? '#efc66d' : '#789c82';
      ctx.lineWidth = active ? 8 : 5;
      ctx.globalAlpha = active ? 1 : 0.45;
      ctx.beginPath();
      ctx.arc(x, BUBBLE_BREATH.gateY, hoopRadius, 0, Math.PI * 2);
      ctx.stroke();
      for (let petalIndex = 0; petalIndex < 6; petalIndex++) {
        const angle = (petalIndex * Math.PI) / 3;
        ctx.fillStyle = petal;
        ctx.beginPath();
        ctx.ellipse(
          x + Math.cos(angle) * (hoopRadius + 8),
          BUBBLE_BREATH.gateY + Math.sin(angle) * (hoopRadius + 8),
          active ? 10 : 7,
          active ? 6 : 4,
          angle,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.fillStyle = center;
      ctx.beginPath();
      ctx.arc(x, BUBBLE_BREATH.gateY, active ? 5 : 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawBubble(ctx) {
    if (phase === 'transition' || finished) return;
    if (phase === 'ready' || phase === 'inflate') {
      ctx.save();
      ctx.strokeStyle = '#e8b957';
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.arc(BUBBLE_BREATH.startX, BUBBLE_BREATH.startY, entry().targetRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const glow = pulse < 0 ? '#d58979' : '#6f9da0';
    const gradient = ctx.createRadialGradient(
      bubbleX - radius * 0.32,
      bubbleY - radius * 0.36,
      2,
      bubbleX,
      bubbleY,
      radius,
    );
    gradient.addColorStop(0, 'rgba(255,255,255,0.92)');
    gradient.addColorStop(0.38, 'rgba(224,244,239,0.68)');
    gradient.addColorStop(1, 'rgba(125,181,183,0.24)');
    ctx.fillStyle = gradient;
    ctx.strokeStyle = glow;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(bubbleX, bubbleY, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.beginPath();
    ctx.ellipse(
      bubbleX - radius * 0.3,
      bubbleY - radius * 0.34,
      Math.max(4, radius * 0.17),
      Math.max(8, radius * 0.32),
      0.55,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
}
