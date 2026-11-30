import { cloud, svg } from '@playground/game-sdk/art';

export const art = () =>
  svg(
    `<rect width="600" height="360" fill="#f4eadb"/>${cloud(92, 64, 0.5)}${cloud(493, 88, 0.35)}<circle cx="510" cy="58" r="27" fill="#efc66d"/><path d="M0 284Q130 245 278 278t322-12v94H0Z" fill="#a8c6a0"/><g stroke="#826f55" stroke-width="8" stroke-linecap="round"><path d="M150 130v166M300 130v166M450 130v166"/><path d="M88 298h124M238 298h124M388 298h124"/></g><g transform="translate(150 276)"><rect x="-67" y="-25" width="134" height="30" rx="13" fill="#d89178"/><rect x="-55" y="-59" width="110" height="30" rx="13" fill="#e7b978"/><rect x="-42" y="-93" width="84" height="30" rx="13" fill="#9fc5a4"/></g><g transform="translate(450 115)" fill="none" stroke="#efc66d" stroke-width="7"><circle r="35"/><path d="M0-45v90M-45 0h90" opacity=".35"/></g><path d="M222 211q78-62 156 0" fill="none" stroke="#fff8dd" stroke-width="5" stroke-linecap="round" stroke-dasharray="4 14"/><text x="300" y="338" fill="#655e55" font-family="system-ui,sans-serif" font-size="19" text-anchor="middle">小盆在上，大盆在下</text>`,
  );
