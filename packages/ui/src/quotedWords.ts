/** The pairs of quote marks people type around a whole note. */
const QUOTE_PAIRS = [
  ["“", "”"],
  ['"', '"'],
  ["‘", "’"],
  ["'", "'"],
] as const;

/**
 * A note's words without the quote marks someone typed around all of it, since `QuotedNote` draws
 * its own. Marks around only a part stay: “Slow” and “flaky” keeps its four.
 */
export function notedWords(note: string): string {
  const words = note.trim();
  for (const [open, close] of QUOTE_PAIRS) {
    if (words.length > 1 && words.startsWith(open) && words.endsWith(close)) {
      const inside = words.slice(1, -1);
      return inside.includes(open) || inside.includes(close) ? words : inside.trim();
    }
  }
  return words;
}

/** A note in quote marks, on one line, with any quote inside it in single ones. */
export function inlineQuote(note: string): string {
  const words = notedWords(note)
    .replaceAll(/\s*\n\s*/g, " ")
    .replaceAll(/"([^"]*)"/g, "‘$1’")
    .replaceAll("“", "‘")
    .replaceAll("”", "’");
  return `“${words}”`;
}
