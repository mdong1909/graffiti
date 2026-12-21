/**
 * The layout treatment a page wants from the authenticated layout.
 *
 * - `'settings'`: the full-height unified settings layout, with a full-width app header and a
 *   viewport-height flex column so the settings shell fills the space and scrolls inside.
 * - `null`: the default, a centred page container in normal flow.
 */
export type LayoutMode = 'settings' | null;

const SETTINGS_PATHS = [
  /^\/settings(\/|$)/,
  /^\/admin(\/|$)/,
  /^\/o\/[^/]+\/settings(\/|$)/,
  /^\/t\/[^/]+\/settings(\/|$)/,
];

const EDITOR_PATH = /^\/t\/[^/]+\/documents\/[^/]+\/edit\/?$/;

/**
 * Replaces React Router's route `handle` flags (`layoutMode`, `hideAppHeader`): every page under
 * these prefixes used to set `layoutMode: 'settings'`.
 */
export const getLayoutMode = (path: string): LayoutMode => {
  return SETTINGS_PATHS.some((pattern) => pattern.test(path)) ? 'settings' : null;
};

/**
 * The document editor draws its own header.
 */
export const shouldHideAppHeader = (path: string) => EDITOR_PATH.test(path);

const RECIPIENT_SIGNING_PATH = /^\/(sign|d)\/[^/]+\/?$/;

/**
 * The signing page itself is a full-screen view; the other recipient pages keep the header.
 */
export const shouldHideRecipientHeader = (path: string) => RECIPIENT_SIGNING_PATH.test(path);
