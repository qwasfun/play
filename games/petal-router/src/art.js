import { cloud, svg } from '@playground/game-sdk/art';

export const art = () =>
  svg(
    `<rect width="600" height="360" fill="#f5eee2"/>${cloud(88, 54, 0.34)}${cloud(506, 68, 0.28)}<path d="M0 278Q138 233 291 265t309-28v123H0Z" fill="#bed2b4"/><path d="M300 38v178M300 216 154 304M300 216l146 88" fill="none" stroke="#91a987" stroke-width="14" stroke-linecap="round"/><path d="M300 218l-54 30" stroke="#5f8266" stroke-width="20" stroke-linecap="round"/><circle cx="300" cy="218" r="12" fill="#edc66f"/><g><ellipse cx="296" cy="116" rx="27" ry="15" fill="#da8f77" transform="rotate(-24 296 116)"/><circle cx="302" cy="113" r="5" fill="#f4cf82"/></g><g stroke="#6f866f" stroke-width="5"><path d="M91 303h126l-10 44H101Z" fill="#d8a18d"/><path d="M383 303h126l-10 44H393Z" fill="#93b2b9"/></g><g fill="#fff7e9" font-family="system-ui,sans-serif" font-size="17" text-anchor="middle"><text x="154" y="332">珊瑚篮</text><text x="446" y="332">晨露篮</text></g><text x="300" y="349" fill="#5e685d" font-family="system-ui,sans-serif" font-size="18" text-anchor="middle">看清颜色，及时拨动叶门</text>`,
  );
