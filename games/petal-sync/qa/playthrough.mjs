import { PETAL_SYNC, generatePuzzles } from '../src/index.js';

const ensure = (condition, message) => {
  if (!condition) throw Error(message);
};

async function resumeIfNeeded(page) {
  const resume = page.locator('[data-action="resume"]');
  if (await resume.isVisible()) await resume.click();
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
      '横竖屏花轮同调画布越界',
    );
  }

  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停花轮同调');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1200);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时花轮计时应冻结');
  await page.locator('[data-action="resume"]').click();

  if (mobile) {
    const first = generatePuzzles(seed)[0].points[0];
    await point(first.x, first.y);
  } else {
    await canvas.focus();
    await page.keyboard.press('Space');
  }
  ensure(
    (await page.locator('#live-extra').innerText()).includes('转动 1 次'),
    '真实输入没有转动花轮',
  );
  await page.locator('#undo').click();
  ensure((await page.locator('#game-hint').innerText()).includes('退回'), '撤销没有恢复花轮');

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
    for (const index of puzzle.solution) {
      const target = puzzle.points[index];
      await point(target.x, target.y);
    }
    ensure(
      Number(await page.locator('#live-score').innerText()) === (round + 1) * PETAL_SYNC.score,
      `第 ${round + 1} 组花轮未同调`,
    );
    if (round < puzzles.length - 1) await page.clock.runFor(800);
  }
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未同调三组花轮');
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '花轮同调结算分数不是 1200',
  );
  console.log(
    'petal-sync: three coupled flower graphs, keyboard, mouse, touch, undo, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
