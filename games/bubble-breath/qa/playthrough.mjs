import {
  BUBBLE_BREATH,
  flightDuration,
  generateCourse,
  inflateDuration,
  targetX,
} from '../src/index.js';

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
      '横竖屏花露吹泡画布越界',
    );
  }

  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停花露吹泡');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1400);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时不应推进吹泡计时');
  await page.locator('[data-action="resume"]').click();

  await canvas.focus();
  await page.keyboard.down('Space');
  await page.clock.runFor(60);
  await page.keyboard.up('Space');
  ensure((await page.locator('#game-hint').innerText()).includes('继续变大'), '键盘短按未开始吹泡');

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
  const course = generateCourse(seed);
  for (const [index, entry] of course.entries()) {
    if (mobile) {
      await point(300, 400);
      await page.clock.runFor(inflateDuration(entry) * 1000);
      await point(300, 400);
      const flight = flightDuration(entry);
      const desired = targetX(entry) - BUBBLE_BREATH.startX - entry.wind * flight;
      const taps = Math.round(Math.abs(desired) / BUBBLE_BREATH.tapNudge);
      for (let tap = 0; tap < taps; tap++) await point(desired < 0 ? 100 : 500, 280);
      await page.clock.runFor(flight * 1000 + 60);
    } else {
      await canvas.focus();
      await page.keyboard.down('Space');
      await page.clock.runFor(inflateDuration(entry) * 1000);
      await page.keyboard.up('Space');
      const flight = flightDuration(entry);
      const desired = targetX(entry) - BUBBLE_BREATH.startX - entry.wind * flight;
      const hold = Math.min(flight, Math.abs(desired) / BUBBLE_BREATH.steerSpeed);
      if (hold > 0.001) {
        const key = desired < 0 ? 'ArrowLeft' : 'ArrowRight';
        await page.keyboard.down(key);
        await page.clock.runFor(hold * 1000);
        await page.keyboard.up(key);
      }
      await page.clock.runFor((flight - hold) * 1000 + 60);
    }
    const score = Number(await page.locator('#live-score').innerText());
    ensure(score === (index + 1) * BUBBLE_BREATH.score, `第 ${index + 1} 颗泡泡未进花环`);
    ensure(score >= previousScore, '花露吹泡分数不应倒退');
    previousScore = score;
    if (index < course.length - 1) await page.clock.runFor(BUBBLE_BREATH.transition * 1000 + 40);
  }

  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未送完八颗花露泡');
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '花露吹泡结算分数不是 1200',
  );
  console.log(
    'bubble-breath: eight hold-or-tap bubbles, rising steering, keyboard, mouse, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
