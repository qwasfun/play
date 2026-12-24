import { makePuzzles, pivotPoint, SWITCH } from '../src/mechanics.js';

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
      '画布必须适配当前视口',
    );
  }
  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resume(page);
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停游戏');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await resume(page);
  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1200);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时计时应冻结');
  await resume(page);

  const first = pivotPoint(0);
  await point(first.x, first.y);
  await page.locator('#undo').click();
  ensure((await page.locator('#game-hint').innerText()).includes('已退回'), '撤销应恢复拼片');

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

  for (const [round, puzzle] of makePuzzles(run.seed).entries()) {
    if (!mobile) await canvas.focus();
    if (puzzle.direction === -1) {
      if (mobile) await point(SWITCH.x + SWITCH.width / 2, SWITCH.y + SWITCH.height / 2);
      else await page.keyboard.press('Digit1');
    }
    let previous = 0;
    for (const pivot of puzzle.solution) {
      if (mobile) {
        const { x, y } = pivotPoint(pivot);
        await point(x, y);
      } else {
        if (pivot % 2 !== previous % 2)
          await page.keyboard.press(pivot % 2 ? 'ArrowRight' : 'ArrowLeft');
        if (Math.floor(pivot / 2) !== Math.floor(previous / 2))
          await page.keyboard.press(pivot >= 2 ? 'ArrowDown' : 'ArrowUp');
        await page.keyboard.press('Space');
        previous = pivot;
      }
    }
    ensure(
      Number(await page.locator('#live-score').innerText()) === (round + 1) * 400,
      '每扇窗应获得 400 分',
    );
    await page.clock.runFor(750);
  }
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '三扇窗应完整结算');
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '通关应结算为 1200 分',
  );
}
