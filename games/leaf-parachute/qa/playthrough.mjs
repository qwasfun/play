import { generateCourse, LEAF_PARACHUTE } from '../src/index.js';

const ensure = (condition, message) => {
  if (!condition) throw Error(message);
};
const FIRST_GATE_MS = 1100;
const SECOND_GATE_MS = 1000;
const LANDING_AND_REST_MS = 1600;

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
      '横竖屏叶伞画布越界',
    );
  }
  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停叶伞轻降');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1400);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时不应推进叶伞计时');
  await page.locator('[data-action="resume"]').click();

  await page.locator('#restart').click();
  const restarted = page.waitForResponse(
    (response) =>
      response.url().includes('/v1/runs') &&
      response.request().method() === 'POST' &&
      response.ok(),
  );
  await page.locator('[data-action="again"]').click();
  const restartSeed = (await (await restarted).json()).run.seed;
  await page.locator('#pause:enabled').waitFor();
  await resumeIfNeeded(page);

  const cdp = mobile ? await page.context().newCDPSession(page) : null;
  async function pointAt(x) {
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    ensure(box, '无法定位叶伞画布');
    const target = { x: box.x + (x * box.width) / 600, y: box.y + (238 * box.height) / 480 };
    if (mobile) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [target] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else await page.mouse.click(target.x, target.y);
  }

  async function pointerDescent(route) {
    await pointAt(route.gates[0]);
    await page.clock.runFor(FIRST_GATE_MS);
    await pointAt(route.gates[1]);
    await page.clock.runFor(SECOND_GATE_MS);
    await pointAt(route.landing);
    await page.clock.runFor(LANDING_AND_REST_MS);
  }

  const restartCourse = generateCourse(restartSeed);
  const firstRoute = restartCourse[0];
  if (mobile) await pointAt(firstRoute.gates[0]);
  else {
    await canvas.focus();
    for (
      let step = 0;
      step < Math.abs(firstRoute.gates[0] - LEAF_PARACHUTE.startX) / LEAF_PARACHUTE.moveStep;
      step++
    )
      await canvas.press(firstRoute.gates[0] < LEAF_PARACHUTE.startX ? 'ArrowLeft' : 'ArrowRight');
    ensure(
      (await page.locator('#game-hint').innerText()).includes('第一层花篱缺口'),
      '键盘方向键未能横移叶伞',
    );
  }
  await page.clock.runFor(FIRST_GATE_MS);
  await pointAt(firstRoute.gates[1]);
  await page.clock.runFor(SECOND_GATE_MS);
  await pointAt(firstRoute.landing);
  await page.clock.runFor(LANDING_AND_REST_MS);
  ensure(
    (await page.locator('#live-score').innerText()) === '200',
    '键盘、鼠标或触屏未能完成一次叶伞落台',
  );

  for (const route of restartCourse.slice(1)) {
    await pointerDescent(route);
  }
  await cdp?.detach();
  await page.locator('.result-card').waitFor();
  ensure(
    (await page.locator('.result-card h2').innerText()).includes('完成'),
    '未完成六次叶伞轻降',
  );
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '叶伞结算分数不是 1200',
  );
  console.log(
    'leaf-parachute: six falling routes, two gates and landing, keyboard, mouse, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
