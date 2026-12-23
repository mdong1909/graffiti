/**
 * Secrets a host took out of a thread. Bastion's host replaces each secret it recognizes with
 * plain text naming its kind, `[redacted: Cloudflare API token]`, before anything leaves the
 * machine, so every place that shows a thread's text can meet one.
 *
 * Anyone can type the same words, so a mark is only words to draw. It never proves a host wrote
 * it, and nothing may link or look anything up from it.
 */

/** The mark as a pattern: the kind is 1 to 60 letters, digits, spaces, dots and hyphens. */
export const REDACTED_SECRET = /\[redacted: ([A-Za-z0-9 .-]{1,60})\]/g;

/** A stretch of text, or the kind of secret that was removed there. */
export type RedactedTextPart = { text: string } | { secret: string };

/** The text a removed secret of `kind` leaves in its place. */
export function redactedSecretText(kind: string): string {
  return `[redacted: ${kind}]`;
}

/** Whether text could hold a mark, for skipping the work of looking for one. */
export function mayHoldRedactedSecret(text: string): boolean {
  return text.includes("[redacted: ");
}

/** Text split around the secrets removed from it, in order. Text without one is a single part. */
export function redactedTextParts(text: string): Array<RedactedTextPart> {
  const parts: Array<RedactedTextPart> = [];
  let from = 0;
  for (const match of text.matchAll(REDACTED_SECRET)) {
    if (match.index > from) {
      parts.push({ text: text.slice(from, match.index) });
    }
    parts.push({ secret: match[1] ?? "" });
    from = match.index + match[0].length;
  }
  if (from < text.length || parts.length === 0) {
    parts.push({ text: text.slice(from) });
  }
  return parts;
}
