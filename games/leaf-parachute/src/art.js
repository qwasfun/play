import { cloud, svg } from '@playground/game-sdk/art';

export const art = () =>
  svg(
    `<rect width="600" height="360" fill="#f4eadb"/>${cloud(86, 58, 0.55)}${cloud(482, 92, 0.38)}<circle cx="508" cy="57" r="27" fill="#efc66d"/><path d="M0 292Q136 255 276 280t324-15v95H0Z" fill="#a8c6a0"/><g fill="#86a979"><path d="M0 176h204q28 0 42 20-15 22-44 22H0Z"/><path d="M600 176H396q-28 0-42 20 15 22 44 22h202Z"/></g><g transform="translate(300 105)"><path d="M-55 5Q0-53 55 5Q27-4 0 19-27-4-55 5Z" fill="#dbe4b8" stroke="#78956e" stroke-width="6"/><path d="M0 17v45" stroke="#826b50" stroke-width="5" stroke-linecap="round"/><circle cy="68" r="14" fill="#edb56e"/><circle cy="68" r="5" fill="#fff6d7"/></g><g transform="translate(300 300)"><ellipse rx="81" ry="22" fill="#71996f"/><g fill="#ef9e9d"><circle cx="-34" r="24"/><circle cx="0" cy="-8" r="27"/><circle cx="35" r="24"/></g><circle cy="3" r="20" fill="#efc66d"/></g><path d="M300 169v95" stroke="#fff8dd" stroke-width="5" stroke-linecap="round" stroke-dasharray="3 14"/><text x="300" y="343" fill="#655e55" font-family="system-ui,sans-serif" font-size="19" text-anchor="middle">顺着风，轻轻穿过花篱</text>`,
  );
