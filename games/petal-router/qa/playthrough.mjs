import { PETAL_ROUTER, generateCourse, travelDuration } from '../src/index.js';

const ensure = (condition, message) => {
  if (!condition) throw Error(message);
};

async function resumeIfNeeded(page) {
  const resume = page.locator('[data-action="resume"]');
  if (await resume.isVisible()) await resume.click();
}

export async function play({ page, mobile, point, seed: _seed }) {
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
      '横竖屏花瓣分流画布越界',
    );
  }

  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停花瓣分流');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1400);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时不应推进分流计时');
  await page.locator('[data-action="resume"]').click();

  if (mobile) await point(150, 250);
  else {
    await canvas.focus();
    await page.keyboard.press('ArrowLeft');
  }
  ensure(
    (await page.locator('#live-extra').innerText()).includes('导流 1 次'),
    '真实输入没有拨动叶门',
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

  const course = generateCourse(restartSeed);
  for (const [index, entry] of course.entries()) {
    if (mobile) await point(entry.side === 0 ? 150 : 450, 250);
    else {
      await canvas.focus();
      await page.keyboard.press(entry.side === 0 ? 'ArrowLeft' : 'ArrowRight');
    }
    await page.clock.runFor(travelDuration(entry) * 1000 + 45);
    ensure(
      Number(await page.locator('#live-score').innerText()) === (index + 1) * PETAL_ROUTER.score,
      `第 ${index + 1} 片花瓣没有进入同色花篮`,
    );
    if (index < course.length - 1) await page.clock.runFor(PETAL_ROUTER.transition * 1000 + 45);
  }
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未完成十六片分流');
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '花瓣分流结算分数不是 1200',
  );
  console.log(
    'petal-router: sixteen seeded color routes, keyboard, mouse, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
