/**
 * Finding directives (`:name[label]{key="value"}`) in Markdown source as Words reads them,
 * without parsing the Markdown: the lines of code fences, headings and tables, and the
 * directives in a line outside its code spans. `markReferenceLengths` and `markReferenceCards`
 * rewrite the source with these, so `<Markdown>` keeps no parser of its own.
 */

/** A directive's name and attributes, for working out which reference it is. */
export type DirectiveData = {
  name: string;
  label: string;
  attributes: Readonly<Record<string, string>>;
};

// The attribute grammar Words reads inside `{…}`: `key="value"`, `key='value'` or `key=value`.
export const ATTRIBUTE =
  /[ \t]*([A-Za-z_][\w-]*)(?:[ \t]*=[ \t]*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|((?:\\.|[^\s"'={}`\\])+)))?(?=[ \t]|$)/y;
const DIRECTIVE = /:([A-Za-z][\w-]*)\[((?:\\.|[^\]\\])*)\]\{((?:\\.|[^}\\])*)\}/g;
export const FENCE = /^ {0,3}(`{3,}|~{3,})/;
export const HEADING = /^ {0,3}#{1,6}(?:[ \t]|$)/;
const TABLE_DELIMITER = /^ *\|? *:?-+:? *(?:\| *:?-+:? *)*\|? *$/;
const UNESCAPE = /\\([!-/:-@[-`{-~])/g;

export type FoundDirective = {
  start: number;
  end: number;
  data: DirectiveData;
  /** The directive up to its attributes: `:name[label]`. */
  head: string;
  /** What's between its braces, as written. */
  body: string;
};

/** The directives in a line, outside its code spans. */
export function directivesIn(line: string): Array<FoundDirective> {
  const found: Array<FoundDirective> = [];
  for (const [start, text] of outsideCodeSpans(line)) {
    for (const match of text.matchAll(DIRECTIVE)) {
      const [whole, name = "", label = "", body = ""] = match;
      const attributes = parseAttributes(body);
      if (!attributes) {
        continue;
      }
      found.push({
        start: start + match.index,
        end: start + match.index + whole.length,
        head: whole.slice(0, whole.length - body.length - 2),
        body,
        data: { name, label: label.replaceAll(UNESCAPE, "$1"), attributes },
      });
    }
  }
  return found;
}

/** The stretches of a line between its code spans, each with where it starts. */
export function outsideCodeSpans(line: string): Array<[number, string]> {
  const parts: Array<[number, string]> = [];
  let from = 0;
  let at = 0;
  while (at < line.length) {
    if (line[at] !== "`") {
      at++;
      continue;
    }
    let run = at;
    while (line[run] === "`") {
      run++;
    }
    const ticks = line.slice(at, run);
    const close = findClosingRun(line, ticks, run);
    if (close === -1) {
      at = run;
      continue;
    }
    parts.push([from, line.slice(from, at)]);
    from = close + ticks.length;
    at = from;
  }
  parts.push([from, line.slice(from)]);
  return parts;
}

function findClosingRun(line: string, ticks: string, from: number): number {
  let at = line.indexOf(ticks, from);
  while (at !== -1) {
    const before = line[at - 1];
    const after = line[at + ticks.length];
    if (before !== "`" && after !== "`") {
      return at;
    }
    at = line.indexOf(ticks, at + 1);
  }
  return -1;
}

/** A directive's attributes as Words reads them, or null when Words wouldn't accept them. */
function parseAttributes(body: string): Record<string, string> | null {
  const fields: Record<string, string> = {};
  const text = body.trim();
  let at = 0;
  while (at < text.length) {
    ATTRIBUTE.lastIndex = at;
    const match = ATTRIBUTE.exec(text);
    if (!match?.[1] || match[1] === "label" || Object.hasOwn(fields, match[1])) {
      return null;
    }
    fields[match[1]] = (match[2] ?? match[3] ?? match[4] ?? "").replaceAll(UNESCAPE, "$1");
    at = ATTRIBUTE.lastIndex;
  }
  return fields;
}

/** The lines of GFM tables: a header row, its delimiter row, and the rows after it. */
export function tableLines(lines: ReadonlyArray<string>): Set<number> {
  const rows = new Set<number>();
  for (let index = 1; index < lines.length; index++) {
    const line = lines[index] ?? "";
    const header = lines[index - 1] ?? "";
    if (!line.includes("-") || !header.includes("|") || !TABLE_DELIMITER.test(line)) {
      continue;
    }
    rows.add(index - 1);
    rows.add(index);
    let next = index + 1;
    while (next < lines.length && (lines[next] ?? "").includes("|")) {
      rows.add(next);
      next++;
    }
    index = next - 1;
  }
  return rows;
}
