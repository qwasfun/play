import { cellPoint, clueAt, generateRounds, isWater } from '../src/index.js';

const ensure = (condition, message) => {
  if (!condition) throw Error(message);
};

async function resumeIfNeeded(page) {
  const resume = page.locator('[data-action="resume"]');
  if (await resume.isVisible()) await resume.click();
}

async function moveCursor(page, from, to) {
  let row = Math.floor(from / 4);
  let column = from % 4;
  const targetRow = Math.floor(to / 4);
  const targetColumn = to % 4;
  while (row < targetRow) (await page.keyboard.press('ArrowDown'), row++);
  while (row > targetRow) (await page.keyboard.press('ArrowUp'), row--);
  while (column < targetColumn) (await page.keyboard.press('ArrowRight'), column++);
  while (column > targetColumn) (await page.keyboard.press('ArrowLeft'), column--);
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
      '横竖屏花溪画布越界',
    );
  }

  await page.setViewportSize({ width: mobile ? 390 : 1280, height: mobile ? 844 : 900 });
  await page.clock.runFor(80);
  await resumeIfNeeded(page);

  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  ensure(await page.locator('[data-action="resume"]').isVisible(), '进入全屏应暂停花溪分岛');
  await page.locator('#fullscreen-toggle').click();
  await page.clock.runFor(80);
  await page.locator('[data-action="resume"]').click();

  await page.locator('#pause').click();
  const time = await page.locator('#live-time').innerText();
  await page.clock.runFor(1400);
  ensure((await page.locator('#live-time').innerText()) === time, '暂停时不应推进分岛计时');
  await page.locator('[data-action="resume"]').click();

  const first = generateRounds(seed)[0];
  const firstEditable = Array.from({ length: 16 }, (_, index) => index).find(
    (index) => !clueAt(first, index),
  );
  if (mobile) {
    const target = cellPoint(firstEditable);
    await point(target.x, target.y);
  } else {
    await canvas.focus();
    await moveCursor(page, 0, firstEditable);
    await page.keyboard.press('Space');
  }
  ensure(
    (await page.locator('#live-extra').innerText()).includes('标记 1 次'),
    '真实输入没有标记花溪格',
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
  for (const [roundIndex, puzzle] of rounds.entries()) {
    let cursor = 0;
    for (let index = 0; index < 16; index++) {
      if (clueAt(puzzle, index)) continue;
      const cycles = isWater(puzzle, index) ? 1 : 2;
      if (mobile) {
        const target = cellPoint(index);
        for (let count = 0; count < cycles; count++) await point(target.x, target.y);
      } else {
        await canvas.focus();
        await moveCursor(page, cursor, index);
        cursor = index;
        for (let count = 0; count < cycles; count++) await page.keyboard.press('Space');
      }
    }
    ensure(
      Number(await page.locator('#live-score').innerText()) === (roundIndex + 1) * 400,
      `第 ${roundIndex + 1} 座花圃未理好`,
    );
    if (roundIndex === 0) {
      await page.locator('#undo').click();
      ensure(
        (await page.locator('#game-hint').innerText()).includes('已经理好'),
        '完成花圃后的撤销应被锁定',
      );
    }
    if (roundIndex < rounds.length - 1) await page.clock.runFor(700);
  }
  await page.locator('.result-card').waitFor();
  ensure((await page.locator('.result-card h2').innerText()).includes('完成'), '未理好三座花圃');
  ensure(
    (await page.locator('.result-score').innerText()).includes('1200'),
    '花溪分岛结算分数不是 1200',
  );
  console.log(
    'brook-islands: three unique island puzzles, keyboard, mouse, touch, pause, restart, fullscreen, eight layouts',
    mobile ? 'touch' : 'desktop',
  );
}
