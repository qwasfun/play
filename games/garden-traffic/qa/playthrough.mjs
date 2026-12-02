import { applyMove, GARDEN_TRAFFIC, generateBoards, solveBoard } from '../src/index.js';

const ensure = (condition, message) => {
  if (!condition) throw Error(message);
};

async function resumeIfNeeded(page) {
  const resume = page.locator('[data-action="resume"]');
  if (await resume.isVisible()) await resume.click();
}

const carPoint = (car) => ({
  x:
    GARDEN_TRAFFIC.boardX +
    (car.col + (car.axis === 'h' ? car.length / 2 : 0.5)) * GARDEN_TRAFFIC.cell,
  y:
    GARDEN_TRAFFIC.boardY +
    (car.row + (car.axis === 'v' ? car.length / 2 : 0.5)) * GARDEN_TRAFFIC.cell,
});

const directionPoint = (car, delta) => ({
  x: car.axis === 'h' ? (delta < 0 ? 160 : 440) : delta < 0 ? 258 : 342,
  y: GARDEN_TRAFFIC.controlY,
});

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
      '横竖屏花车画布越界',
    );
  }

  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停花车出园');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1400);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时不应推进花车计时');
  await page.locator('[data-action="resume"]').click();

  const first = generateBoards(seed)[0];
  const firstCars = first.cars.map((car) => ({ ...car }));
  const [firstIndex, firstDelta] = solveBoard(first)[0];
  if (mobile) {
    const car = carPoint(firstCars[firstIndex]);
    await point(car.x, car.y);
    const direction = directionPoint(firstCars[firstIndex], firstDelta);
    await point(direction.x, direction.y);
    ensure(
      Number(
        await page
          .locator('#live-extra')
          .innerText()
          .then((text) => /挪动 1 次/.test(text)),
      ),
      '触屏未能挪车',
    );
  } else {
    await canvas.focus();
    await page.keyboard.press('Space');
    ensure((await page.locator('#game-hint').innerText()).includes('已选第'), '键盘未能切换花车');
  }

  await page.locator('#restart').click();
  await page.locator('[data-action="again"]').click();
  await page.locator('#pause:enabled').waitFor();
  await resumeIfNeeded(page);

  for (const [round, board] of generateBoards(seed).entries()) {
    const cars = board.cars.map((car) => ({ ...car }));
    for (const [index, delta] of solveBoard(board)) {
      const car = carPoint(cars[index]);
      await point(car.x, car.y);
      if (mobile) {
        const direction = directionPoint(cars[index], delta);
        await point(direction.x, direction.y);
      } else {
        await canvas.focus();
        const key =
          cars[index].axis === 'h' ? (delta < 0 ? 'ArrowLeft' : 'd') : delta < 0 ? 'ArrowUp' : 's';
        await page.keyboard.press(key);
      }
      applyMove(cars, index, delta);
    }
    ensure(
      Number(await page.locator('#live-score').innerText()) === (round + 1) * 400,
      `第 ${round + 1} 座花园未完成`,
    );
    if (round < GARDEN_TRAFFIC.rounds - 1) await page.clock.runFor(700);
  }

  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未整理完三座花园');
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '花车结算分数不是 1200',
  );
  console.log(
    'garden-traffic: three slide-car gardens, solver-backed full play, keyboard, mouse, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
