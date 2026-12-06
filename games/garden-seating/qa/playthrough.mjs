import { generateRounds, seatPoint, solutionSwaps } from '../src/index.js';

const ensure = (condition, message) => {
  if (!condition) throw Error(message);
};

async function resumeIfNeeded(page) {
  const resume = page.locator('[data-action="resume"]');
  if (await resume.isVisible()) await resume.click();
}

export async function play({ page, mobile, point, seed }) {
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
      '横竖屏花宴画布越界',
    );
  }

  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停花宴排座');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1400);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时不应推进排座计时');
  await page.locator('[data-action="resume"]').click();

  const first = generateRounds(seed)[0];
  const firstSwap = solutionSwaps(first.start, first.target)[0];
  if (mobile) {
    let target = seatPoint(firstSwap.from);
    await point(target.x, target.y);
    target = seatPoint(firstSwap.to);
    await point(target.x, target.y);
  } else {
    await canvas.focus();
    for (let index = 0; index < firstSwap.from; index++) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Space');
    const direction = firstSwap.to > firstSwap.from ? 'ArrowRight' : 'ArrowLeft';
    for (let index = 0; index < Math.abs(firstSwap.to - firstSwap.from); index++)
      await page.keyboard.press(direction);
    await page.keyboard.press('Space');
  }
  ensure(
    (await page.locator('#live-extra').innerText()).includes('交换 1 次'),
    '真实输入没有交换花宴座位',
  );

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

  const rounds = generateRounds(restartSeed);
  for (const [roundIndex, round] of rounds.entries()) {
    let cursor = 0;
    for (const { from, to } of solutionSwaps(round.start, round.target)) {
      if (mobile) {
        let target = seatPoint(from);
        await point(target.x, target.y);
        target = seatPoint(to);
        await point(target.x, target.y);
      } else {
        while (cursor < from) {
          await page.keyboard.press('ArrowRight');
          cursor++;
        }
        while (cursor > from) {
          await page.keyboard.press('ArrowLeft');
          cursor--;
        }
        await page.keyboard.press('Space');
        while (cursor < to) {
          await page.keyboard.press('ArrowRight');
          cursor++;
        }
        while (cursor > to) {
          await page.keyboard.press('ArrowLeft');
          cursor--;
        }
        await page.keyboard.press('Space');
      }
    }
    ensure(
      Number(await page.locator('#live-score').innerText()) === (roundIndex + 1) * 400,
      `第 ${roundIndex + 1} 桌花宴未排好`,
    );
    if (roundIndex === 0) {
      await page.locator('#undo').click();
      ensure(
        (await page.locator('#game-hint').innerText()).includes('已经排好'),
        '完成花宴后的撤销应被锁定',
      );
    }
    if (roundIndex < rounds.length - 1) await page.clock.runFor(800);
  }
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未排好三桌花宴');
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '花宴结算分数不是 1200',
  );
  console.log(
    'garden-seating: three unique clue tables, real swaps, keyboard, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
