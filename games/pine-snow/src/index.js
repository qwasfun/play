import { drawSnow } from './draw.js';
import {
  CHANCES,
  LIMIT,
  OVERLOAD,
  POINTS,
  READY,
  TARGET,
  branchAt,
  makeBranches,
  snowInterval,
} from './mechanics.js';

export function createGame({ seed = 0, onFinish = () => {}, sound = () => {} } = {}) {
  const branches = makeBranches(seed).map((branch) => ({
    ...branch,
    last: 0,
    shakenAt: -1,
  }));
  let elapsed = 0;
  let cleared = 0;
  let misses = 0;
  let finished = false;
  let message = '等一根松枝积到 3 或 4 团，再抖掉雪';

  function finish() {
    finished = true;
    const won = cleared === TARGET;
    message = won ? '松枝轻轻松松，十二捧雪都抖好啦' : `收工了，抖好 ${cleared} 捧雪`;
    if (won) sound('win');
    onFinish({ elapsed, cleared, misses, score: cleared * POINTS, won });
  }

  function miss(branch, reason) {
    branch.snow = 0;
    branch.shakenAt = elapsed;
    misses++;
    message = reason;
    sound('hit');
    if (misses === CHANCES) finish();
  }

  function shake(index) {
    const branch = branches[index];
    if (!branch || !branch.snow) return;
    if (branch.snow < READY) {
      miss(branch, `${index + 1} 号枝还不够，少了一次机会`);
      return;
    }
    branch.snow = 0;
    branch.shakenAt = elapsed;
    cleared++;
    message = `${index + 1} 号枝抖好啦，看看别的松枝`;
    sound('collect');
    if (cleared === TARGET) finish();
  }

  function advance(dt) {
    const end = Math.min(LIMIT, elapsed + dt);
    while (!finished) {
      let index = 0;
      for (let i = 1; i < branches.length; i++) {
        if (branches[i].next < branches[index].next) index = i;
      }
      const branch = branches[index];
      if (branch.next > end || branch.next >= LIMIT) {
        elapsed = end;
        if (end === LIMIT) finish();
        return;
      }
      elapsed = branch.next;
      branch.last = branch.next;
      branch.next += snowInterval(branch, cleared);
      branch.snow++;
      if (branch.snow === OVERLOAD) miss(branch, `${index + 1} 号枝积雪压弯了`);
    }
  }

  return {
    update(dt) {
      if (!finished && Number.isFinite(dt) && dt > 0) advance(dt);
    },
    input(type, payload = {}) {
      if (finished) return;
      if (type === 'primary-down') shake(branchAt(payload.x, payload.y));
      if (type === 'key-down' && !payload.repeat && /^[1-4]$/.test(payload.key)) {
        shake(Number(payload.key) - 1);
      }
    },
    getState() {
      const loads = branches.map((branch) => branch.snow);
      return {
        elapsed,
        loads,
        cleared,
        misses,
        finished,
        score: cleared * POINTS,
        extra: `${cleared} / ${TARGET} 捧 · 余 ${CHANCES - misses} 次机会`,
        hint: `积雪 ${loads.join('、')} 团 · ${message}`,
      };
    },
    draw(ctx) {
      drawSnow(ctx, { branches, elapsed, cleared, message });
    },
    destroy() {
      finished = true;
    },
  };
}
