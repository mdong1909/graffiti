/**
 * What an error screen says about a failure, in plain words, from the thrown message, for the
 * kinds it knows; null for anything else, where the title already says it failed and a raw
 * message means nothing to most people (development shows it beside this).
 */
export function failureSummary(message: string | null | undefined, area: string): string | null {
  const text = message ?? "";
  if (/hydration snapshot is missing/i.test(text)) {
    return `${area} couldn’t load all of its data.`;
  }
  if (
    /Failed to load url|Cannot find module|Failed to fetch dynamically imported module|Importing a module script failed|does not provide an export|is not a function/i.test(
      text,
    )
  ) {
    return `Part of the app’s code didn’t load, usually because it just changed.`;
  }
  if (/fetch failed|terminated|ECONNRESET|NetworkError|Failed to fetch|Load failed/i.test(text)) {
    return `The server stopped responding while loading ${area.toLowerCase()}.`;
  }
  return null;
}

/** An error screen's message: what failed, when it's a kind `failureSummary` knows, then what to do. */
export function failureMessage(message: string | null | undefined, area: string, contact?: string) {
  const summary = failureSummary(message, area);
  return summary ? `${summary} ${reportMessage(contact)}` : reportMessage(contact);
}

/** Who to tell when an app names nobody (`ErrorReporting`'s `contact`). */
export const DEFAULT_CONTACT = "the team that runs this app";

/** What to do about an unexpected failure, naming who to tell: "the Graffiti team". */
export function reportMessage(contact: string = DEFAULT_CONTACT): string {
  return `Try again. If it keeps failing, copy the debug details and send them to ${contact}.`;
}

/**
 * The text Copy debug details puts on the clipboard: what failed, where and when, the error,
 * and then whatever the app adds (`context`), such as who's signed in.
 */
export function errorDebugText({
  reference,
  status,
  url,
  at,
  message,
  stack,
  context,
}: {
  reference: string | null;
  status: number | null;
  url: string;
  at: Date;
  message: string;
  stack: string | null;
  context: string | null;
}): string {
  const lines = [
    reference ? `Reference: ${reference}` : null,
    `Page: ${url}`,
    status === null ? null : `Status: ${status}`,
    `Time: ${at.toISOString()}`,
    `Error: ${message}`,
    stack ? `\n${stack}` : null,
  ].filter((line) => line !== null);
  return context ? `${lines.join("\n")}\n\n${context}` : lines.join("\n");
}
