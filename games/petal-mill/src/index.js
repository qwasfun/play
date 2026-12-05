import { label, roundRect } from '@playground/game-sdk';
import { generateRounds, millPoint, nextQuadrant, PETAL_MILL, quadrantAt } from './mill.js';

export {
  generateRounds,
  millPoint,
  nextQuadrant,
  normalizeQuadrant,
  PETAL_MILL,
  quadrantAt,
} from './mill.js';

const directionName = (direction) => (direction > 0 ? '顺时针' : '逆时针');

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const course = generateRounds(seed);
  let elapsed = 0;
  let jars = 0;
  let turns = 0;
  let slips = 0;
  let roundIndex = 0;
  let steps = 0;
  let wheel = 0;
  let phase = 'play';
  let transition = 0;
  let dragging = false;
  let pointerQuadrant = null;
  let lastStepAt = null;
  let finished = false;
  let won = false;
  let message = `从木柄开始，${directionName(course[0].direction)}慢慢转动`;

  const round = () => course[Math.min(roundIndex, course.length - 1)];

  function finish(success) {
    if (finished) return;
    finished = true;
    dragging = false;
    won = success;
    message = success
      ? '三罐花香都磨好啦，轻轻一闻就是暖暖花园！'
      : '晚风来收花轮啦，下次记得顺着方向稳稳转动';
    onFinish({ score: jars * PETAL_MILL.roundScore, elapsed, won, jars, turns, slips });
  }

  function slip(text) {
    slips = Math.min(999, slips + 1);
    message = text;
    sound('hit');
  }

  function completeRound() {
    jars++;
    sound('collect');
    if (jars === PETAL_MILL.rounds) {
      finish(true);
      return;
    }
    phase = 'transition';
    transition = PETAL_MILL.transition;
    dragging = false;
    pointerQuadrant = null;
    message = `第 ${jars} 罐花香磨好啦，换一把花瓣继续`;
  }

  function advance(target, source) {
    if (phase !== 'play' || finished) return false;
    const expected = nextQuadrant(wheel, round().direction);
    if (target !== expected) {
      slip(`方向反啦，这一罐要${directionName(round().direction)}转`);
      if (source === 'pointer') dragging = false;
      return false;
    }
    const gap = lastStepAt === null ? null : elapsed - lastStepAt;
    wheel = target;
    lastStepAt = elapsed;
    if (gap !== null && (gap < round().minGap || gap > round().maxGap)) {
      slip(gap < round().minGap ? '转得有点急，放松手腕慢一点' : '花轮停久啦，接着稳稳转起来');
      return false;
    }
    steps++;
    turns++;
    sound('tap');
    message = `节奏正好 · 这一罐 ${steps} / ${PETAL_MILL.quarterTurns} 段`;
    if (steps === PETAL_MILL.quarterTurns) completeRound();
    return true;
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, PETAL_MILL.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        if (phase === 'transition') {
          const step = Math.min(remaining, transition);
          transition -= step;
          elapsed += step;
          remaining -= step;
          if (transition <= 1e-9) {
            roundIndex = jars;
            steps = 0;
            wheel = 0;
            lastStepAt = null;
            phase = 'play';
            message = `第 ${roundIndex + 1} 罐：${directionName(round().direction)}转动花轮`;
          }
          continue;
        }
        elapsed += remaining;
        remaining = 0;
      }
      if (!finished && elapsed >= PETAL_MILL.limit - 1e-9) finish(false);
    },
    input(type, payload = {}) {
      if (finished) return;
      if (type === 'primary-down' && phase === 'play') {
        const quadrant = quadrantAt(payload);
        if (quadrant === wheel) {
          dragging = true;
          pointerQuadrant = quadrant;
          message = `握稳木柄，${directionName(round().direction)}画圆`;
        } else if (quadrant !== null) message = '请从亮着的小木柄开始转动';
      }
      if (type === 'primary-move' && dragging && phase === 'play') {
        const quadrant = quadrantAt(payload);
        if (quadrant !== null && quadrant !== pointerQuadrant) {
          pointerQuadrant = quadrant;
          advance(quadrant, 'pointer');
        }
      }
      if (type === 'primary-up' || type === 'primary-cancel') {
        dragging = false;
        pointerQuadrant = null;
      }
      if (type === 'key-down' && !payload.repeat && phase === 'play') {
        const key = String(payload.key).toLowerCase();
        if (key === 'arrowright' || key === 'd') advance(nextQuadrant(wheel, 1), 'key');
        if (key === 'arrowleft' || key === 'a') advance(nextQuadrant(wheel, -1), 'key');
      }
    },
    getState() {
      return {
        elapsed,
        score: jars * PETAL_MILL.roundScore,
        jars,
        turns,
        slips,
        roundIndex,
        steps,
        wheel,
        phase,
        dragging,
        finished,
        won,
        course: course.map((entry) => ({ ...entry, colors: [...entry.colors] })),
        extra: `${jars} / ${PETAL_MILL.rounds} 罐 · 稳转 ${turns} 段 · 打滑 ${slips} 次`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f4eddf';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '花轮磨香', 110, 28, 26);
      label(
        ctx,
        `${jars * PETAL_MILL.roundScore} 分 · 第 ${Math.min(roundIndex + 1, 3)} 罐`,
        480,
        28,
        15,
        '#676d62',
      );
      roundRect(ctx, 38, 48, 524, 350, 30, '#dce9dd', '#92aa8d');
      drawMill(ctx);
      drawJars(ctx);
      roundRect(ctx, 52, 414, 496, 28, 14, '#fff9e9');
      label(ctx, message, 300, 428, 12, '#655f57');
      label(ctx, '按住木柄沿圆周转动 · 键盘 ← → 或 A/D', 300, 465, 11, '#746e65');
    },
    destroy() {
      finished = true;
      dragging = false;
    },
  };

  function drawMill(ctx) {
    const { colors, direction } = round();
    ctx.save();
    ctx.translate(PETAL_MILL.centerX, PETAL_MILL.centerY);
    ctx.fillStyle = '#cfaa7b';
    ctx.strokeStyle = '#75624e';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(0, 0, 123, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8ebca';
    ctx.beginPath();
    ctx.arc(0, 0, 88, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a37c5d';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.rotate((wheel * Math.PI) / 2);
    ctx.fillStyle = colors[0];
    for (let petal = 0; petal < 4; petal++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.ellipse(0, -50, 21, 38, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = colors[1];
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const handle = millPoint(wheel);
    ctx.strokeStyle = '#735e48';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(PETAL_MILL.centerX, PETAL_MILL.centerY);
    ctx.lineTo(handle.x, handle.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(handle.x, handle.y, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#779b82';
    ctx.fill();
    ctx.strokeStyle = '#665541';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.strokeStyle = colors[0];
    ctx.lineWidth = 6;
    ctx.setLineDash([10, 9]);
    ctx.beginPath();
    ctx.arc(PETAL_MILL.centerX, PETAL_MILL.centerY, 151, -Math.PI * 0.82, Math.PI * 0.25);
    ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, direction > 0 ? '顺时针 ↻' : '↺ 逆时针', 300, 242, 19, '#625c53');

    for (let index = 0; index < PETAL_MILL.quarterTurns; index++) {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / PETAL_MILL.quarterTurns;
      ctx.beginPath();
      ctx.arc(300 + Math.cos(angle) * 174, 242 + Math.sin(angle) * 174, 5, 0, Math.PI * 2);
      ctx.fillStyle = index < steps ? '#efbf62' : '#c7d2bf';
      ctx.fill();
    }
  }

  function drawJars(ctx) {
    for (let index = 0; index < PETAL_MILL.rounds; index++) {
      const x = 474;
      const y = 118 + index * 83;
      roundRect(ctx, x - 34, y - 28, 68, 62, 13, index < jars ? '#f0ca72' : '#fff8e7', '#87735e');
      ctx.strokeStyle = '#87735e';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x - 27, y - 29);
      ctx.lineTo(x + 27, y - 29);
      ctx.stroke();
      label(ctx, index < jars ? '✿' : String(index + 1), x, y + 3, 18, '#6b665a');
    }
  }
}
