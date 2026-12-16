import { SEED_SCALE, bagLayout, generateRounds } from '../src/index.js';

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
      '横竖屏花籽辨重画布越界',
    );
  }

  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停花籽辨重');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1200);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时不应推进辨重计时');
  await page.locator('[data-action="resume"]').click();

  if (!mobile) {
    await canvas.focus();
    await page.keyboard.press('2');
    await page.keyboard.press('KeyA');
    ensure((await page.locator('#game-hint').innerText()).includes('左盘'), '键盘没有摆放花籽袋');
  }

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
  async function tap(point) {
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    ensure(box, '无法定位花籽辨重画布');
    const physical = {
      x: box.x + (point.x * box.width) / 600,
      y: box.y + (point.y * box.height) / 480,
    };
    if (mobile) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [physical] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await page.mouse.click(physical.x, physical.y);
    }
    await page.clock.runFor(30);
  }

  async function setZones(zones, target) {
    for (let index = 0; index < zones.length; index++) {
      while (zones[index] !== target[index]) {
        const position = bagLayout(zones.length, zones)[index];
        await tap(position);
        zones[index] = { shelf: 'left', left: 'right', right: 'shelf' }[zones[index]];
      }
    }
  }

  const rounds = generateRounds(restartSeed || seed);
  for (const [roundIndex, round] of rounds.entries()) {
    const zones = Array(round.count).fill('shelf');
    const group = round.count === 4 ? 1 : round.count === 6 ? 2 : 3;
    const first = Array(round.count).fill('shelf');
    for (let index = 0; index < group; index++) first[index] = 'left';
    for (let index = group; index < group * 2; index++) first[index] = 'right';
    await setZones(zones, first);
    await tap({ x: 170, y: 410 });

    const candidates =
      round.heavy < group
        ? Array.from({ length: group }, (_, index) => index)
        : round.heavy < group * 2
          ? Array.from({ length: group }, (_, index) => group + index)
          : Array.from({ length: round.count - group * 2 }, (_, index) => group * 2 + index);
    const second = Array(round.count).fill('shelf');
    if (candidates.length >= 2) {
      second[candidates[0]] = 'left';
      second[candidates[1]] = 'right';
    } else {
      const normals = Array.from({ length: round.count }, (_, index) => index).filter(
        (index) => index !== round.heavy,
      );
      second[normals[0]] = 'left';
      second[normals[1]] = 'right';
    }
    await setZones(zones, second);
    await tap({ x: 170, y: 410 });

    await tap(bagLayout(round.count, zones)[round.heavy]);
    zones[round.heavy] = { shelf: 'left', left: 'right', right: 'shelf' }[zones[round.heavy]];
    await tap({ x: 430, y: 410 });
    ensure(
      Number(await page.locator('#live-score').innerText()) === (roundIndex + 1) * SEED_SCALE.score,
      `第 ${roundIndex + 1} 轮没有辨出重花籽`,
    );
    if (roundIndex < rounds.length - 1) await page.clock.runFor(900);
  }
  await cdp?.detach();
  await page.locator('.result-card').waitFor();
  ensure(
    (await page.locator('.result-card h2').innerText()).includes('完成'),
    '未完成三轮花籽辨重',
  );
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '花籽辨重结算分数不是 1200',
  );
  console.log(
    'seed-scale: three seeded deduction rounds, six real weighings, keyboard, mouse, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
