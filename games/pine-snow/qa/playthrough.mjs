import { branchX, TARGET } from '../src/mechanics.js';

function ensure(condition, message) {
  if (!condition) throw Error(message);
}

export async function play({ page, mobile, point }) {
  const canvas = page.locator('#game-canvas');
  const resume = page.locator('[data-action="resume"]');
  const hint = page.locator('#game-hint');
  const loads = async () => {
    const match = (await hint.innerText()).match(/积雪 (\d、\d、\d、\d) 团/);
    ensure(match, '缺少四根松枝的积雪提示');
    return match[1].split('、').map(Number);
  };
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
      '横竖屏画布越界',
    );
  }
  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  if (await resume.isVisible()) await resume.click();
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await resume.isVisible(), '进入全屏应暂停');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await resume.click();

  await page.clock.runFor(500);
  const original = await loads();
  const early = original.findIndex((load) => load === 1 || load === 2);
  ensure(early >= 0, '应有刚积雪的松枝');
  await point(branchX(early), 220);
  ensure((await loads())[early] === 0, '点击应抖掉积雪');

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  const paused = await loads();
  await page.clock.runFor(1800);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停应冻结时钟');
  ensure((await loads()).join() === paused.join(), '暂停时松枝不应继续积雪');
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
  ensure(
    (await loads()).every((load) => load === 0),
    '重开应清空积雪',
  );
  if (!mobile) await canvas.focus();

  const result = page.locator('.result-card');
  for (let steps = 0, cleared = 0; steps < 220 && cleared < TARGET; steps++) {
    await page.clock.runFor(120);
    const snow = await loads();
    for (const [index, load] of snow.entries()) {
      if (load < 3 || cleared === TARGET) continue;
      if (mobile) await point(branchX(index), 220);
      else await page.keyboard.press(String(index + 1));
      cleared++;
      ensure(
        Number(await page.locator('#live-score').innerText()) === cleared * 100,
        '抖雪未正确得分',
      );
    }
  }
  await result.waitFor();
  ensure(
    (await result.locator('.result-score').innerText()).includes('1200'),
    '十二捧雪应得 1200 分',
  );
}
