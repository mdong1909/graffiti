/** The browser's Navigation API; undefined on the server and in browsers without it. */
export function navigationApi(): Navigation | undefined {
  // Not in every browser an app supports, whatever the types say.
  return typeof window === "undefined" ? undefined : window.navigation;
}

/**
 * The current history entry's key when it's for the page at `pathname`, else null. Void draws a new
 * page before it adds the page's entry, so for a moment the current one is still the page before's.
 */
export function entryKeyOf(pathname: string): string | null {
  const entry = navigationApi()?.currentEntry;
  return entry?.url && new URL(entry.url).pathname === pathname ? entry.key : null;
}
