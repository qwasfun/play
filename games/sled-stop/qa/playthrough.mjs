function ensure(condition, reason) {
  if (!condition) throw new Error(reason);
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
      '画布应适配每种视口',
    );
  }
  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resume(page);
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '全屏应暂停');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await resume(page);
  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1200);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停必须冻结计时');
  await resume(page);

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
  await resume(page);
  await canvas.focus();

  const hint = page.locator('#game-hint');
  for (let station = 1; station <= 12; station++) {
    for (let attempt = 0; attempt < 145; attempt++) {
      if ((await hint.innerText()).includes('现在刹车')) break;
      await page.clock.runFor(20);
    }
    ensure((await hint.innerText()).includes('现在刹车'), `第 ${station} 站没有制动提示`);
    if (mobile || station % 2 === 0) await point(300, 393);
    else await page.keyboard.press('ArrowDown');
    await page.clock.runFor(1500);
    ensure(
      Number(await page.locator('#live-score').innerText()) === station * 100,
      `第 ${station} 站未停准`,
    );
  }
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '十二站应完整结算');
  ensure((await page.locator('.result-score').innerText()).includes('1200'), '满分应为 1200');
}
