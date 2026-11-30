import { generateRounds, POT_HANOI, solveRound } from '../src/index.js';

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
      '横竖屏花盆画布越界',
    );
  }
  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停花盆搬家');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1400);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时不应推进花盆计时');
  await page.locator('[data-action="resume"]').click();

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
  async function tapPeg(peg) {
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    ensure(box, '无法定位花盆画布');
    const target = {
      x: box.x + (POT_HANOI.pegXs[peg] * box.width) / 600,
      y: box.y + (240 * box.height) / 480,
    };
    if (mobile) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [target] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else await page.mouse.click(target.x, target.y);
  }

  const rounds = generateRounds(restartSeed);
  let cursor;
  for (const [roundIndex, round] of rounds.entries()) {
    const plan = solveRound(round);
    if (mobile) {
      for (const [from, to] of plan) (await tapPeg(from), await tapPeg(to));
    } else {
      cursor = round.start;
      await canvas.focus();
      for (const [from, to] of plan) {
        while (cursor < from) (await page.keyboard.press('ArrowRight'), cursor++);
        while (cursor > from) (await page.keyboard.press('ArrowLeft'), cursor--);
        await page.keyboard.press('Space');
        while (cursor < to) (await page.keyboard.press('d'), cursor++);
        while (cursor > to) (await page.keyboard.press('a'), cursor--);
        await page.keyboard.press('Enter');
      }
    }
    if (roundIndex === 0) {
      ensure((await page.locator('#live-score').innerText()) === '400', '未整理好第一座花园');
      await page.locator('#undo').click();
      ensure(
        (await page.locator('#game-hint').innerText()).includes('没有可以撤销'),
        '完成花园后的撤销应被锁定',
      );
    }
    if (roundIndex < rounds.length - 1) await page.clock.runFor(800);
  }
  await cdp?.detach();
  await page.locator('.result-card').waitFor();
  ensure(
    (await page.locator('.result-card h2').innerText()).includes('完成'),
    '未完成三座花园搬盆',
  );
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '花盆结算分数不是 1200',
  );
  console.log(
    'pot-hanoi: three ordered pot gardens, optimal real inputs, keyboard, mouse, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
