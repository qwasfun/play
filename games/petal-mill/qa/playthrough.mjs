import { generateRounds, millPoint, nextQuadrant, PETAL_MILL } from '../src/index.js';

const ensure = (condition, message) => {
  if (!condition) throw Error(message);
};

async function resumeIfNeeded(page) {
  const resume = page.locator('[data-action="resume"]');
  if (await resume.isVisible()) await resume.click();
}

export async function play({ page, mobile, seed }) {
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
      '横竖屏花轮画布越界',
    );
  }

  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停花轮磨香');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1400);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时不应推进磨香计时');
  await page.locator('[data-action="resume"]').click();

  const first = generateRounds(seed)[0];
  await canvas.focus();
  await page.keyboard.press(first.direction > 0 ? 'ArrowRight' : 'ArrowLeft');
  ensure((await page.locator('#live-extra').innerText()).includes('稳转 1 段'), '键盘未转动花轮');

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
  await resumeIfNeeded(page);

  const cdp = mobile ? await page.context().newCDPSession(page) : null;
  const course = generateRounds(restartSeed);

  async function rotatePointer(round) {
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    ensure(box, '无法定位花轮画布');
    const physical = (quadrant) => {
      const target = millPoint(quadrant);
      return {
        x: box.x + (target.x * box.width) / 600,
        y: box.y + (target.y * box.height) / 480,
      };
    };
    let quadrant = 0;
    const start = physical(quadrant);
    if (mobile)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    else {
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
    }
    // CDP may deliver the first two synthetic touch moves in the same animation
    // frame. The game correctly counts that as a cadence slip, so keep turning
    // for one recovery segment just as a player would instead of assuming every
    // synthetic move must score.
    const pointerSteps = PETAL_MILL.quarterTurns + (mobile ? 1 : 0);
    for (let step = 0; step < pointerSteps; step++) {
      if (step) await page.clock.runFor(180);
      quadrant = nextQuadrant(quadrant, round.direction);
      const target = physical(quadrant);
      if (mobile)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [target] });
      else await page.mouse.move(target.x, target.y, { steps: 4 });
    }
    if (mobile) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await page.mouse.up();
  }

  for (const [roundIndex, round] of course.entries()) {
    if (mobile || roundIndex === 1) await rotatePointer(round);
    else {
      const key = round.direction > 0 ? 'ArrowRight' : 'ArrowLeft';
      for (let step = 0; step < PETAL_MILL.quarterTurns; step++) {
        if (step) await page.clock.runFor(180);
        await page.keyboard.press(key);
      }
    }
    ensure(
      Number(await page.locator('#live-score').innerText()) === (roundIndex + 1) * 400,
      `第 ${roundIndex + 1} 罐花香未磨好`,
    );
    if (roundIndex < course.length - 1) await page.clock.runFor(800);
  }
  await cdp?.detach();
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未磨好三罐花香');
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '磨香结算分数不是 1200',
  );
  console.log(
    'petal-mill: three circular cadence jars, keyboard, mouse, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
