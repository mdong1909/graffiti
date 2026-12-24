const ALLOWED_PROTOCOLS = new Set(["http", "https"]);

/**
 * Returns true only when `value` parses as an absolute URL using the http or
 * https protocol.
 *
 * Zod's `.url()` accepts any parseable URL, including non-web schemes. Use this
 * to restrict user-supplied URLs to http(s) before they are stored or rendered
 * as a link.
 */
export const isHttpUrl = (value: string) => {
  try {
    const url = new URL(value);

    return ALLOWED_PROTOCOLS.has(url.protocol.slice(0, -1).toLowerCase());
  } catch {
    return false;
  }
};
