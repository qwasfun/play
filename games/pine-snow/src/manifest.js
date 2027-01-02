import { LIMIT } from './mechanics.js';

export const manifest = {
  id: 'pine-snow',
  title: '松枝抖雪',
  english: 'SHAKE THE SNOW',
  category: '并行反应',
  tag: '动手',
  duration: '约半分钟',
  limit: LIMIT,
  extraLabel: '抖雪进度',
  targetText: '照看四根同时积雪的松枝，攒到三四团再抖雪',
  icon: '❄',
  description: '四根松枝都在积雪。三四团刚刚好，赶在压弯之前，轻轻抖下一捧。',
  controls: '点松枝抖雪 · 键盘 1–4',
  cta: '等第一片雪落下',
  leaderboard: { normal: true, daily: false },
  rules: [
    '四根松枝同时积雪。松枝上有 3 或 4 团雪时，点一下抖落，得 100 分。标着「快满」的枝条可以优先抖。',
    '只有 1 或 2 团时抖得太早，第 5 团落下则会把松枝压弯。两种失误都会清空该枝并用掉一次机会，空枝可以放心略过。',
    '触屏或鼠标点松枝，也可按键盘 1–4。抖好 12 捧得满分 1200，失误 3 次或 45 秒到时结算。',
  ],
};
