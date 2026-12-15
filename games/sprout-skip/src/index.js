import { label, roundRect } from '@playground/game-sdk';
import { SPROUT_SKIP, isSafeJump, jumpHeight, stageFor } from './mechanics.js';

export { SPROUT_SKIP, isSafeJump, jumpHeight, stageFor } from './mechanics.js';

const jumpKeys = new Set([' ', 'enter', 'arrowup', 'w']);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function createGame({ seed = 0, onFinish = () => {}, sound = () => {} }) {
  let elapsed = 0;
  let score = 0;
  let skips = 0;
  let misses = 0;
  let lives = SPROUT_SKIP.lives;
  let streak = 0;
  let bestStreak = 0;
  let phase = SPROUT_SKIP.startPhase;
  let jumpAge = null;
  let finished = false;
  let won = false;
  let flash = 0;
  const garden = Math.abs(Number(seed) || 0) % 3;
  let message = '藤绳绕到花圃后方，等它靠近脚边再起跳';

  const stage = () => stageFor(skips);
  const speed = () => SPROUT_SKIP.speeds[stage()];

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    if (success) message = '二十四圈都轻轻越过，小芽把整座花圃跳醒啦！';
    else if (lives === 0) message = '三片叶子歇一歇，听清藤绳的脚步再来一局';
    else message = `跳过 ${skips} 圈，花圃先替你收好这段轻快节拍`;
    onFinish({ score, elapsed, won, skips, misses, lives, bestStreak });
  }

  function beginJump() {
    if (finished || jumpAge !== null) return false;
    jumpAge = 0;
    message =
      phase >= SPROUT_SKIP.warningPhase
        ? '小芽起跳，越过这一圈！'
        : '先跳起来热热身，听藤绳再靠近一些';
    sound('jump');
    return true;
  }

  function resolveSweep(ageAtCrossing) {
    if (isSafeJump(ageAtCrossing)) {
      skips++;
      streak++;
      bestStreak = Math.max(bestStreak, streak);
      score = skips * SPROUT_SKIP.score;
      flash = 1;
      sound('collect');
      if (skips === SPROUT_SKIP.total) {
        finish(true);
        return;
      }
      if (skips % SPROUT_SKIP.perStage === 0)
        message = `第 ${stage() + 1} 段开始，藤绳快了一点，呼吸也跟着轻起来`;
      else message = `稳稳跳过第 ${skips} 圈，连跳 ${streak} 次`;
    } else {
      misses++;
      lives--;
      streak = 0;
      flash = -1;
      sound('hit');
      message = '藤绳擦过脚边，掉下一片小叶子';
      if (lives === 0) finish(false);
    }
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, SPROUT_SKIP.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        const currentSpeed = speed();
        const toSweep = (1 - phase) / currentSpeed;
        const step = Math.min(remaining, toSweep);
        elapsed += step;
        remaining -= step;
        phase += currentSpeed * step;
        if (jumpAge !== null) {
          jumpAge += step;
          if (jumpAge >= SPROUT_SKIP.jumpDuration) jumpAge = null;
        }
        flash += (0 - flash) * Math.min(1, step * 6);
        if (phase >= 1 - 1e-9) {
          const ageAtCrossing = jumpAge;
          phase = 0;
          resolveSweep(ageAtCrossing);
        }
      }
      if (!finished && phase >= SPROUT_SKIP.warningPhase && jumpAge === null)
        message = '藤绳靠近啦，跳！';
      if (!finished && elapsed >= SPROUT_SKIP.limit - 1e-9) finish(false);
    },
    input(type, payload = {}) {
      if (finished) return;
      const key = String(payload.key || '').toLowerCase();
      if (type === 'primary-down') beginJump();
      else if (type === 'key-down' && !payload.repeat && jumpKeys.has(key)) beginJump();
    },
    getState() {
      return {
        elapsed,
        score,
        skips,
        misses,
        lives,
        streak,
        bestStreak,
        stage: stage(),
        phase,
        jumping: jumpAge !== null,
        jumpAge,
        finished,
        won,
        extra: `${skips} / ${SPROUT_SKIP.total} 圈 · 叶子 ${lives}`,
        hint: message,
      };
    },
    draw(ctx) {
      const colors = [
        ['#c9dcbf', '#86a77d'],
        ['#d4d9b8', '#9aa873'],
        ['#c5d8c9', '#789b82'],
      ][garden];
      ctx.fillStyle = '#f3eee5';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '芽芽跳藤', 104, 34, 23);
      label(ctx, `第 ${stage() + 1} 段 · 连跳 ${streak}`, 475, 34, 16, '#59685e');
      const sky = ctx.createLinearGradient(0, 58, 0, 390);
      sky.addColorStop(0, '#eef0d8');
      sky.addColorStop(1, colors[0]);
      roundRect(ctx, 24, 58, 552, 332, 34, sky);
      drawGarden(ctx, garden);
      const height = jumpHeight(jumpAge);
      const ropeY = 270 + Math.sin(phase * Math.PI * 2) * 80;
      const ropeFront = phase < 0.5;
      if (!ropeFront) drawRope(ctx, ropeY, phase, colors[1]);
      drawSprout(ctx, 300, 305 - height, flash);
      if (ropeFront) drawRope(ctx, ropeY, phase, colors[1]);
      drawLeaves(ctx, lives);
      roundRect(ctx, 54, 405, 208, 56, 24, '#fff9e8');
      label(ctx, `藤绳 ${Math.round(clamp(phase, 0, 1) * 100)}%`, 158, 428, 14, '#5d685f');
      label(
        ctx,
        phase >= SPROUT_SKIP.warningPhase ? '现在起跳' : '听它靠近',
        158,
        448,
        11,
        '#756b5f',
      );
      roundRect(ctx, 282, 405, 264, 56, 24, '#fff9e8');
      label(ctx, message, 414, 433, 11, flash < 0 ? '#a45c58' : '#5d685f');
    },
    destroy() {
      finished = true;
    },
  };
}

function drawGarden(ctx, variant) {
  const petals = ['#f1cc83', '#e6b7a3', '#d7c78d'];
  ctx.fillStyle = 'rgba(255,255,244,.36)';
  for (let x = 48; x < 570; x += 46) {
    const y = 92 + ((x * (variant + 5)) % 118);
    ctx.beginPath();
    ctx.arc(x, y, 4 + ((x / 2) % 4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = petals[variant];
  for (let x = 66; x < 570; x += 72) {
    ctx.beginPath();
    ctx.ellipse(x, 350 - ((x * 3) % 28), 12, 20, ((x % 5) - 2) * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(91,126,91,.22)';
  ctx.beginPath();
  ctx.ellipse(300, 336, 208, 28, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawRope(ctx, y, phase, color) {
  const lift = Math.abs(Math.sin(phase * Math.PI * 2)) * 28;
  ctx.strokeStyle = color;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(112, 272);
  ctx.quadraticCurveTo(300, y - lift, 488, 272);
  ctx.stroke();
  ctx.fillStyle = '#f6e6b5';
  for (const x of [112, 488]) {
    ctx.beginPath();
    ctx.arc(x, 272, 13, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSprout(ctx, x, y, flash) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#5f8d6e';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 35);
  ctx.quadraticCurveTo(-4, 2, 0, -26);
  ctx.stroke();
  ctx.fillStyle = '#89b17c';
  ctx.beginPath();
  ctx.ellipse(-20, -7, 23, 12, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9cc184';
  ctx.beginPath();
  ctx.ellipse(19, -18, 23, 12, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash < 0 ? '#df9a83' : flash > 0.15 ? '#f6d889' : '#f0c879';
  ctx.beginPath();
  ctx.arc(0, -39, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#58635b';
  ctx.beginPath();
  ctx.arc(-9, -44, 3, 0, Math.PI * 2);
  ctx.arc(9, -44, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7b6756';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -38, 8, 0.25, Math.PI - 0.25);
  ctx.stroke();
  ctx.restore();
}

function drawLeaves(ctx, lives) {
  for (let index = 0; index < SPROUT_SKIP.lives; index++) {
    ctx.fillStyle = index < lives ? '#6f9b75' : 'rgba(103,126,104,.22)';
    ctx.beginPath();
    ctx.ellipse(58 + index * 31, 84, 12, 7, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}
