import { cardPoint, makePuzzles, operationPoint } from '../src/mechanics.js';
import { solve } from './solve.mjs';

function ensure(condition, message) {
  if (!condition) throw new Error(message);
}

export async function play({ page, mobile, point }) {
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
    await page.clock.runFor(80);
    if (await resume.isVisible()) await resume.click();
    ensure(
      await canvas.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 100 && rect.left >= 0 && rect.right <= innerWidth + 1;
      }),
      '画布应该适配横竖屏',
    );
  }
  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  if (await resume.isVisible()) await resume.click();
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await resume.isVisible(), '进入全屏应该暂停');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await resume.click();
  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1300);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时应该冻结计时');
  await resume.click();

  const tap = ({ x, y }) => point(x, y);
  await tap(cardPoint(0));
  await tap(cardPoint(1));
  await tap(operationPoint(0));
  await page.locator('#undo').click();
  ensure((await page.locator('#game-hint').innerText()).includes('已撤销'), '撤销应该恢复原有签');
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
  if (await resume.isVisible()) await resume.click();

  for (const [index, puzzle] of makePuzzles(run.seed).entries()) {
    if (!mobile) await canvas.focus();
    for (const [left, right, op] of solve(puzzle.cards, puzzle.target, puzzle.operationCount)) {
      if (mobile) {
        await tap(cardPoint(left));
        await tap(cardPoint(right));
        await tap(operationPoint(op));
      } else {
        await page.keyboard.press(String(left + 1));
        await page.keyboard.press(String(right + 1));
        await page.keyboard.press(String(op + 5));
      }
    }
    ensure(
      Number(await page.locator('#live-score').innerText()) === (index + 1) * 400,
      '配齐一桌应得 400 分',
    );
    await page.clock.runFor(600);
  }
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-score').innerText()).includes('1200'), '三桌应得到满分');
}
