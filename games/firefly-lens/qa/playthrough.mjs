import { FIREFLY_LENS, generateScenes } from '../src/index.js';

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
      '横竖屏萤窗追焦画布越界',
    );
  }
  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停追焦');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1200);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时追焦计时应冻结');
  await page.locator('[data-action="resume"]').click();

  if (!mobile) {
    await canvas.focus();
    await page.keyboard.down('ArrowRight');
    await page.clock.runFor(200);
    await page.keyboard.up('ArrowRight');
  }
  const first = generateScenes(seed)[0];
  await point(first.target.x, first.target.y);
  await page.clock.runFor(700);
  ensure(
    (await page.locator('#game-hint').innerText()).includes('按下快门'),
    '真实输入没有完成追焦',
  );
  await point(FIREFLY_LENS.shutter.x, FIREFLY_LENS.shutter.y);
  ensure(Number(await page.locator('#live-score').innerText()) === 150, '真实快门没有拍到萤火');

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
  await page.clock.runFor(100);
  await resumeIfNeeded(page);

  for (const scene of generateScenes(restartSeed)) {
    await point(scene.target.x, scene.target.y);
    await page.clock.runFor(700);
    await point(FIREFLY_LENS.shutter.x, FIREFLY_LENS.shutter.y);
  }
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未拍满八只萤火');
  ensure((await page.locator('.result-score').innerText()).includes('1200'), '结算分数不是 1200');
  console.log(
    'firefly-lens: eight tracked fireflies, keyboard, mouse, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
