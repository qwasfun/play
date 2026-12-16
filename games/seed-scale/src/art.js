import { cloud, svg } from '@playground/game-sdk/art';

export const art = () =>
  svg(
    `<rect width="600" height="360" fill="#f4eee3"/>${cloud(92, 42, 0.22)}<rect x="54" y="34" width="492" height="286" rx="44" fill="#d7e2c7"/><path d="M300 98v148" stroke="#6f7d67" stroke-width="12" stroke-linecap="round"/><path d="M154 164h292" stroke="#8a765f" stroke-width="12" stroke-linecap="round"/><path d="M154 164l-48 92h96zM446 164l-48 92h96z" fill="#f5d991" stroke="#8a765f" stroke-width="5" stroke-linejoin="round"/><path d="M252 274h96" stroke="#6f7d67" stroke-width="18" stroke-linecap="round"/><g fill="#d98072" stroke="#fff5dc" stroke-width="4"><path d="M116 220q-8-42 28-42t28 42q-4 28-28 28t-28-28z"/><path d="M428 220q-8-42 28-42t28 42q-4 28-28 28t-28-28z"/></g><g fill="#fff0b2"><circle cx="137" cy="210" r="4"/><circle cx="148" cy="222" r="4"/><circle cx="449" cy="210" r="4"/><circle cx="460" cy="222" r="4"/></g><rect x="188" y="302" width="224" height="34" rx="17" fill="#fff9e9"/><text x="300" y="325" fill="#59655d" font-family="system-ui,sans-serif" font-size="15" text-anchor="middle">两次称量，留下一条答案</text>`,
  );
