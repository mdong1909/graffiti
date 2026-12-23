import { pageNonce } from "@graffiti/client/csp/nonce.ts";
import { DIAGRAM_LANGUAGES } from "@graffiti/shared/markdown/diagrams.ts";
import { redactedTextParts } from "@graffiti/shared/redaction.ts";
import type { CodeThemePair } from "@graffiti/shared/theme/appearance.ts";
import {
  FileRenderer,
  createCoreStyleElement,
  createStyleElement,
  createThemeStyleElement,
  wrapThemeCSS,
} from "@pierre/diffs";
import { renderHTML } from "@pierre/diffs/ssr";
import type { PluginConfig } from "@pierre/words/react";

import { redactedSecretHtml } from "../redactedSecret.ts";
import { MAX_LINES, codeChrome, codeHeight } from "./codeChrome.ts";
import { fileIconHtml } from "./codeIcons.ts";
import { PIERRE_HIGHLIGHTER } from "./codeThemes.ts";
import { CODE_CSS, PIERRE_THEMES, firstLineWidth, gutterCss } from "./pierre.ts";
import { restoreRedacted } from "./redactedMarkdown.ts";

import classes from "./pierre.module.css";

/**
 * Markdown fences as `<CodeBlock>`s, drawn on the server through Pierre.
 *
 * Words' renderers turn each fence into a placeholder (`data-graffiti-code`). On the server it
 * holds what the block will look like: its frame, the header or corner with the icon and label,
 * and Pierre's own server render of the code in a declarative shadow root, so the page's HTML has
 * the code, highlighted, before any script runs. `<Markdown>` then mounts a `<CodeBlock>` into each
 * placeholder (`<CodeFences>`), which takes over once Pierre has drawn it.
 *
 * The browser never draws Pierre here, so its build leaves Pierre out of this module: `<CodeFences>`
 * loads `<CodeBlock>`, which brings Pierre, only for a page with a fence.
 *
 * Pierre renders synchronously only once its highlighter has loaded, so a middleware awaits
 * `preloadCodeHighlighter` (`codeServer.ts`) before pages render. Without it, or in the browser,
 * the placeholder holds the code as plain text instead.
 *
 * In the browser the first render must match the server's HTML for hydration, but the browser
 * can't render Pierre synchronously, and a declarative shadow root never shows up in `innerHTML`.
 * So while hydrating, a fence's HTML is the server's own placeholder, read back from the page.
 *
 * Mermaid fences are diagrams (`diagrams.ts`), drawn in the browser: the placeholder holds the
 * fence's code, as any fence's does, until `<DiagramBlock>` draws the diagram over it.
 */

/** A fence's props for `<CodeBlock>` or `<DiagramBlock>`, by its placeholder's key. */
export type CodeFence = {
  contents: string;
  lang?: string | undefined;
  name?: string | undefined;
  title?: string | undefined;
};

/** Whether a fence is drawn by `<DiagramBlock>` rather than `<CodeBlock>`. */
export function isDiagramFence(fence: CodeFence): boolean {
  return fence.lang !== undefined && DIAGRAM_LANGUAGES.has(fence.lang);
}

/**
 * What the server draws through Pierre: a fence of up to so many lines, and in one Markdown text
 * up to so many fences and characters of code. Each carries Pierre's own CSS (about 35 KB) and
 * markup many times its code, so the rest are drawn plain until the browser takes them over.
 */
const MAX_SERVER_LINES = 500;
const MAX_SERVER_FENCES = 20;
const MAX_SERVER_LENGTH = 100_000;

/** A file name or path, as a fence's bare word or title names one. */
const FILE_NAME = /^[\w./-]+\.\w+$/;

/** `title=` and `filename=` or `file=` in a fence's info string, quoted or not. */
const TITLE_ATTRIBUTE = /(?:^|\s)title=(?:"([^"]*)"|'([^']*)'|(\S+))/;
const FILE_ATTRIBUTE = /(?:^|\s)(?:filename|file)=(?:"([^"]*)"|'([^']*)'|(\S+))/;

/** The value an attribute's pattern finds in a fence's info string. */
function fenceAttribute(meta: string, attribute: RegExp): string | undefined {
  const match = attribute.exec(meta);
  return (match?.[1] ?? match?.[2] ?? match?.[3])?.trim() || undefined;
}

/**
 * A fence's file name and title from its info string. `filename=a.ts`, `file=a.ts`, a bare
 * `a.ts`, and a `title=` that is a file path name the file, which picks the language when the
 * fence names none; any other `title=` is a label.
 */
export function fenceNames(meta: string): Pick<CodeFence, "name" | "title"> {
  const title = fenceAttribute(meta, TITLE_ATTRIBUTE);
  const name =
    fenceAttribute(meta, FILE_ATTRIBUTE) ??
    (title && FILE_NAME.test(title) ? title : undefined) ??
    meta.split(/\s+/).find((word) => !word.includes("=") && FILE_NAME.test(word));
  return {
    ...(name !== undefined && { name }),
    ...(title !== undefined && title !== name && { title }),
  };
}

/**
 * The language names a Markdown text's fences use, for words' renderers to claim, as one string
 * (space-separated) so a render whose fences use the same languages makes the same plugins.
 */
export function fenceLanguages(markdown: string): string {
  const languages = new Set(["text"]);
  for (const [, language] of markdown.matchAll(/^ {0,3}(?:`{3,}|~{3,})[ \t]*([^\s`{]+)/gm)) {
    if (language) {
      languages.add(language);
    }
  }
  return [...languages].join(" ");
}

/** A short, stable key for a fence, the same on the server and in the browser. */
export function fenceKey(language: string, meta: string, code: string): string {
  let hash = 0x81_1c_9d_c5;
  for (const char of `${language}\n${meta}\n${code}`) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01_00_01_93);
  }
  return (hash >>> 0).toString(36);
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Code as HTML, with a bar for each secret removed from it. */
function plainCodeHtml(contents: string): string {
  return redactedTextParts(contents)
    .map((part) => ("secret" in part ? redactedSecretHtml(part.secret) : escapeHtml(part.text)))
    .join("");
}

/**
 * Pierre's server render of a fence in the person's code themes, or undefined when its highlighter
 * or themes haven't loaded.
 */
function pierreHtml(
  file: { name: string; contents: string },
  numbers: boolean,
  lines: number,
  themes: CodeThemePair,
) {
  const renderer = new FileRenderer({
    theme: themes,
    themeType: "system",
    preferredHighlighter: PIERRE_HIGHLIGHTER,
    disableFileHeader: true,
    disableLineNumbers: !numbers,
    overflow: "scroll",
    useTokenTransformer: false,
    headerRenderMode: "default",
  });
  const result = renderer.renderFile(file);
  if (!result) {
    return undefined;
  }
  const code = renderer.renderFullAST(result);
  code.properties["data-dehydrated"] = "";
  const styles = [
    createCoreStyleElement(),
    createThemeStyleElement(wrapThemeCSS(result.themeStyles, result.baseThemeType ?? "system")),
    createStyleElement(`${CODE_CSS}\n${gutterCss(lines)}`),
  ];
  // A declarative shadow root can't adopt a stylesheet, so these stay `<style>` elements, with the
  // request's nonce for a policy without 'unsafe-inline'. Fences are drawn for each request.
  const nonce = pageNonce();
  if (nonce) {
    for (const style of styles) {
      style.properties.nonce = nonce;
    }
  }
  const shadow = renderHTML([...styles, code]);
  return `<diffs-container><template shadowrootmode="open">${shadow}</template></diffs-container>`;
}

/**
 * The HTML a fence renders before `<CodeBlock>` or `<DiagramBlock>` takes over. `plain` leaves
 * Pierre out on the server too.
 */
export function fenceHtml(
  key: string,
  fence: CodeFence,
  server: boolean,
  themes: CodeThemePair = PIERRE_THEMES,
  plain = false,
): string {
  const chrome = codeChrome(fence);
  const contents = fence.contents.replace(/\n$/, "");
  const label = chrome.label ? escapeHtml(chrome.label) : "";
  const icon = chrome.icon && label ? fileIconHtml(chrome.file, classes.icon ?? "") : "";
  // Room for the buttons `<CodeBlock>` adds (Find on long code, Copy, then Download for a file),
  // so nothing moves.
  const buttons = `<span style="width: ${(chrome.find ? 28 : 0) + 22 + (chrome.download ? 28 : 0)}px; height: 22px"></span>`;
  const caption = chrome.caption
    ? `<span class="${classes.caption}">${escapeHtml(chrome.caption)}</span>`
    : "";
  const chromeHtml = chrome.header
    ? `<div class="${classes.header} ${classes.chrome}">${icon}<span class="${chrome.mono ? `${classes.label} ${classes.path}` : classes.label}">${label}</span>${caption}<span style="flex: 1"></span>${buttons}</div>`
    : `<div class="${classes.corner} ${classes.chrome}"><span class="${classes.firstLine}" style="width: ${firstLineWidth(contents, chrome.numbers, chrome.lines)}"></span><div class="${classes.controls}">${icon}${label ? `<span class="${classes.label}">${label}</span>` : ""}${buttons}</div></div>`;
  // Only the server draws Pierre's markup, and the dead branch keeps Pierre out of the browser's
  // Markdown, which loads it with `<CodeBlock>` once a page has a fence.
  const pierre =
    import.meta.env.SSR && server && !plain && chrome.lines <= MAX_SERVER_LINES
      ? pierreHtml({ name: chrome.file, contents }, chrome.numbers, chrome.lines, themes)
      : undefined;
  const code =
    pierre ?? `<pre class="${classes.plain}"><code>${plainCodeHtml(contents)}</code></pre>`;
  const body = chrome.long
    ? `<div class="${classes.clipped}" style="height: ${codeHeight(MAX_LINES)}">${code}</div>`
    : code;
  return `<div class="${classes.fence}" data-graffiti-code="${key}"${server ? " data-ssr" : ""}><div data-fence-static><div class="${classes.pierre} ${classes.frame}">${chromeHtml}${body}</div></div></div>`;
}

/** Text without what a list or a quote puts before each line, which a fence's code doesn't have. */
function unindented(text: string): string {
  return text.replaceAll(/^[ \t>]+/gm, "");
}

/**
 * Which fences of `text` the server draws through Pierre: the first ones that fit. Words draws a
 * repeated fence once and writes it again wherever it's repeated, so it counts as many times as
 * `text` has it. A fence asked about again gets the same answer.
 */
function pierreBudget(text: string): (key: string, code: string) => boolean {
  let source: string | undefined;
  const drawn = new Set<string>();
  let count = 0;
  let length = 0;
  return (key, code) => {
    if (drawn.has(key) || count === MAX_SERVER_FENCES) {
      return drawn.has(key);
    }
    source ??= unindented(text);
    const body = `\n${unindented(code)}`;
    const times = Math.max(
      1,
      source.split(`${body}\`\`\``).length - 1,
      source.split(`${body}~~~`).length - 1,
    );
    if (count + times > MAX_SERVER_FENCES || length + times * code.length > MAX_SERVER_LENGTH) {
      return false;
    }
    count += times;
    length += times * code.length;
    drawn.add(key);
    return true;
  };
}

/**
 * Words' renderers for one `<Markdown>`'s fences, recording each fence's props in `fences` for
 * `<CodeFences>` to mount. `languages` are the ones its text uses (`fenceLanguages`), since words
 * matches renderers by exact name. Words draws every fence again when its plugins change, so keep
 * them the same while the languages are. The server draws code in `themes`, the person's, and
 * passes the `text`, which says how many fences it has to draw.
 */
export function codeFencePlugins(
  languages: string,
  fences: Map<string, CodeFence>,
  themes: CodeThemePair = PIERRE_THEMES,
  text = "",
): PluginConfig {
  const fits = pierreBudget(text);
  return {
    renderers: [
      {
        language: languages.split(" "),
        frame: false,
        render: ({ code: written, language, meta: info, isIncomplete }) => {
          if (isIncomplete) {
            return null;
          }
          const code = restoreRedacted(written);
          const meta = restoreRedacted(info);
          const key = fenceKey(language, meta, code);
          const fence: CodeFence = {
            contents: code,
            lang: language === "text" ? undefined : language,
            ...fenceNames(meta),
          };
          fences.set(key, fence);
          if (typeof document === "undefined") {
            return fenceHtml(key, fence, true, themes, !fits(key, written));
          }
          // Hydrating: the server's placeholder as the page has it, so React finds what it drew.
          const drawn = document.querySelector<HTMLElement>(
            `[data-graffiti-code="${key}"][data-ssr]`,
          );
          return drawn?.outerHTML ?? fenceHtml(key, fence, false);
        },
      },
    ],
  };
}
