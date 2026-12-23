import { DRAGONFLY_RIPPLES } from '../src/index.js';

const ensure = (condition, message) => {
  if (!condition) throw Error(message);
};

async function resumeIfNeeded(page) {
  const resume = page.locator('[data-action="resume"]');
  if (await resume.isVisible()) await resume.click();
}

async function tapNext(page, mobile, point) {
  const hint = page.locator('#game-hint');
  for (let attempt = 0; attempt < 80; attempt++) {
    if ((await hint.innerText()).includes('点水！')) break;
    await page.clock.runFor(45);
  }
  ensure((await hint.innerText()).includes('点水！'), '涟漪未进入点水窗口');
  if (mobile) await point(300, 250);
  else await page.keyboard.press('Space');
  await page.clock.runFor(420);
}

export async function play({ page, mobile, point }) {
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
      '横竖屏蜻蜓点水画布越界',
    );
  }
  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停点水');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1200);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时点水计时应冻结');
  await page.locator('[data-action="resume"]').click();

  await canvas.focus();
  await tapNext(page, mobile, point);
  ensure(Number(await page.locator('#live-score').innerText()) === 60, '真实点水没有计分');

  const restarted = page.waitForResponse(
    (response) =>
      response.url().includes('/v1/runs') &&
      response.request().method() === 'POST' &&
      response.ok(),
  );
  await page.locator('#restart').click();
  await page.locator('[data-action="again"]').click();
  await restarted;
  await page.locator('#pause:enabled').waitFor();
  await page.clock.runFor(100);
  await resumeIfNeeded(page);
  await canvas.focus();

  for (let count = 0; count < DRAGONFLY_RIPPLES.total; count++) await tapNext(page, mobile, point);
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未完成二十次点水');
  ensure((await page.locator('.result-score').innerText()).includes('1200'), '结算分数不是 1200');
  console.log(
    'dragonfly-ripples: 20 ripple timings, keyboard, mouse, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
