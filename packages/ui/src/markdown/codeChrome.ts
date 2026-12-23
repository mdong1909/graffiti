/**
 * What a code view shows around its code, worked out from its props and length alone, so the
 * server's HTML for a Markdown fence (`codeFences.ts`) and `<CodeBlock>` agree, and tests can
 * check it without rendering anything.
 */

/** Up to this many lines, no line numbers: you can count them. */
export const NUMBERS_FROM = 10;
/** Taller than this, a view shows this many lines and fades out under Show all. */
export const MAX_LINES = 24;
/**
 * Pierre's spacing unit, `--diffs-gap-block` and `--diffs-gap-inline` (8px by default): the
 * padding above and below the code, beside it, and around folds. Set to the `sm` spacing the
 * app's own headers and cards use.
 */
export const GAP = 12;
export const HEADER_HEIGHT = 36;
/** A fold in a diff: a row a little taller than a line, so its arrows have room. */
export const FOLD_HEIGHT = 28;
/**
 * Show all draws every line, up to this many; past it, Show all and Find both make the view a
 * scroller of `SCROLL_LINES`, where Pierre draws only the rows in sight and can jump to matches.
 */
export const ALL_LINES = 2000;
export const SCROLL_LINES = 30;

/**
 * Display names for the languages a fence or caller names, and a file name whose type gives
 * Pierre the language and the icon. Any other language shows as written, with an icon from a
 * file of that extension.
 */
const LANGUAGES: ReadonlyMap<string, { name: string; file: string }> = new Map(
  Object.entries({
    ts: { name: "TypeScript", file: "snippet.ts" },
    typescript: { name: "TypeScript", file: "snippet.ts" },
    tsx: { name: "TSX", file: "snippet.tsx" },
    js: { name: "JavaScript", file: "snippet.js" },
    javascript: { name: "JavaScript", file: "snippet.js" },
    jsx: { name: "JSX", file: "snippet.jsx" },
    json: { name: "JSON", file: "snippet.json" },
    jsonc: { name: "JSON", file: "snippet.jsonc" },
    yaml: { name: "YAML", file: "snippet.yaml" },
    yml: { name: "YAML", file: "snippet.yaml" },
    toml: { name: "TOML", file: "snippet.toml" },
    sh: { name: "Shell", file: "snippet.sh" },
    bash: { name: "Shell", file: "snippet.sh" },
    shell: { name: "Shell", file: "snippet.sh" },
    zsh: { name: "Shell", file: "snippet.sh" },
    console: { name: "Shell", file: "snippet.sh" },
    python: { name: "Python", file: "snippet.py" },
    py: { name: "Python", file: "snippet.py" },
    go: { name: "Go", file: "snippet.go" },
    rust: { name: "Rust", file: "snippet.rs" },
    rs: { name: "Rust", file: "snippet.rs" },
    sql: { name: "SQL", file: "snippet.sql" },
    graphql: { name: "GraphQL", file: "snippet.graphql" },
    html: { name: "HTML", file: "snippet.html" },
    css: { name: "CSS", file: "snippet.css" },
    md: { name: "Markdown", file: "snippet.md" },
    markdown: { name: "Markdown", file: "snippet.md" },
    diff: { name: "Diff", file: "snippet.diff" },
    dockerfile: { name: "Dockerfile", file: "Dockerfile" },
    java: { name: "Java", file: "snippet.java" },
    kotlin: { name: "Kotlin", file: "snippet.kt" },
    ruby: { name: "Ruby", file: "snippet.rb" },
    rb: { name: "Ruby", file: "snippet.rb" },
    c: { name: "C", file: "snippet.c" },
    cpp: { name: "C++", file: "snippet.cpp" },
    lua: { name: "Lua", file: "snippet.lua" },
    php: { name: "PHP", file: "snippet.php" },
    swift: { name: "Swift", file: "snippet.swift" },
    xml: { name: "XML", file: "snippet.xml" },
    mermaid: { name: "Mermaid", file: "diagram.mmd" },
    ini: { name: "INI", file: "snippet.ini" },
  }),
);

/** Fence languages that mean no language at all. */
const PLAIN = new Set(["", "text", "txt", "plain", "plaintext"]);

/** A language's display name and the file name that gives Pierre its type, or undefined for plain text. */
export function languageOf(lang: string | undefined) {
  const key = lang?.trim().toLowerCase() ?? "";
  if (PLAIN.has(key)) {
    return undefined;
  }
  return (
    LANGUAGES.get(key) ??
    (/^[\w+#-]+$/.test(key) ? { name: key, file: `snippet.${key}` } : undefined)
  );
}

export type CodeChromeInput = {
  contents: string;
  /**
   * The file's name: shown in monospace with its icon, and offered for Download unless the code
   * is an excerpt. Its extension picks the language when there's no `lang`.
   */
  name?: string | undefined;
  /** The language, which wins over the file name's extension. */
  lang?: string | undefined;
  /** A label, like "Before": shown beside the file name, or alone. Never picks the language. */
  title?: string | undefined;
  /** The block's name in the address when lines are selected (`lineSelection.ts`). */
  block?: string | undefined;
  /** The first line's number, for an excerpt of a file. */
  startLine?: number | undefined;
};

export function lineCount(contents: string): number {
  return contents.replace(/\n$/, "").split("\n").length;
}

/**
 * The height of `lines` rows of code with Pierre's padding above and below, as CSS: a row is the
 * person's code size (`--graffiti-code-font-size`, 12px by default) at Pierre's 1.6.
 */
export function codeHeight(lines: number): string {
  return `calc(${lines} * var(--graffiti-code-font-size) * 1.6 + ${GAP * 2}px)`;
}

/**
 * Everything a code view shows around the code. A header only when it has something to say
 * beyond the language: a file's name, or Find for long code. Otherwise the language and Copy sit
 * in the corner. Line numbers, and so line selection, from `NUMBERS_FROM` lines, or on any excerpt
 * that starts past line 1, since there the numbers say where it is.
 */
export function codeChrome({ contents, name, lang, title, block, startLine = 1 }: CodeChromeInput) {
  const lines = lineCount(contents);
  const language = languageOf(lang);
  // A language given explicitly wins, even "text"; the file name's extension is the fallback.
  const explicit = Boolean(lang?.trim());
  const long = lines > MAX_LINES;
  return {
    lines,
    long,
    numbers: lines >= NUMBERS_FROM || startLine !== 1,
    /** The first line's number: 1 unless it's an excerpt. */
    startLine,
    header: Boolean(name ?? title) || long,
    label: name ?? title ?? language?.name,
    /** A title shown beside the file name. */
    caption: name ? title : undefined,
    /** File names and paths in monospace, selectable; titles and language names in the UI font. */
    mono: Boolean(name),
    /** The file name Pierre reads the language from and the icon is picked by. */
    file: explicit ? (language?.file ?? "snippet.txt") : (name ?? "snippet.txt"),
    icon: Boolean(explicit ? language : name),
    find: long,
    /** An excerpt isn't the whole file, so only the whole file is offered for Download. */
    download: startLine === 1 ? name : undefined,
    block: block ?? name ?? title ?? "code",
  };
}

export type CodeChrome = ReturnType<typeof codeChrome>;

/** What the count beside Find's input says. */
export function findCount(state: {
  text: string;
  matchCount: number;
  currentMatchIndex?: number | undefined;
  searching?: boolean | undefined;
}): string {
  if (!state.text) {
    return "";
  }
  if (state.matchCount === 0) {
    return state.searching ? "Searching…" : "No results";
  }
  return state.currentMatchIndex === undefined
    ? `${state.matchCount} ${state.matchCount === 1 ? "result" : "results"}`
    : `${state.currentMatchIndex + 1} of ${state.matchCount}`;
}

/**
 * What a diff's header says about a patch: the file's path, lines added and removed, and the
 * highest line number a hunk reaches on either side, which sets the gutter's width.
 */
export function patchSummary(patch: string) {
  let lastLine = 0;
  for (const match of patch.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
    const [, oldStart, oldCount = "1", newStart, newCount = "1"] = match;
    lastLine = Math.max(
      lastLine,
      Number(oldStart) + Number(oldCount) - 1,
      Number(newStart) + Number(newCount) - 1,
    );
  }
  const path = /^\+\+\+ b\/(.+)$/m.exec(patch)?.[1] ?? /^--- a\/(.+)$/m.exec(patch)?.[1] ?? "";
  let added = 0;
  let removed = 0;
  for (const line of patch.split("\n")) {
    if (line.startsWith("+") && !line.startsWith("+++")) {
      added++;
    } else if (line.startsWith("-") && !line.startsWith("---")) {
      removed++;
    }
  }
  return { path, added, removed, lastLine };
}

/** A row of `<PlainCode>`: a line of code with its number, or a fold between a diff's hunks. */
export type PlainCodeRow = { text: string; number: number } | "fold";

/**
 * A patch's rows as a unified diff shows them, for `<PlainCode>` while Pierre draws it: each
 * line's text without its `+`, `-`, or space, numbered on its own side, and a fold before a hunk
 * where lines are left out. `foldAfter` adds one after the last hunk, as Pierre draws when it can
 * load the rest of the file.
 */
export function patchPlainRows(patch: string, foldAfter = false): Array<PlainCodeRow> {
  const rows: Array<PlainCodeRow> = [];
  let oldLine = 0;
  let newLine = 0;
  let inHunk = false;
  for (const line of patch.split("\n")) {
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (hunk) {
      oldLine = Number(hunk[1]);
      newLine = Number(hunk[2]);
      if (rows.length > 0 || newLine > 1) {
        rows.push("fold");
      }
      inHunk = true;
    } else if (line.startsWith("diff ")) {
      inHunk = false;
    } else if (inHunk && line.startsWith("+")) {
      rows.push({ text: line.slice(1), number: newLine++ });
    } else if (inHunk && line.startsWith("-")) {
      rows.push({ text: line.slice(1), number: oldLine++ });
    } else if (inHunk && line.startsWith(" ")) {
      rows.push({ text: line.slice(1), number: newLine++ });
      oldLine++;
    }
  }
  if (foldAfter && rows.length > 0) {
    rows.push("fold");
  }
  return rows;
}
