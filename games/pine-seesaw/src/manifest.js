import { LIMIT } from './mechanics.js';

export const manifest = {
  id: 'pine-seesaw',
  title: '松果跷板',
  english: 'PINECONE PERCH',
  category: '惯性操控',
  tag: '动手',
  duration: '约半分钟',
  limit: LIMIT,
  extraLabel: '停稳进度',
  leaderboard: { normal: true, daily: false },
  targetText: '轻倾木板，让滚动的松果停在金色软垫上',
  icon: '◆',
  description: '一枚松果、一块会摇晃的木板。轻轻倾斜，再松手等它在金色软垫上停稳。',
  controls: '按住左右按钮或 ← → / A D 倾斜 · 松手回平',
  cta: '放上第一枚松果',
  rules: [
    '按住一侧压低木板。松果会越滚越快，松手后还会滑一段。空心菱形标出此刻松手后的停点。',
    '按住画布下方的左倾或右倾按钮，也可按住左右键或 A/D。轻轻反向倾斜可以刹住松果。',
    '松果在金色软垫内慢下来并保持 0.65 秒得 200 分。每枚有 9 秒，滚出木板或超时都算一次失误。停好六枚、失误三次或 60 秒到时结算。',
  ],
};
