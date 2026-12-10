import { HIVE_COLORS, cellPoint, generatePuzzles } from '../src/index.js';

const ensure = (condition, message) => {
  if (!condition) throw Error(message);
};

async function resumeIfNeeded(page) {
  const resume = page.locator('[data-action="resume"]');
  if (await resume.isVisible()) await resume.click();
}

const directionFor = (from, to) => {
  const dq = to.q - from.q;
  const dr = to.r - from.r;
  if (dq === 1 && dr === 0) return ['ArrowRight'];
  if (dq === -1 && dr === 0) return ['ArrowLeft'];
  if (dq === 0 && dr === 1) return ['ArrowDown'];
  if (dq === 0 && dr === -1) return ['ArrowUp'];
  if (dq === 1 && dr === -1) return ['ArrowUp', 'ArrowRight'];
  return ['ArrowDown', 'ArrowLeft'];
};

function pathBetween(puzzle, start, target) {
  const paths = [[start]];
  const seen = new Set([start]);
  while (paths.length) {
    const path = paths.shift();
    const current = path.at(-1);
    if (current === target) return path;
    for (const [left, right] of puzzle.edges) {
      const next = left === current ? right : right === current ? left : -1;
      const from = puzzle.cells[current];
      const orthogonal =
        next >= 0 && (from.q === puzzle.cells[next].q || from.r === puzzle.cells[next].r);
      if (orthogonal && !seen.has(next)) {
        seen.add(next);
        paths.push([...path, next]);
      }
    }
  }
  throw Error('蜂巢花房不连通');
}

async function moveCursor(page, puzzle, start, target) {
  const path = pathBetween(puzzle, start, target);
  for (let index = 1; index < path.length; index++)
    for (const key of directionFor(puzzle.cells[path[index - 1]], puzzle.cells[path[index]]))
      await page.keyboard.press(key);
}

export async function play({ page, mobile, point, seed }) {
  const canvas = page.locator('#game-canvas');
  for (const [width, height] of [
    [375, 812],
    [812, 375],
    [390, 844],
    [844, 390],
    [320, 568],
    [568, 320],
    [768, 1024],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await page.clock.runFor(80);
    await resumeIfNeeded(page);
    ensure(
      await canvas.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 100 && rect.left >= 0 && rect.right <= innerWidth + 1;
      }),
      '横竖屏蜂巢染彩画布越界',
    );
  }

  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停蜂巢染彩');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1400);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时不应推进染彩计时');
  await page.locator('[data-action="resume"]').click();

  const first = generatePuzzles(seed)[0];
  const firstEditable = first.cells.findIndex((_, index) => !first.fixed.includes(index));
  if (mobile) {
    const target = cellPoint(first, firstEditable);
    await point(target.x, target.y);
  } else {
    await canvas.focus();
    await moveCursor(page, first, 0, firstEditable);
    await page.keyboard.press('Space');
  }
  ensure(
    (await page.locator('#live-extra').innerText()).includes('换色 1 次'),
    '真实输入没有轮换蜂房颜色',
  );

  const restarted = page.waitForResponse(
    (response) =>
      response.url().includes('/v1/runs') &&
      response.request().method() === 'POST' &&
      response.ok(),
  );
  await page.locator('#restart').click();
  await page.locator('[data-action="again"]').click();
  const restartSeed = (await (await restarted).json()).run.seed;
  await page.locator('#pause:enabled').waitFor();
  await resumeIfNeeded(page);

  const puzzles = generatePuzzles(restartSeed);
  for (const [round, puzzle] of puzzles.entries()) {
    let cursor = 0;
    const live = [...puzzle.colors];
    for (let index = 0; index < puzzle.cells.length; index++) {
      if (puzzle.fixed.includes(index)) continue;
      const cycles = (puzzle.solution[index] - live[index] + 3) % 3;
      if (mobile) {
        const target = cellPoint(puzzle, index);
        for (let count = 0; count < cycles; count++) await point(target.x, target.y);
      } else {
        await canvas.focus();
        await moveCursor(page, puzzle, cursor, index);
        cursor = index;
        for (let count = 0; count < cycles; count++) await page.keyboard.press('Space');
      }
      live[index] = puzzle.solution[index];
    }
    ensure(
      Number(await page.locator('#live-score').innerText()) === (round + 1) * HIVE_COLORS.score,
      `第 ${round + 1} 座蜂巢未染好`,
    );
    if (round === 0) {
      await page.locator('#undo').click();
      ensure(
        (await page.locator('#game-hint').innerText()).includes('染好'),
        '完成蜂巢后的撤销应被锁定',
      );
    }
    if (round < puzzles.length - 1) await page.clock.runFor(700);
  }
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未染好三座蜂巢');
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '蜂巢染彩结算分数不是 1200',
  );
  console.log(
    'hive-colors: three unique graph-coloring hives, keyboard, mouse, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
