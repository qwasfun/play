import { label, roundRect } from '@playground/game-sdk';
import { generateCourse, inGoldenZone, PANCAKE_FLIP } from './course.js';

export { generateCourse, inGoldenZone, panPoint, PANCAKE_FLIP } from './course.js';

const NAMES = ['左灶', '中灶', '右灶'];
const directKeys = { a: 0, s: 1, d: 2 };

function validTop(point) {
  return (
    Number.isFinite(point?.x) &&
    Number.isFinite(point?.y) &&
    point.x >= 50 &&
    point.x <= 550 &&
    point.y >= 72 &&
    point.y < 340
  );
}

function slotAt(point) {
  if (
    !Number.isFinite(point?.x) ||
    !Number.isFinite(point?.y) ||
    point.x < 50 ||
    point.x > 550 ||
    point.y < 340 ||
    point.y > 470
  )
    return -1;
  return Math.min(2, Math.floor((point.x - 50) / (500 / 3)));
}

export function createGame({ seed, onFinish = () => {}, sound = () => {} }) {
  const course = generateCourse(seed);
  let elapsed = 0;
  let hits = 0;
  let handled = 0;
  let lives = 3;
  let phase = 'ready';
  let charge = 0;
  let flightTime = 0;
  let pan = 1;
  let launchGood = false;
  let transition = 0;
  let finished = false;
  let won = false;
  let message = '轻点开始蓄力，等指针走进金色火候区';

  const current = () => course[Math.min(handled, course.length - 1)];

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    onFinish({ score: hits * PANCAKE_FLIP.score, elapsed, won, hits, handled, lives });
  }

  function settle(success, reason = '') {
    if (finished || !['charge', 'flight'].includes(phase)) return;
    if (success) {
      hits++;
      message = `稳稳接住第 ${hits} 张花饼，香气正好`;
      sound('collect');
    } else {
      lives--;
      message = reason || '花饼轻轻落到一旁，下一张再接稳';
      sound('hit');
    }
    handled++;
    if (hits === PANCAKE_FLIP.rounds) {
      message = '八张花饼都翻得金黄，暖乎乎开饭啦！';
      finish(true);
      return;
    }
    if (lives === 0 || handled === PANCAKE_FLIP.rounds) {
      finish(false);
      return;
    }
    phase = 'transition';
    transition = PANCAKE_FLIP.transition;
  }

  function flip() {
    if (finished) return;
    if (phase === 'ready') {
      phase = 'charge';
      charge = 0;
      message = '火候正在升起，进金色区后再轻点一下';
      return;
    }
    if (phase === 'charge') {
      launchGood = inGoldenZone(charge, current());
      phase = 'flight';
      flightTime = 0;
      pan = 1;
      message = launchGood
        ? `花饼飞起来了，快把锅移到${NAMES[current().slot]}`
        : `这次火候偏了，也要试着接住${NAMES[current().slot]}的落点`;
      sound('jump');
    }
  }

  function choosePan(slot) {
    if (finished || phase !== 'flight' || slot < 0 || slot > 2) return;
    pan = slot;
    message = slot === current().slot ? '锅在落点下方，稳住别慌' : `目标在${NAMES[current().slot]}`;
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, PANCAKE_FLIP.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        if (phase === 'transition') {
          const step = Math.min(remaining, transition);
          transition -= step;
          elapsed += step;
          remaining -= step;
          if (transition <= 1e-9) {
            phase = 'ready';
            charge = 0;
            flightTime = 0;
            pan = 1;
            message = `第 ${handled + 1} 张花饼，轻点开始蓄力`;
          }
          continue;
        }
        if (phase === 'ready') {
          elapsed += remaining;
          remaining = 0;
          continue;
        }
        if (phase === 'charge') {
          const untilBurn = (1 - charge) / current().rate;
          const step = Math.min(remaining, untilBurn);
          charge = Math.min(1, charge + current().rate * step);
          elapsed += step;
          remaining -= step;
          if (charge >= 1 - 1e-9) settle(false, '火候走过头啦，下一张早点翻锅');
          continue;
        }
        const untilLand = current().flight - flightTime;
        const step = Math.min(remaining, untilLand);
        flightTime += step;
        elapsed += step;
        remaining -= step;
        if (flightTime >= current().flight - 1e-9) {
          if (!launchGood) settle(false, '抛起时没踩准金色火候区');
          else if (pan !== current().slot)
            settle(false, `花饼落在${NAMES[current().slot]}，锅却停在${NAMES[pan]}`);
          else settle(true);
        }
      }
      if (!finished && elapsed >= PANCAKE_FLIP.limit - 1e-9) finish(false);
    },
    input(type, payload = {}) {
      if (finished) return;
      if (type === 'primary-down') {
        if ((phase === 'ready' || phase === 'charge') && validTop(payload)) flip();
        else if (phase === 'flight') choosePan(slotAt(payload));
      }
      if (type === 'key-down' && !payload.repeat) {
        const key = String(payload.key).toLowerCase();
        if ((key === ' ' || key === 'enter') && (phase === 'ready' || phase === 'charge')) flip();
        if (phase === 'flight' && key in directKeys) choosePan(directKeys[key]);
        if (phase === 'flight' && key === 'arrowleft') choosePan(Math.max(0, pan - 1));
        if (phase === 'flight' && key === 'arrowright') choosePan(Math.min(2, pan + 1));
      }
    },
    getState() {
      return {
        elapsed,
        score: hits * PANCAKE_FLIP.score,
        hits,
        handled,
        lives,
        phase,
        charge,
        flightTime,
        pan,
        target: current().slot,
        launchGood,
        finished,
        won,
        course: course.map((entry) => ({ ...entry })),
        extra: `${hits} / 8 · ${'♥'.repeat(lives) || '—'}`,
        hint: message,
      };
    },
    draw(ctx) {
      ctx.fillStyle = '#f5ecdd';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '花饼翻锅', 300, 26, 27);
      label(
        ctx,
        `第 ${Math.min(handled + 1, 8)} 张 · 先踩准火候，再追落点`,
        300,
        54,
        14,
        '#6c766a',
      );
      roundRect(ctx, 50, 72, 500, 264, 30, '#dfd0b8');
      roundRect(ctx, 62, 84, 476, 240, 24, '#fff8e8');

      const entry = current();
      const gaugeX = 105;
      const gaugeW = 390;
      roundRect(ctx, gaugeX, 102, gaugeW, 27, 14, '#d8c8ad');
      roundRect(
        ctx,
        gaugeX + gaugeW * (entry.center - PANCAKE_FLIP.zoneHalf),
        102,
        gaugeW * PANCAKE_FLIP.zoneHalf * 2,
        27,
        14,
        '#efca68',
      );
      const shownCharge = phase === 'ready' || phase === 'transition' ? 0 : charge;
      ctx.beginPath();
      ctx.arc(gaugeX + gaugeW * shownCharge, 115.5, 15, 0, Math.PI * 2);
      ctx.fillStyle = '#fff8e7';
      ctx.fill();
      ctx.strokeStyle = '#765e4d';
      ctx.lineWidth = 4;
      ctx.stroke();
      label(ctx, phase === 'ready' ? '轻点开始蓄力' : '金色是正好火候', 300, 153, 14, '#6f6c61');

      const targetX = PANCAKE_FLIP.slots[entry.slot];
      if (phase === 'flight') {
        const progress = Math.min(1, flightTime / entry.flight);
        const x = 300 + (targetX - 300) * progress;
        const y = 275 - Math.sin(progress * Math.PI) * 120;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(progress * Math.PI * 2.4);
        ctx.beginPath();
        ctx.ellipse(0, 0, 47, 14, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#e6b65c';
        ctx.fill();
        ctx.strokeStyle = '#765b48';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.ellipse(300, 270, 47, 14, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#e6b65c';
        ctx.fill();
        ctx.strokeStyle = '#765b48';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      if (phase === 'flight') {
        ctx.beginPath();
        ctx.arc(targetX, 300, 28, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(239, 201, 103, 0.42)';
        ctx.fill();
        label(ctx, '落点', targetX, 300, 13, '#74581e');
      }

      for (let slot = 0; slot < 3; slot++) {
        const x = PANCAKE_FLIP.slots[slot];
        ctx.beginPath();
        ctx.ellipse(x, 402, 61, 18, 0, 0, Math.PI * 2);
        ctx.fillStyle = phase === 'flight' && slot === entry.slot ? '#efca68' : '#cfbea1';
        ctx.fill();
        ctx.strokeStyle = '#7a6652';
        ctx.lineWidth = 3;
        ctx.stroke();
        label(ctx, ['A 左灶', 'S 中灶', 'D 右灶'][slot], x, 442, 13, '#68695f');
      }
      const panX = PANCAKE_FLIP.slots[pan];
      ctx.beginPath();
      ctx.ellipse(panX, 384, 65, 20, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#60776b';
      ctx.fill();
      ctx.strokeStyle = '#705948';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(panX + 56, 382);
      ctx.lineTo(Math.min(565, panX + 112), 376);
      ctx.strokeStyle = '#705948';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.stroke();

      roundRect(ctx, 50, 454, 500, 22, 11, '#fff8e7');
      label(ctx, message, 300, 465, 12, '#617064');
    },
    destroy() {
      finished = true;
    },
  };
}
