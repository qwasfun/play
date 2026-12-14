import { cloud, svg } from '@playground/game-sdk/art';

export const art = () =>
  svg(
    `<rect width="600" height="360" fill="#f4eee3"/>${cloud(92, 48, 0.24)}<rect x="52" y="38" width="496" height="278" rx="44" fill="#c5d9c3"/><g stroke-linecap="round" stroke-width="7" fill="none"><path d="M142 237L238 100L402 237L465 116L316 284L142 237" stroke="#6f9a82"/><path d="M238 100L465 116" stroke="#cf776d"/><path d="M402 237L142 237" stroke="#cf776d"/></g><g stroke="#f8fbef" stroke-width="4"><circle cx="142" cy="237" r="27" fill="#9fc7bf"/><circle cx="238" cy="100" r="27" fill="#9cb9cf"/><circle cx="402" cy="237" r="27" fill="#b8c99e"/><circle cx="465" cy="116" r="27" fill="#9fc7bf"/><circle cx="316" cy="284" r="27" fill="#f0c978"/></g><g fill="#fff" opacity=".55"><circle cx="132" cy="227" r="7"/><circle cx="228" cy="90" r="7"/><circle cx="392" cy="227" r="7"/><circle cx="455" cy="106" r="7"/><circle cx="306" cy="274" r="7"/></g><rect x="190" y="320" width="220" height="30" rx="15" fill="#fff8e7"/><text x="300" y="341" fill="#59655d" font-family="system-ui,sans-serif" font-size="15" text-anchor="middle">拖开红线，留住晨光</text>`,
  );
