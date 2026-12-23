/**
 * A page's title from its parts, most specific first, leaving out empty ones:
 * `pageTitle(["Inbox", "Bastion"])` is "Inbox · Bastion", and `pageTitle([query, "Search"])` is
 * "Search" with no query. Apps never write the separator themselves.
 *
 * @param {ReadonlyArray<string | null | undefined | false>} parts
 * @returns {string}
 */
export declare function pageTitle(parts: ReadonlyArray<string | null | undefined | false>): string;
/**
 * The parts of a title `pageTitle` joined, for code that reads `document.title` back and drops a
 * part, like the app's name.
 *
 * @param {string} title
 * @returns {Array<string>}
 */
export declare function pageTitleParts(title: string): Array<string>;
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
export declare function withUnreadCount(title: string, count: number): string;
