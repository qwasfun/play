import { cloud, svg } from '@playground/game-sdk/art';

export const art = () =>
  svg(
    `<rect width="600" height="360" fill="#f5eee3"/>${cloud(88, 48, 0.18)}${cloud(492, 62, 0.14)}<rect x="42" y="36" width="516" height="284" rx="48" fill="#dbe6cf"/><path d="M120 270Q300 72 480 270" fill="none" stroke="#fff7d5" stroke-width="8" stroke-linecap="round" stroke-dasharray="10 16"/><g transform="translate(121 270) rotate(-14)"><path d="M-72 5Q-8-58 79-10Q24 58-72 5" fill="#7da478"/><path d="M-55 3Q5-5 63-10" fill="none" stroke="#e7edcf" stroke-width="5"/></g><g transform="translate(479 270) rotate(14)"><path d="M72 5Q8-58-79-10Q-24 58 72 5" fill="#7da478"/><path d="M55 3Q-5-5-63-10" fill="none" stroke="#e7edcf" stroke-width="5"/></g><path d="M300 92Q326 132 300 157Q274 132 300 92" fill="#75a8c2" stroke="#fff9e8" stroke-width="5"/><g fill="#e9b48f"><circle cx="92" cy="112" r="12"/><circle cx="510" cy="130" r="10"/></g><rect x="165" y="309" width="270" height="33" rx="17" fill="#fff8e8"/><text x="300" y="331" fill="#5c665e" font-family="system-ui,sans-serif" font-size="15" text-anchor="middle">看准落点，拍下对应叶片</text>`,
  );
