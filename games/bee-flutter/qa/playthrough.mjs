const ensure = (condition, message) => {
  if (!condition) throw Error(message);
};

async function resumeIfNeeded(page) {
  const resume = page.locator('[data-action="resume"]');
  if (await resume.isVisible()) await resume.click();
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
      '横竖屏小蜂画布越界',
    );
  }

  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停小蜂穿篱');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1400);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时不应推进穿篱计时');
  await page.locator('[data-action="resume"]').click();

  await canvas.focus();
  await page.keyboard.press('ArrowUp');
  ensure(
    (await page.locator('#live-extra').innerText()).includes('振翅 1 次'),
    '键盘没有让小蜂振翅',
  );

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

  let previousScore = 0;
  for (let step = 0; step < 1100; step++) {
    if (await page.locator('.result-card').isVisible()) break;
    const hint = await page.locator('#game-hint').innerText();
    if (hint.includes('轻点振翅')) {
      if (mobile || step % 2) await point(300, 240);
      else {
        await canvas.focus();
        await page.keyboard.press(step % 4 ? 'Space' : 'Enter');
      }
    }
    await page.clock.runFor(70);
    const score = Number(await page.locator('#live-score').innerText());
    ensure(score >= previousScore, '穿篱分数不应倒退');
    previousScore = score;
  }

  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未穿过十二道花篱');
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '小蜂穿篱结算分数不是 1200',
  );
  console.log(
    'bee-flutter: twelve gravity-driven flower gates, keyboard, mouse, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
