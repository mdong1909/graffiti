// @ts-check
// Plain JS with JSDoc types: `appHead` in `./void.js` builds the title template with it, and Void
// loads void.config.ts with Node, which won't strip types from files under node_modules.

/**
 * What joins a page title's parts. A browser tab's title is plain text, with no layout to set
 * facts apart, so it's the one place they're joined with a middle dot, and only this file writes
 * it (`graffiti/no-separator-joins` fails one anywhere else).
 */
const PAGE_TITLE_JOINER = " · ";

/**
 * A page's title from its parts, most specific first, leaving out empty ones:
 * `pageTitle(["Inbox", "Bastion"])` is "Inbox · Bastion", and `pageTitle([query, "Search"])` is
 * "Search" with no query. Apps never write the separator themselves.
 *
 * @param {ReadonlyArray<string | null | undefined | false>} parts
 * @returns {string}
 */
export function pageTitle(parts) {
  return parts.filter(Boolean).join(PAGE_TITLE_JOINER);
}

/**
 * The parts of a title `pageTitle` joined, for code that reads `document.title` back and drops a
 * part, like the app's name.
 *
 * @param {string} title
 * @returns {Array<string>}
 */
export function pageTitleParts(title) {
  return title.split(PAGE_TITLE_JOINER);
}

/**
 * Every count in front of a title, with or without the space after it: the browser trims a
 * title as it reads it back, so "(1) " on a page with no title of its own reads as "(1)".
 */
const UNREAD_PREFIX = /^(?:\(\d+\)(?:\s+|$))+/;

/**
 * A tab's title with a count of what's unread or waiting in front, "(3) Inbox · Bastion", or
 * without one for none. Every count already there is replaced, so it can be applied to whatever
 * title the page last wrote. The result is trimmed and its spaces collapsed, as `document.title`
 * reads it back, so applying it again to its own result changes nothing. As a head's
 * `titleTemplate`, `withUnreadCount("%s", count)` wraps the whole title.
 *
 * @param {string} title
 * @param {number} count
 * @returns {string}
 */
export function withUnreadCount(title, count) {
  const plain = title.replaceAll(/\s+/g, " ").trim().replace(UNREAD_PREFIX, "");
  return count > 0 ? `(${count}) ${plain}`.trim() : plain;
}
