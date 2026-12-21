import { cloud, svg } from '@playground/game-sdk/art';

export const art = () =>
  svg(
    `<rect width="600" height="360" fill="#f3eee2"/>${cloud(90, 58, 0.12)}${cloud(500, 72, 0.1)}<rect x="42" y="34" width="516" height="286" rx="48" fill="#173f3b"/><g fill="#f6d47b"><circle cx="128" cy="92" r="4"/><circle cx="470" cy="106" r="5"/><circle cx="92" cy="218" r="3"/><circle cx="510" cy="238" r="4"/></g><circle cx="300" cy="166" r="78" fill="none" stroke="#f3cd72" stroke-width="18" opacity=".28"/><circle cx="300" cy="166" r="48" fill="#ffe49a" opacity=".72"/><circle cx="300" cy="166" r="24" fill="#fff7d1"/><path d="M282 151Q252 126 238 154Q258 166 282 170M318 151Q348 126 362 154Q342 166 318 170" fill="#86b48a"/><rect x="114" y="270" width="372" height="18" rx="9" fill="#315e52"/><rect x="246" y="270" width="108" height="18" rx="9" fill="#f0c96f"/><circle cx="318" cy="279" r="13" fill="#fff8dd" stroke="#e3a75e" stroke-width="5"/><rect x="165" y="304" width="270" height="34" rx="17" fill="#fff8e8"/><text x="300" y="327" fill="#53645e" font-family="system-ui,sans-serif" font-size="15" text-anchor="middle">按住变亮，松开变暗</text>`,
  );
