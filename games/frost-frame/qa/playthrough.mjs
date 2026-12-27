import { AXES, makeScenes } from '../src/mechanics.js';

function ensure(ok, message) {
  if (!ok) throw new Error(message);
}

async function resume(page) {
  const button = page.locator('[data-action="resume"]');
  if (await button.isVisible()) await button.click();
}

export async function play({ page, mobile, point }) {
  const canvas = page.locator('#game-canvas');
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1280, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.clock.runFor(80);
    await resume(page);
    ensure(
      await canvas.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 100 && rect.left >= 0 && rect.right <= innerWidth + 1;
      }),
      '画布应适配当前视口',
    );
  }
  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resume(page);
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '全屏应暂停游戏');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await resume(page);
  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1200);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时应冻结计时');
  await resume(page);

  const restarted = page.waitForResponse(
    (response) =>
      response.url().includes('/v1/runs') &&
      response.request().method() === 'POST' &&
      response.ok(),
  );
  await page.locator('#restart').click();
  await page.locator('[data-action="again"]').click();
  const { run } = await (await restarted).json();
  await page.locator('#pause:enabled').waitFor();
  await resume(page);
  await canvas.focus();
  const hint = page.locator('#game-hint');
  for (const [index, scene] of makeScenes(run.seed).entries()) {
    for (const axis of ['x', 'y']) {
      const { min, max, speeds } = AXES[axis];
      const fromFar = axis === 'x' ? scene.reverseX : scene.reverseY;
      const distance = Math.abs(scene[axis] - (fromFar ? max : min));
      const centerMs = (distance / speeds[scene.level]) * 1000;
      await page.clock.runFor(Math.max(10, Math.floor(centerMs - 100)));
      const cue = axis === 'x' ? '现在锁定横向' : '现在锁定纵向';
      for (let attempt = 0; attempt < 24; attempt++) {
        if ((await hint.innerText()).includes(cue)) break;
        await page.clock.runFor(15);
      }
      ensure((await hint.innerText()).includes(cue), `第 ${index + 1} 朵霜花未进入金框`);
      if (mobile || index % 2) await point(300, 399);
      else await page.keyboard.press(axis === 'x' ? 'Space' : 'Enter');
    }
    ensure(
      Number(await page.locator('#live-score').innerText()) === (index + 1) * 100,
      '每张照片应得 100 分',
    );
    await page.clock.runFor(495);
  }
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '需要拍完十二张');
  ensure((await page.locator('.result-score').innerText()).includes('1200'), '满分应为 1200');
}
