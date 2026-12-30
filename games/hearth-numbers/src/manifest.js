import { LIMIT } from './mechanics.js';

export const manifest = {
  id: 'hearth-numbers',
  title: '暖炉凑数',
  english: 'HEARTH NUMBERS',
  category: '算式推理',
  tag: '动脑',
  duration: '约 2 分钟',
  limit: LIMIT,
  undo: true,
  extraLabel: '配齐进度',
  targetText: '把桌上的数字签两两合并，最后留下恰好的目标数',
  icon: '✳',
  description: '炉火正暖，桌上摆着几张数字签。用加减乘两两合签，看看能不能刚好凑到目标。',
  controls: '点数字签和运算 / 1–4 选签，5–7 运算 / Z 撤销',
  cta: '摆上第一桌数字签',
  leaderboard: { normal: true, daily: false },
  rules: [
    '先选两张数字签，再点加、减或乘。两张签会换成一张结果签，也能继续参与运算。减法按先选减后选。',
    '必须合到只剩一张，且数字恰好等于目标。卡住时点「撤销」或按 Z，可退回上一步。',
    '鼠标和触屏点签即可。键盘用 1–4 选签，用 5、6、7 分别加、减、乘。第一桌只有加减。',
    '每桌配齐得 400 分，共三桌。150 秒到时按已完成的桌数结算。',
  ],
};
