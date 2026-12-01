import { FROG_CROSSING } from '../src/index.js';

const ensure = (condition, message) => {
  if (!condition) throw Error(message);
};

async function resumeIfNeeded(page) {
  const resume = page.locator('[data-action="resume"]');
  if (await resume.isVisible()) await resume.click();
}

export async function play({ page, mobile, point }) {
  const canvas = page.locator('#game-canvas');
  const inputStep = 200;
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
      '横竖屏小蛙画布越界',
    );
  }
  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停小蛙渡溪');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1400);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时不应推进渡溪计时');
  await page.locator('[data-action="resume"]').click();

  await page.locator('#restart').click();
  const restarted = page.waitForResponse(
    (response) =>
      response.url().includes('/v1/runs') &&
      response.request().method() === 'POST' &&
      response.ok(),
  );
  await page.locator('[data-action="again"]').click();
  await restarted;
  await page.locator('#pause:enabled').waitFor();
  await resumeIfNeeded(page);

  async function tapControl(x) {
    await point(x, FROG_CROSSING.controlY);
  }

  if (mobile) {
    await tapControl(160);
    await page.clock.runFor(inputStep);
    await tapControl(440);
  } else {
    await canvas.focus();
    await canvas.press('ArrowLeft');
    await page.clock.runFor(inputStep);
    ensure(
      (await page.locator('#game-hint').innerText()).includes('岸边'),
      '键盘方向键未能移动岸边小蛙',
    );
    await canvas.press('d');
  }
  await page.clock.runFor(inputStep);
  ensure(
    (await page.locator('#game-hint').innerText()).includes('岸边'),
    '左右输入未能移动岸边小蛙',
  );

  // The directional-input check intentionally moves the frog before the timed
  // crossing. Start a fresh run so the complete playthrough always begins from
  // the centered bank at t=0, independent of rendering and focus timing.
  await page.locator('#restart').click();
  const centered = page.waitForResponse(
    (response) =>
      response.url().includes('/v1/runs') &&
      response.request().method() === 'POST' &&
      response.ok(),
  );
  await page.locator('[data-action="again"]').click();
  await centered;
  await page.locator('#pause:enabled').waitFor();
  await resumeIfNeeded(page);

  for (let crossing = 0; crossing < FROG_CROSSING.crossings; crossing++) {
    for (let row = 0; row <= FROG_CROSSING.lanes; row++) {
      await tapControl(258);
      await page.clock.runFor(inputStep);
    }
    const liveScore = Number(await page.locator('#live-score').innerText());
    const hint = await page.locator('#game-hint').innerText();
    ensure(
      liveScore === (crossing + 1) * FROG_CROSSING.crossingScore,
      `未完成第 ${crossing + 1} 次荷叶渡溪：${liveScore} 分，${hint}`,
    );
    if (crossing < FROG_CROSSING.crossings - 1)
      await page.clock.runFor(FROG_CROSSING.transition * 1000 - inputStep + 50);
  }
  await page.locator('.result-card').waitFor();
  ensure(
    (await page.locator('.result-card h2').innerText()).includes('完成'),
    '未完成三次小蛙渡溪',
  );
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '渡溪结算分数不是 1200',
  );
  console.log(
    'frog-crossing: three moving-lily crossings, real directional inputs, keyboard, mouse, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
