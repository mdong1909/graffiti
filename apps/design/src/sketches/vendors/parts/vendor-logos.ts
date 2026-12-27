const draw = (background: string, shape: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${background}"/>${shape}</svg>`,
  )}`;

const LIFTS = draw("#1f3fae", '<path d="M16 5l7 9H9zM16 27l-7-9h14z" fill="#fff"/>');

/** Made-up logos by vendor. One without a logo keeps its initials. */
export const VENDOR_LOGOS: Readonly<Record<string, string>> = {
  drip: draw("#0b7285", '<path d="M16 5c5 7 8 10 8 14a8 8 0 0 1-16 0c0-4 3-7 8-14z" fill="#fff"/>'),
  extinguish: draw(
    "#c92a2a",
    '<path d="M17 4c1 6 8 8 8 15a9 9 0 0 1-18 0c0-4 2-6 4-8 0 3 1 4 3 5 0-5 0-8 3-12z" fill="#ffe066"/>',
  ),
  gatekeep: draw(
    "#212529",
    '<path d="M7 25V13a9 9 0 0 1 18 0v12h-5V13a4 4 0 0 0-8 0v12z" fill="#fcc419"/>',
  ),
  leafy: draw("#ebfbee", '<path d="M6 26C5 12 13 5 27 5c0 14-7 21-17 18l-2 4z" fill="#2b8a3e"/>'),
  splash: draw(
    "#e7f5ff",
    '<path d="M4 13q4-5 8 0t8 0 8 0M4 21q4-5 8 0t8 0 8 0" fill="none" stroke="#1971c2" stroke-width="3.5" stroke-linecap="round"/>',
  ),
  "up-and-down": LIFTS,
  "up-and-down-twice": LIFTS,
};
