const ensure = (condition, message) => {
  if (!condition) throw Error(message);
};

export async function play({ page, mobile }) {
  const canvas = page.locator('#game-canvas');
  const resume = page.locator('[data-action="resume"]');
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
    await page.clock.runFor(100);
    if (await resume.isVisible()) await resume.click();
    ensure(
      await canvas.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return box.width > 100 && box.left >= 0 && box.right <= innerWidth + 1;
      }),
      '横竖屏跷板画布越界',
    );
  }
  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(100);
  if (await resume.isVisible()) await resume.click();

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(100);
  ensure(await resume.isVisible(), '进入全屏应暂停');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(100);
  await resume.click();

  const cdp = mobile ? await page.context().newCDPSession(page) : null;
  const hint = page.locator('#game-hint');
  const score = page.locator('#live-score');
  async function control(direction, down, useMouse = false) {
    if (mobile || useMouse) {
      await canvas.scrollIntoViewIfNeeded();
      const box = await canvas.boundingBox();
      ensure(box, '无法定位跷板画布');
      const point = {
        x: box.x + box.width * (direction < 0 ? 0.27 : 0.73),
        y: box.y + box.height * (395 / 480),
      };
      if (mobile) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: down ? 'touchStart' : 'touchEnd',
          touchPoints: down ? [point] : [],
        });
      } else if (down) {
        await page.mouse.move(point.x, point.y);
        await page.mouse.down();
      } else await page.mouse.up();
    } else {
      const key = direction < 0 ? 'ArrowLeft' : 'ArrowRight';
      if (down) {
        await canvas.focus();
        await page.keyboard.down(key);
      } else await page.keyboard.up(key);
    }
  }

  await control(1, true, true);
  await page.clock.runFor(250);
  await control(1, false, true);
  const moved = await hint.innerText();
  ensure(/松手停点 [1-9]/.test(moved), '指针输入应让松果滚动');
  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1200);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停未冻结计时');
  ensure((await hint.innerText()) === moved, '暂停未冻结停点');
  await resume.click();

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
  if (await resume.isVisible()) await resume.click();
  ensure((await hint.innerText()).includes('松手停点 0'), '重开应复位松果');
  ensure((await score.innerText()) === '0', '重开应重置得分');

  for (let round = 0; round < 6; round++) {
    const match = (await hint.innerText()).match(/软垫 (-?\d+)/);
    ensure(match, '未显示当前软垫');
    const target = Number(match[1]);
    const direction = Math.sign(target);
    await control(direction, true);
    for (let step = 0; step < 24; step++) {
      await page.clock.runFor(55);
      const preview = (await hint.innerText()).match(/松手停点 (-?\d+)/);
      ensure(preview, '倾斜时未显示停点');
      if (Math.abs(Number(preview[1])) >= Math.abs(target) - 5) break;
    }
    await control(direction, false);
    await page.clock.runFor(2300);
    ensure((await score.innerText()) === String((round + 1) * 200), '松果未在目标软垫上停稳');
  }
  await cdp?.detach();
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-score').innerText()).includes('1200'), '结算应显示 1200');
}
