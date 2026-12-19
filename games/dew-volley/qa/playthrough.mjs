import { DEW_VOLLEY, generateRallies } from '../src/index.js';

const ensure = (condition, message) => {
  if (!condition) throw Error(message);
};

async function resumeIfNeeded(page) {
  const resume = page.locator('[data-action="resume"]');
  if (await resume.isVisible()) await resume.click();
}

async function waitForVolley(page) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const hint = await page.locator('#game-hint').innerText();
    if (hint.includes('现在拍')) return hint.includes('左叶') ? 'left' : 'right';
    await page.clock.runFor(40);
  }
  throw Error(`露珠没有进入拍叶窗口：${await page.locator('#game-hint').innerText()}`);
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
      '横竖屏露珠弹叶画布越界',
    );
  }
  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停露珠接力');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1200);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时露珠计时应冻结');
  await page.locator('[data-action="resume"]').click();

  const course = generateRallies(seed);
  await point(course[0].side === 'left' ? 120 : 480, 300);
  ensure((await page.locator('#game-hint').innerText()).includes('再等等'), '提前拍叶反馈缺失');
  const firstSide = await waitForVolley(page);
  if (mobile) await point(firstSide === 'left' ? 120 : 480, 300);
  else {
    await canvas.focus();
    await page.keyboard.press(firstSide === 'left' ? 'ArrowLeft' : 'KeyD');
  }
  ensure((await page.locator('#live-score').innerText()) === '100', '第一滴露珠没有真实回弹');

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
  await resumeIfNeeded(page);

  for (let volley = 0; volley < DEW_VOLLEY.total; volley++) {
    const side = await waitForVolley(page);
    await point(side === 'left' ? 120 : 480, 300);
    await page.clock.runFor((DEW_VOLLEY.rest + 0.03) * 1000);
  }
  await page.locator('.result-card').waitFor();
  const result = await page.locator('.result-card').innerText();
  ensure(result.includes('完成'), `未完成十二次露珠回弹：${result.replaceAll('\n', ' / ')}`);
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '露珠弹叶结算分数不是 1200',
  );
  console.log(
    'dew-volley: twelve alternating leaf returns, keyboard, mouse, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
