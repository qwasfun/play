import { DEW_UNTANGLE, generatePuzzles } from '../src/index.js';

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
      '横竖屏露珠解结画布越界',
    );
  }

  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停露珠解结');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1200);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时不应推进解结计时');
  await page.locator('[data-action="resume"]').click();

  if (!mobile) {
    await canvas.focus();
    await page.keyboard.press('2');
    await page.keyboard.press('ArrowRight');
    ensure((await page.locator('#live-extra').innerText()).includes('交叉'), '键盘没有移动露珠');
  }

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
  async function drag(from, to) {
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    ensure(box, '无法定位露珠解结画布');
    const physical = (point) => ({
      x: box.x + (point.x * box.width) / 600,
      y: box.y + (point.y * box.height) / 480,
    });
    const start = physical(from);
    const end = physical(to);
    if (mobile) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(end.x, end.y, { steps: 5 });
      await page.mouse.up();
    }
    await page.clock.runFor(35);
  }

  const puzzles = generatePuzzles(restartSeed || seed);
  for (const [round, puzzle] of puzzles.entries()) {
    for (let index = 0; index < puzzle.nodes.length; index++)
      await drag(puzzle.nodes[index], puzzle.solution[index]);
    ensure(
      Number(await page.locator('#live-score').innerText()) === (round + 1) * DEW_UNTANGLE.score,
      `第 ${round + 1} 丛藤线没有解开`,
    );
    if (round < puzzles.length - 1) await page.clock.runFor(750);
  }
  await cdp?.detach();
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未解开三丛藤线');
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '露珠解结结算分数不是 1200',
  );
  console.log(
    'dew-untangle: three seeded planar graphs, keyboard, mouse, touch drag, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
