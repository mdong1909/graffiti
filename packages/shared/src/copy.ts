/** The words for a copy that failed, shared by `CopyButton` and menu items that copy. */
export const COPY_REFUSED = "Couldn’t copy. The browser blocked the clipboard.";

/**
 * Writes `text` to the clipboard, resolving to whether the browser allowed it. It refuses over
 * plain HTTP (where there's no `navigator.clipboard`), without permission, and while the page
 * isn't focused. For a button, use `CopyButton`, which says how it went; this is for menu items
 * and other places that say it themselves.
 */
export async function copyText(
  text: string,
  clipboard: Pick<Clipboard, "writeText"> | undefined = globalThis.navigator?.clipboard,
): Promise<boolean> {
  if (!clipboard) {
    return false;
  }
  try {
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
