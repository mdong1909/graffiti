/**
 * Where an app's debug details come from: what the browser knows, named as the code reads it
 * (`{ name: "useCurrentUser()", value: state }`), and URLs whose JSON says what the server and
 * Cloudflare Access know about the user.
 */
export interface DebugDetailsSources {
  client: { name: string; value: unknown };
  urls: ReadonlyArray<string>;
}

/** The JSON a URL returns, pretty-printed, or the reason it couldn't be read. */
export async function fetchPrettyJson(url: string): Promise<string> {
  try {
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) {
      return `HTTP ${response.status}`;
    }
    return JSON.stringify(await response.json(), null, 2);
  } catch (error) {
    return error instanceof Error ? error.message : "Request failed";
  }
}

/**
 * The debug details as text: what the browser knows, then each URL's JSON, or "Loading…"
 * while `responses` (one per URL) is null.
 */
export function debugDetailsText(
  sources: DebugDetailsSources,
  responses: ReadonlyArray<string> | null,
): string {
  return [
    `// ${sources.client.name}\n${JSON.stringify(sources.client.value, null, 2)}`,
    ...sources.urls.map((url, index) => `// ${url}\n${responses?.[index] ?? "Loading…"}`),
  ].join("\n\n");
}

/**
 * The debug details once every URL has responded, for an error screen's Copy debug details
 * (`ErrorReporting`'s `debugContext`). It doesn't load the code viewer the modal draws them with.
 */
export async function readDebugDetails(sources: DebugDetailsSources): Promise<string> {
  return debugDetailsText(sources, await Promise.all(sources.urls.map(fetchPrettyJson)));
}
