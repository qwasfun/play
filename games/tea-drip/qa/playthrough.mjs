import { edgePoint, makeTrays } from '../src/mechanics.js';

function ensure(condition, message) {
  if (!condition) throw new Error(message);
}

async function resume(page) {
  const button = page.locator('[data-action="resume"]');
  if (await button.isVisible()) await button.click();
}

export async function play({ page, mobile, point, seed }) {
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
  ensure(await page.locator('[data-action="resume"]').isVisible(), '切换全屏应暂停');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await resume(page);
  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1200);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停期间计时应冻结');
  await resume(page);

  const first = edgePoint(makeTrays(seed)[0], 0);
  await point(first.x, first.y);
  await page.locator('#undo').click();
  ensure((await page.locator('#game-hint').innerText()).includes('已退回'), '撤销应恢复导槽方向');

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

  for (const [index, tray] of makeTrays(run.seed).entries()) {
    if (!mobile) await canvas.focus();
    let selected = 0;
    for (const [i, direction] of tray.flow.entries()) {
      if (direction === tray.answer[i]) continue;
      if (mobile) {
        const { x, y } = edgePoint(tray, i);
        await point(x, y);
      } else {
        for (; selected < i; selected++) await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Space');
      }
      await page.clock.runFor(90);
    }
    ensure(
      Number(await page.locator('#live-score').innerText()) === (index + 1) * 400,
      '每张茶盘应得 400 分',
    );
    await page.clock.runFor(540);
  }
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '应完成三盘');
  ensure((await page.locator('.result-score').innerText()).includes('1200'), '满分应为 1200');
}
