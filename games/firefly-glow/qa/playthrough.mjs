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
      '横竖屏萤火守光画布越界',
    );
  }
  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停守光');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1200);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时守光计时应冻结');
  await page.locator('[data-action="resume"]').click();

  const cdp = mobile ? await page.context().newCDPSession(page) : null;
  let held = false;
  async function setHeld(value, mode) {
    if (value === held) return;
    held = value;
    if (mode === 'touch') {
      const box = await canvas.boundingBox();
      ensure(box, '无法定位萤火守光画布');
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await cdp.send('Input.dispatchTouchEvent', {
        type: value ? 'touchStart' : 'touchEnd',
        touchPoints: value ? [point] : [],
      });
    } else if (mode === 'mouse') {
      const box = await canvas.boundingBox();
      ensure(box, '无法定位萤火守光画布');
      if (value) {
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
      } else await page.mouse.up();
    } else if (value) await page.keyboard.down('Space');
    else await page.keyboard.up('Space');
  }

  async function followFor(milliseconds, mode) {
    for (let elapsed = 0; elapsed < milliseconds; elapsed += 40) {
      const hint = await page.locator('#game-hint').innerText();
      const match = hint.match(/微光 (\d+)% · 目标 (\d+)–(\d+)%/);
      if (!match) {
        await setHeld(false, mode);
        await page.clock.runFor(40);
        continue;
      }
      const glow = Number(match[1]);
      const center = (Number(match[2]) + Number(match[3])) / 2;
      if (glow < center - 2) await setHeld(true, mode);
      else if (glow > center + 2) await setHeld(false, mode);
      await page.clock.runFor(40);
    }
  }

  await followFor(1200, mobile ? 'touch' : 'mouse');
  await setHeld(false, mobile ? 'touch' : 'mouse');
  ensure(Number(await page.locator('#live-score').innerText()) === 0, '短暂守光不应提前点亮花灯');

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

  const mode = mobile ? 'touch' : 'keyboard';
  for (
    let attempts = 0;
    attempts < 1500 && !(await page.locator('.result-card').isVisible());
    attempts++
  )
    await followFor(40, mode);
  await setHeld(false, mode);
  await cdp?.detach();
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未点亮三盏花灯');
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '萤火守光结算分数不是 1200',
  );
  console.log(
    'firefly-glow: continuous glow tracking, keyboard, mouse, touch hold, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
