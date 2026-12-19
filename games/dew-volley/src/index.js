import { label, roundRect } from '@playground/game-sdk';
import { DEW_VOLLEY, generateRallies, stageFor } from './mechanics.js';

export { DEW_VOLLEY, generateRallies, stageFor } from './mechanics.js';

const leftKeys = new Set(['arrowleft', 'a']);
const rightKeys = new Set(['arrowright', 'd']);
const validPoint = (point) =>
  Number.isFinite(point?.x) &&
  Number.isFinite(point?.y) &&
  point.x >= 0 &&
  point.x <= 600 &&
  point.y >= 0 &&
  point.y <= 480;
const sideName = (side) => (side === 'left' ? '左叶' : '右叶');

export function createGame({ seed = 0, onFinish = () => {}, sound = () => {} }) {
  const rallies = generateRallies(seed);
  let elapsed = 0;
  let score = 0;
  let cleared = 0;
  let hits = 0;
  let misses = 0;
  let lives = DEW_VOLLEY.lives;
  let phase = 'flight';
  let timer = rallies[0].flight;
  let finished = false;
  let won = false;
  let pulse = 0;
  let message = `露珠正飞向${sideName(rallies[0].side)}，等它贴近再拍`;

  const entry = () => rallies[Math.min(cleared, rallies.length - 1)];

  function finish(success) {
    if (finished) return;
    finished = true;
    won = success;
    message = success
      ? '十二次回弹都稳稳接住，露珠把晨光送到了花径尽头！'
      : lives === 0
        ? '三片护叶先歇一歇，下次看清落点再轻轻拍下'
        : `完成 ${cleared} 次回弹，花径替你收好了这段清晨接力`;
    onFinish({ score, elapsed, won, cleared, hits, misses, lives });
  }

  function nextRally() {
    if (cleared === DEW_VOLLEY.total) {
      finish(true);
      return;
    }
    phase = 'flight';
    timer = entry().flight;
    message =
      cleared % DEW_VOLLEY.perStage === 0
        ? `第 ${stageFor(cleared) + 1} 段开始，露珠会飞得更轻快`
        : `露珠正飞向${sideName(entry().side)}，等它贴近再拍`;
  }

  function resolve(success, reason = '') {
    if (phase !== 'window') return;
    cleared++;
    if (success) {
      hits++;
      score = hits * DEW_VOLLEY.score;
      pulse = 1;
      sound('collect');
      message = `${sideName(rallies[cleared - 1].side)}稳稳弹回，晨露继续飞行`;
    } else {
      misses++;
      lives--;
      pulse = -1;
      sound('hit');
      message = reason || '露珠滑过叶尖，掉下一片护叶';
      if (lives === 0) {
        finish(false);
        return;
      }
    }
    phase = 'rest';
    timer = DEW_VOLLEY.rest;
  }

  function strike(side) {
    if (finished) return;
    if (phase === 'flight') {
      message = `再等等，露珠还没贴近${sideName(entry().side)}`;
      return;
    }
    if (phase !== 'window') return;
    resolve(side === entry().side, `拍到了${sideName(side)}，露珠却落在${sideName(entry().side)}`);
  }

  function step(dt) {
    pulse += (0 - pulse) * Math.min(1, dt * 7);
    timer -= dt;
    if (phase === 'flight' && timer <= 0) {
      phase = 'window';
      timer = entry().window;
      message = `现在拍${sideName(entry().side)}！`;
      sound('tap');
      return;
    }
    if (phase === 'window' && timer <= 0) {
      resolve(false, `${sideName(entry().side)}的露珠滑走了，掉下一片护叶`);
      return;
    }
    if (phase === 'rest' && timer <= 0) nextRally();
  }

  return {
    update(dt) {
      if (finished || !Number.isFinite(dt) || dt <= 0) return;
      let remaining = Math.min(dt, DEW_VOLLEY.limit - elapsed);
      while (remaining > 1e-9 && !finished) {
        const slice = Math.min(remaining, 0.016);
        remaining -= slice;
        elapsed += slice;
        step(slice);
        if (!finished && elapsed >= DEW_VOLLEY.limit - 1e-9) {
          elapsed = DEW_VOLLEY.limit;
          finish(false);
        }
      }
    },
    input(type, payload = {}) {
      if (finished) return;
      if (type === 'primary-down' && validPoint(payload))
        strike(payload.x < 300 ? 'left' : 'right');
      if (type === 'key-down' && !payload.repeat) {
        const key = String(payload.key || '').toLowerCase();
        if (leftKeys.has(key)) strike('left');
        if (rightKeys.has(key)) strike('right');
      }
    },
    getState() {
      return {
        elapsed,
        score,
        cleared,
        hits,
        misses,
        lives,
        stage: stageFor(cleared),
        phase,
        timer,
        entry: { ...entry() },
        rallies: rallies.map((item) => ({ ...item })),
        finished,
        won,
        extra: `${cleared} / ${DEW_VOLLEY.total} 次 · 护叶 ${lives}`,
        hint: message,
      };
    },
    draw(ctx) {
      const current = entry();
      ctx.fillStyle = '#f4ede2';
      ctx.fillRect(0, 0, 600, 480);
      label(ctx, '露珠弹叶', 104, 32, 24);
      label(ctx, `第 ${stageFor(cleared) + 1} 段 · 回弹 ${cleared}/12`, 470, 32, 15, '#5d6b60');
      const sky = ctx.createLinearGradient(0, 56, 0, 392);
      sky.addColorStop(0, '#edf2df');
      sky.addColorStop(1, '#bfd9cc');
      roundRect(ctx, 24, 58, 552, 332, 34, sky, '#89aa91');
      drawGarden(ctx, cleared);
      drawLeaf(ctx, 120, 322, 'left', current.side === 'left', pulse);
      drawLeaf(ctx, 480, 322, 'right', current.side === 'right', pulse);
      drawDew(ctx, current, phase, timer, pulse);
      drawLives(ctx, lives);
      roundRect(ctx, 58, 404, 484, 58, 24, '#fff9e9');
      label(ctx, message, 300, 428, 12, pulse < 0 ? '#a25756' : '#5d655d');
      label(
        ctx,
        phase === 'window' ? `现在拍${sideName(current.side)}` : '看清落点，等提示亮起再拍',
        300,
        449,
        11,
        '#776f63',
      );
    },
    destroy() {
      finished = true;
    },
  };
}

function drawGarden(ctx, offset) {
  ctx.fillStyle = 'rgba(255,255,244,.5)';
  for (let x = 52; x < 570; x += 46) {
    const y = 92 + ((x * 5 + offset * 23) % 108);
    ctx.beginPath();
    ctx.arc(x, y, 3 + ((x + offset) % 5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,248,214,.75)';
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 12]);
  ctx.beginPath();
  ctx.moveTo(120, 295);
  ctx.quadraticCurveTo(300, 104, 480, 295);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawLeaf(ctx, x, y, side, active, pulse) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(side === 'left' ? -0.13 : Math.PI + 0.13);
  ctx.fillStyle = pulse < 0 && active ? '#c98576' : active ? '#7eaa78' : '#8cab82';
  ctx.beginPath();
  ctx.moveTo(-74, 0);
  ctx.quadraticCurveTo(-12, -66, 80, -10);
  ctx.quadraticCurveTo(24, 62, -74, 0);
  ctx.fill();
  ctx.strokeStyle = '#e6edcf';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-55, 0);
  ctx.quadraticCurveTo(5, -4, 64, -9);
  ctx.stroke();
  ctx.restore();
}

function drawDew(ctx, entry, phase, timer, pulse) {
  const targetX = entry.side === 'left' ? 120 : 480;
  const startX = entry.side === 'left' ? 480 : 120;
  const progress = phase === 'flight' ? Math.max(0, Math.min(1, 1 - timer / entry.flight)) : 1;
  const x = startX + (targetX - startX) * progress;
  const y = 292 - Math.sin(progress * Math.PI) * entry.height;
  const glow = phase === 'window' ? 7 + Math.sin(timer * 22) * 3 : 4;
  ctx.save();
  ctx.shadowColor = pulse < 0 ? '#d88e7b' : '#fff5bf';
  ctx.shadowBlur = 14 + glow;
  ctx.fillStyle = '#72a6c2';
  ctx.beginPath();
  ctx.moveTo(x, y - 18);
  ctx.quadraticCurveTo(x + 18, y + 6, x, y + 20);
  ctx.quadraticCurveTo(x - 18, y + 6, x, y - 18);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.72)';
  ctx.beginPath();
  ctx.arc(x - 5, y - 5, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLives(ctx, lives) {
  for (let index = 0; index < DEW_VOLLEY.lives; index++) {
    const x = 270 + index * 30;
    ctx.fillStyle = index < lives ? '#e8b48f' : 'rgba(255,255,255,.35)';
    ctx.beginPath();
    ctx.ellipse(x, 84, 11, 6, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}
