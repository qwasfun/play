import { beePoint, generateRounds, solveBoard } from '../src/index.js';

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
      '横竖屏花桥画布越界',
    );
  }

  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停花桥换队');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1400);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时不应推进花桥计时');
  await page.locator('[data-action="resume"]').click();

  const firstRound = generateRounds(seed)[0];
  const firstMove = solveBoard(firstRound.size)[0];
  if (mobile) {
    const target = beePoint(firstRound, firstMove.from);
    await point(target.x, target.y);
  } else {
    await canvas.focus();
    await page.keyboard.press('Space');
  }
  ensure(
    (await page.locator('#game-hint').innerText()).includes('向前'),
    '实际输入没有移动第一只小蜂',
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
    let cursor = round.size - 1;
    for (const { from, to } of solveBoard(round.size)) {
      if (mobile) {
        const target = beePoint(round, from);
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
        cursor = to;
      }
    }
    if (roundIndex === 0) {
      ensure((await page.locator('#live-score').innerText()) === '400', '未换好第一座花桥');
      await page.locator('#undo').click();
      ensure(
        (await page.locator('#game-hint').innerText()).includes('已经换好队'),
        '完成花桥后的撤销应被锁定',
      );
    }
    if (roundIndex < rounds.length - 1) await page.clock.runFor(700);
  }
  await page.locator('.result-card').waitFor();
  ensure(
    (await page.locator('.result-card h2').innerText()).includes('完成'),
    '未完成三座花桥换队',
  );
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '花桥结算分数不是 1200',
  );
  console.log(
    'bee-swap: three directional bridge swaps, optimal real inputs, keyboard, pointer, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
