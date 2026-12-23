import { ATTRIBUTE, directivesIn, FENCE, HEADING, tableLines } from "./markdownDirectives.ts";
import type { DirectiveData, FoundDirective } from "./markdownDirectives.ts";

export type { DirectiveData };

/**
 * How long each reference in a document draws: `full` (mark, title, qualifier) or `compact`
 * (mark and short id). The renderer decides, never the author: the first mention of a
 * reference is full and later mentions of it are compact, so a page that names the same pull
 * request five times says what it is once. A reference somewhere tight (a heading, a table
 * cell) is compact, and a compact surface (a hover card, a search row) makes them all compact.
 *
 * `<Markdown>` runs it over the source (`markReferenceLengths`) and the editor over its
 * document (`islandNode`), so both agree.
 */
export type ReferenceLength = "full" | "compact";

export type ReferenceSpot = {
  /** Which reference it is, the same for every mention of it; null for anything else. */
  key: string | null;
  /** Somewhere tight, like a heading or a table cell. */
  tight?: boolean | undefined;
};

/**
 * The length of each reference, in document order; null for spots that aren't references. A
 * mention in a tight spot doesn't count as the first, since it didn't say what the reference is.
 */
export function referenceLengths(
  spots: ReadonlyArray<ReferenceSpot>,
  surface: ReferenceLength,
): Array<ReferenceLength | null> {
  const seen = new Set<string>();
  return spots.map(({ key, tight = false }) => {
    if (key === null) {
      return null;
    }
    if (surface === "compact" || tight || seen.has(key)) {
      return "compact";
    }
    seen.add(key);
    return "full";
  });
}

/** The attribute `<Markdown>` passes a reference's length to its island in. */
export const LENGTH_ATTRIBUTE = "length";

/**
 * `markdown` with each reference that should be compact carrying `length="compact"`, for its
 * island to read, and any `length` an author wrote removed, so authors have no say. `keyOf`
 * says which reference a directive is (null for one that isn't, like an emoji). Code blocks and
 * code spans are left alone; headings and table rows are tight.
 */
export function markReferenceLengths(
  markdown: string,
  keyOf: (directive: DirectiveData) => string | null,
  surface: ReferenceLength,
): string {
  if (!markdown.includes(":")) {
    return markdown;
  }
  const lines = markdown.split("\n");
  const tables = tableLines(lines);
  const found: Array<FoundDirective & { tight: boolean }> = [];
  let fence: string | null = null;
  let offset = 0;
  for (const [index, line] of lines.entries()) {
    const fenceMatch = FENCE.exec(line);
    if (fence !== null) {
      if (
        fenceMatch?.[1] &&
        fenceMatch[1][0] === fence[0] &&
        fenceMatch[1].length >= fence.length
      ) {
        fence = null;
      }
    } else if (fenceMatch?.[1]) {
      fence = fenceMatch[1];
    } else {
      const tight = HEADING.test(line) || tables.has(index);
      for (const directive of directivesIn(line)) {
        found.push({
          ...directive,
          start: offset + directive.start,
          end: offset + directive.end,
          tight,
        });
      }
    }
    offset += line.length + 1;
  }
  const lengths = referenceLengths(
    found.map((directive) => ({ key: keyOf(directive.data), tight: directive.tight })),
    surface,
  );
  let out = "";
  let last = 0;
  for (const [index, directive] of found.entries()) {
    const length = lengths[index] ?? null;
    const authored = LENGTH_ATTRIBUTE in directive.data.attributes;
    // Compact everywhere on a compact surface comes from the surface itself; mark only what
    // differs from it.
    const mark = length === "compact" && surface === "full";
    if (!mark && !authored) {
      continue;
    }
    const body = withoutLength(directive.body);
    const attributes = mark ? `${body}${body ? " " : ""}${LENGTH_ATTRIBUTE}="compact"` : body;
    out += markdown.slice(last, directive.start) + `${directive.head}{${attributes}}`;
    last = directive.end;
  }
  return last === 0 ? markdown : out + markdown.slice(last);
}

/** A directive's attribute text without its `length`, everything else as written. */
function withoutLength(body: string): string {
  const kept: Array<string> = [];
  const text = body.trim();
  let at = 0;
  while (at < text.length) {
    ATTRIBUTE.lastIndex = at;
    const match = ATTRIBUTE.exec(text);
    if (!match) {
      return text;
    }
    if (match[1] !== LENGTH_ATTRIBUTE) {
      kept.push(match[0].trim());
    }
    at = ATTRIBUTE.lastIndex;
  }
  return kept.join(" ");
}
