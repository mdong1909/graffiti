/**
 * Shortcodes written as text, `:fire:` or `:ph-rocket:`, wrapped in an island so the app can draw
 * each as what it names (`markShortcodes`). `<Markdown>` leaves them as text; an app that draws
 * shortcodes runs this over the source first, as it does `markIslandLengths`. Code, existing
 * directives, and colons inside words, times, and URLs are left alone. The island gets the
 * shortcode as its label, so wherever it isn't drawn, it reads as written.
 */
import { directivesIn, FENCE, outsideCodeSpans } from "./markdownDirectives.ts";

// A shortcode standing on its own: not part of a word, a time (`10:30:00`), or a path.
const SHORTCODE = /(?<![\w:/\\])(:[a-z0-9_+-]+:)(?![\w:])/g;
const INDENTED = /^(?: {4}|\t)/;

/** `markdown` with each shortcode in its prose as `:<island>[:name:]{}`. */
export function markShortcodes(markdown: string, island: string): string {
  if (!markdown.includes(":")) {
    return markdown;
  }
  let fence: string | null = null;
  let indentedCode = false;
  let previousBlank = true;
  const lines = markdown.split("\n").map((line) => {
    const fenceMatch = FENCE.exec(line);
    const blank = line.trim() === "";
    if (fence !== null) {
      if (
        fenceMatch?.[1] &&
        fenceMatch[1][0] === fence[0] &&
        fenceMatch[1].length >= fence.length
      ) {
        fence = null;
      }
      previousBlank = blank;
      return line;
    }
    if (fenceMatch?.[1]) {
      fence = fenceMatch[1];
      previousBlank = false;
      return line;
    }
    indentedCode = !blank && INDENTED.test(line) && (previousBlank || indentedCode);
    previousBlank = blank;
    return indentedCode ? line : markLine(line, island);
  });
  return lines.join("\n");
}

function markLine(line: string, island: string): string {
  if (!line.includes(":")) {
    return line;
  }
  const directives = directivesIn(line);
  let out = "";
  let last = 0;
  for (const [start, text] of outsideCodeSpans(line)) {
    for (const match of text.matchAll(SHORTCODE)) {
      const at = start + match.index;
      const code = match[1] ?? "";
      if (directives.some((directive) => at >= directive.start && at < directive.end)) {
        continue;
      }
      out += `${line.slice(last, at)}:${island}[${code.replaceAll("_", String.raw`\_`)}]{}`;
      last = at + code.length;
    }
  }
  return last === 0 ? line : out + line.slice(last);
}
