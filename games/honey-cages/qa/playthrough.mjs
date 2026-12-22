import { HONEY_CAGES, cellCenter, generatePuzzles } from '../src/index.js';

const ensure = (condition, message) => {
  if (!condition) throw Error(message);
};

async function resumeIfNeeded(page) {
  const resume = page.locator('[data-action="resume"]');
  if (await resume.isVisible()) await resume.click();
}

async function fillWithKeyboard(page, puzzle) {
  const canvas = page.locator('#game-canvas');
  await canvas.focus();
  for (let index = 0; index < puzzle.solution.length; index++) {
    await page.keyboard.press(`Digit${puzzle.solution[index]}`);
    if (index === puzzle.solution.length - 1) continue;
    const column = index % puzzle.size;
    if (column < puzzle.size - 1) await page.keyboard.press('ArrowRight');
    else {
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowRight');
    }
  }
}

async function fillWithTouch(point, puzzle) {
  for (let index = 0; index < puzzle.solution.length; index++) {
    const center = cellCenter(puzzle, index);
    for (let tap = 0; tap < puzzle.solution[index]; tap++) await point(center.x, center.y);
  }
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
      '横竖屏蜂房算蜜画布越界',
    );
  }

  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停蜂房算蜜');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1200);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时蜂房算蜜计时应冻结');
  await page.locator('[data-action="resume"]').click();

  const first = generatePuzzles(seed)[0];
  const firstCell = cellCenter(first, 0);
  await point(firstCell.x, firstCell.y);
  ensure(
    (await page.locator('#live-extra').innerText()).includes('填数 1 次'),
    '真实点按没有填入数字',
  );
  await page.locator('#undo').click();
  ensure((await page.locator('#game-hint').innerText()).includes('退回'), '撤销没有恢复蜂房算格');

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
    if (mobile) await fillWithTouch(point, puzzle);
    else await fillWithKeyboard(page, puzzle);
    ensure(
      Number(await page.locator('#live-score').innerText()) === (round + 1) * HONEY_CAGES.score,
      `第 ${round + 1} 盘蜂房没有算好`,
    );
    if (round < puzzles.length - 1) await page.clock.runFor(800);
  }
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未算好三盘蜂房');
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '蜂房算蜜结算分数不是 1200',
  );
  console.log(
    'honey-cages: three unique arithmetic cages, keyboard, mouse, touch, undo, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
