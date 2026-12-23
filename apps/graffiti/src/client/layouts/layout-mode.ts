/**
 * The layout treatment a page wants from the authenticated layout.
 *
 * - `'settings'`: the unified settings layout, in a frame as tall as the window, so its pages fill the space and
 *   scroll inside it.
 * - `null`: the default, a centred page that scrolls the window.
 */
export type LayoutMode = "settings" | null;

const SETTINGS_PATHS = [/^\/settings(\/|$)/, /^\/admin(\/|$)/];

const EDITOR_PATH = /^\/esignature\/[^/]+\/edit\/?$/;

export const getLayoutMode = (path: string): LayoutMode => {
  return SETTINGS_PATHS.some((pattern) => pattern.test(path)) ? "settings" : null;
};

/**
 * The document editor fills the window and draws its own header and sidebar.
 */
export const shouldHideAppFrame = (path: string) => EDITOR_PATH.test(path);

const RECIPIENT_SIGNING_PATH = /^\/(sign|d)\/[^/]+\/?$/;

/**
 * The signing page itself is a full-screen view; the other recipient pages keep the header.
 */
export const shouldHideRecipientHeader = (path: string) => RECIPIENT_SIGNING_PATH.test(path);
