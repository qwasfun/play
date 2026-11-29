import { generateCourse, LEAF_PARACHUTE } from '../src/index.js';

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
    await page.clock.runFor(950);
    await pointAt(route.gates[1]);
    await page.clock.runFor(1050);
    await pointAt(route.landing);
    await page.clock.runFor(1750);
  }

  await pointerDescent(generateCourse(seed)[0]);
  ensure(
    (await page.locator('#live-score').innerText()) === '200',
    '鼠标或触屏未能完成一次叶伞落台',
  );

  await page.locator('#restart').click();
  await page.locator('[data-action="again"]').click();
  await page.locator('#pause:enabled').waitFor();
  await resumeIfNeeded(page);

  let x = LEAF_PARACHUTE.startX;
  async function keyboardTo(target) {
    await canvas.focus();
    for (let step = 0; step < Math.abs(target - x) / LEAF_PARACHUTE.moveStep; step++)
      await page.keyboard.press(target < x ? 'ArrowLeft' : 'ArrowRight');
    x = target;
  }

  for (const route of generateCourse(seed)) {
    x = LEAF_PARACHUTE.startX;
    if (mobile) await pointAt(route.gates[0]);
    else await keyboardTo(route.gates[0]);
    await page.clock.runFor(950);
    if (mobile) await pointAt(route.gates[1]);
    else await keyboardTo(route.gates[1]);
    await page.clock.runFor(1050);
    if (mobile) await pointAt(route.landing);
    else await keyboardTo(route.landing);
    await page.clock.runFor(1750);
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
