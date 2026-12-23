const EDITOR_PATH = /^\/esignature\/[^/]+\/edit\/?$/;

/**
 * The document editor fills the window and draws its own header and sidebar.
 */
export const shouldHideAppFrame = (path: string) => EDITOR_PATH.test(path);

const RECIPIENT_SIGNING_PATH = /^\/(sign|d)\/[^/]+\/?$/;

/**
 * The signing page itself is a full-screen view; the other recipient pages keep the header.
 */
export const shouldHideRecipientHeader = (path: string) => RECIPIENT_SIGNING_PATH.test(path);
