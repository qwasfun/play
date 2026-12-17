import { SNAIL_SHELTER } from '../src/index.js';

const ensure = (condition, message) => {
  if (!condition) throw Error(message);
};

async function resumeIfNeeded(page) {
  const resume = page.locator('[data-action="resume"]');
  if (await resume.isVisible()) await resume.click();
}

export async function play({ page, mobile }) {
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
      '横竖屏蜗牛收壳画布越界',
    );
  }
  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停收壳');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1200);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时收壳计时应冻结');
  await page.locator('[data-action="resume"]').click();

  const cdp = mobile ? await page.context().newCDPSession(page) : null;
  async function shelterNext(usePointer = mobile) {
    for (let attempt = 0; attempt < 40; attempt++) {
      if ((await page.locator('#game-hint').innerText()).includes('靠近啦')) break;
      await page.clock.runFor(60);
    }
    ensure((await page.locator('#game-hint').innerText()).includes('靠近啦'), '天气未进入收壳提示');
    if (mobile) {
      const box = await canvas.boundingBox();
      ensure(box, '无法定位蜗牛收壳画布');
      const point = { x: box.x + box.width / 2, y: box.y + box.height * 0.56 };
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await page.clock.runFor(900);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else if (usePointer) {
      const box = await canvas.boundingBox();
      ensure(box, '无法定位蜗牛收壳画布');
      await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.56);
      await page.mouse.down();
      await page.clock.runFor(900);
      await page.mouse.up();
    } else {
      await canvas.focus();
      await page.keyboard.down('Space');
      await page.clock.runFor(900);
      await page.keyboard.up('Space');
    }
    await page.clock.runFor(450);
  }

  await shelterNext(true);
  ensure(Number(await page.locator('#live-score').innerText()) === 100, '真实按住没有安全躲过天气');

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

  for (let count = 0; count < SNAIL_SHELTER.total; count++) await shelterNext();
  await cdp?.detach();
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未走完十二阵天气');
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '蜗牛收壳结算分数不是 1200',
  );
  console.log(
    'snail-shelter: 12 weather shelters, keyboard, mouse, touch hold, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
