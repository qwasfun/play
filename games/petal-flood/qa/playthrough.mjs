import { PETAL_FLOOD, generatePuzzles, palettePoint } from '../src/index.js';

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
      '横竖屏花毯漫染画布越界',
    );
  }

  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停花毯漫染');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1400);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时不应推进漫染计时');
  await page.locator('[data-action="resume"]').click();

  const first = generatePuzzles(seed)[0];
  const firstColor = first.solution[0];
  if (mobile) {
    const target = palettePoint(firstColor);
    await point(target.x, target.y);
  } else {
    await canvas.focus();
    await page.keyboard.press(String(firstColor + 1));
  }
  ensure(
    (await page.locator('#live-extra').innerText()).includes('漫染 1/'),
    '真实输入没有铺开花染',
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
    for (const color of puzzle.solution) {
      if (mobile) {
        const target = palettePoint(color);
        await point(target.x, target.y);
      } else {
        await canvas.focus();
        await page.keyboard.press(String(color + 1));
      }
      if (Number(await page.locator('#live-score').innerText()) === (round + 1) * PETAL_FLOOD.score)
        break;
    }
    ensure(
      Number(await page.locator('#live-score').innerText()) === (round + 1) * PETAL_FLOOD.score,
      `第 ${round + 1} 座花圃没有染满`,
    );
    if (round === 0) {
      await page.locator('#undo').click();
      ensure(
        (await page.locator('#game-hint').innerText()).includes('染满'),
        '完成花圃后的撤销应锁定',
      );
    }
    if (round < puzzles.length - 1) await page.clock.runFor(650);
  }
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未染满三座花圃');
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '花毯漫染结算分数不是 1200',
  );
  console.log(
    'petal-flood: three seeded flood-fill gardens, keyboard, mouse, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
