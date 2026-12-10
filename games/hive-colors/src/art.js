import { cloud, svg } from '@playground/game-sdk/art';

export const art = () =>
  svg(
    `<rect width="600" height="360" fill="#f4eddf"/>${cloud(88, 62, 0.34)}${cloud(505, 72, 0.28)}<circle cx="508" cy="48" r="25" fill="#efc970"/><path d="M0 286Q128 238 286 272t314-20v108H0Z" fill="#bdd1b5"/><g stroke="#fff8e8" stroke-width="6"><path d="M300 72l52 30v60l-52 30-52-30v-60Z" fill="#dd8f79"/><path d="M352 102l52 30v60l-52 30-52-30v-60Z" fill="#89a985"/><path d="M248 102l52 30v60l-52 30-52-30v-60Z" fill="#82a9b0"/><path d="M300 192l52 30v60l-52 30-52-30v-60Z" fill="#dd8f79"/><path d="M196 132l52 30v60l-52 30-52-30v-60Z" fill="#89a985"/><path d="M404 132l52 30v60l-52 30-52-30v-60Z" fill="#82a9b0"/></g><g fill="#f3cf6f" stroke="#866b35" stroke-width="3"><circle cx="300" cy="132" r="11"/><circle cx="404" cy="192" r="11"/></g><text x="300" y="340" fill="#5e685d" font-family="system-ui,sans-serif" font-size="20" text-anchor="middle">邻居不撞色，蜂房就会亮起来</text>`,
  );
