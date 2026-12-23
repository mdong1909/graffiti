import {
  headingAnchor,
  headingIds,
  renderedHeadingText,
} from "@graffiti/shared/markdown/headings.ts";
import {
  markdownImage,
  markdownLink,
  markdownUrlTransform,
} from "@graffiti/shared/markdown/markdownLinks.ts";
import type { UrlTransform } from "@graffiti/shared/markdown/markdownLinks.ts";
/**
 * The words options `<Markdown>` renders with, apart from its plugins and islands. Words' renderer
 * drops raw HTML unless a tag is listed in `allowedHtml`, which this leaves empty, so text from a
 * definition, a transcript or an agent can't put markup on the page. It lets through collapsible
 * sections (`details` and `summary`), and with `tables`, table tags, with nothing but their spans. Words checks every link and image URL after
 * `urlTransform`, dropping unsafe schemes such as `javascript:`, and escapes the rest; with
 * `remoteContent: false` every image is dropped and only absolute web and mail links and in-page
 * anchors are kept, so the text makes the page fetch nothing (`markdownLinks.ts`).
 *
 * The server's HTML and the browser's first render both come from words' HTML renderer with these
 * options, so `markdownOptions.test.ts` renders hostile input through it.
 */
import type { Components, HtmlOptions, IslandData } from "@pierre/words/html";
import type { ReactiveIslands } from "@pierre/words/react";
import { createElement } from "react";
import type { ReactElement } from "react";

import { RedactedText } from "../RedactedSecret.tsx";
import { redactedComponents, restoreRedacted, restoreRedactedUrl } from "./redactedMarkdown.ts";

import classes from "./prose.module.css";

export function markdownOptions({
  compact,
  anchors,
  tables,
  remoteContent = true,
  redacted = false,
  urlTransform,
  rewriteHref,
}: {
  compact: boolean;
  anchors: boolean;
  tables: boolean;
  remoteContent?: boolean | undefined;
  redacted?: boolean | undefined;
  urlTransform?: UrlTransform | undefined;
  rewriteHref?: ((url: string) => string) | undefined;
}) {
  const elements = { a: markdownLink, img: markdownImage, blockquote: calloutBlockquote };
  const components: Components = anchors ? { ...elements, ...anchorComponents() } : elements;
  const transform = markdownUrlTransform({ remoteContent, urlTransform, rewriteHref });
  return {
    controls: !compact,
    lineNumbers: false,
    components: redacted ? redactedComponents(components) : components,
    allowedHtml: tables ? { ...DETAILS_HTML, ...TABLE_HTML } : DETAILS_HTML,
    urlTransform: redacted ? (url, key) => transform(restoreRedactedUrl(url), key) : transform,
  } satisfies HtmlOptions;
}

/**
 * The islands to render. With `remoteContent: false` each one draws only its label, as text: an
 * island is the app's own component and can fetch whatever the text's attributes ask for, but a
 * directive the app's server wrote (a mention, a link preview) should still read as its words,
 * not as `:person[Ana]{username="ana"}`.
 */
export function renderedIslands(
  islands: ReactiveIslands | undefined,
  remoteContent: boolean,
): ReactiveIslands | undefined {
  if (remoteContent || !islands) {
    return islands;
  }
  let labels = LABEL_ISLANDS.get(islands);
  if (!labels) {
    labels = Object.fromEntries(
      Object.entries(islands).map(([name, island]) => [
        name,
        { ...(island.inline !== undefined && { inline: island.inline }), render: labelOnly },
      ]),
    );
    LABEL_ISLANDS.set(islands, labels);
  }
  return labels;
}

/** Label-only islands for each app's islands, so words sees the same object on every render. */
const LABEL_ISLANDS = new WeakMap<ReactiveIslands, ReactiveIslands>();

function labelOnly({ label }: IslandData): ReactElement | null {
  return typeof label === "string"
    ? createElement(RedactedText, { text: restoreRedacted(label) })
    : null;
}

/** Table tags, keeping only their spans. */
/**
 * Collapsible sections, as agents write them and as Confluence's expand macro converts: neither
 * tag can load anything or run script, and `open` is the only attribute kept.
 */
const DETAILS_HTML = {
  details: ["open"],
  summary: [],
};

const TABLE_HTML = {
  table: [],
  thead: [],
  tbody: [],
  tr: [],
  th: ["colspan", "rowspan"],
  td: ["colspan", "rowspan"],
};

/** Element hooks giving headings ids from their text, in document order, and links to them. */
function anchorComponents(): Components {
  const nextId = headingIds();
  const withId = (html: string) => {
    const id = nextId(renderedHeadingText(html));
    return html
      .replace(/^<(h[1-6])/, `<$1 id="${id}"`)
      .replace(/<\/(h[1-6])>\s*$/, `${headingAnchor(id)}</$1>`);
  };
  return { h1: withId, h2: withId, h3: withId, h4: withId, h5: withId, h6: withId };
}

const CALLOUT_LABELS = new Map([
  ["NOTE", "Note"],
  ["TIP", "Tip"],
  ["IMPORTANT", "Important"],
  ["WARNING", "Warning"],
  ["CAUTION", "Caution"],
]);

/** `[!KIND] Title`, ending its paragraph or followed by more of it on the next line. */
const CALLOUT_MARKER =
  /^<blockquote[^>]*>\s*<p[^>]*>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*([^\n<]*?)[ \t]*(\n|<br ?\/?>\n?|<\/p>)/;

/**
 * A quote that starts with an alert marker, as a callout: its kind in `data-callout`, and the
 * marker replaced by a title. The title is text words has already escaped.
 */
function calloutBlockquote(html: string): string {
  return html.replace(CALLOUT_MARKER, (_match, kind: string, title: string, end: string) => {
    const heading = `<p data-markdown="p" class="${classes.calloutTitle}">${title || CALLOUT_LABELS.get(kind)}</p>`;
    const open = `<blockquote class="${classes.callout}" data-callout="${kind.toLowerCase()}">`;
    return `${open}${heading}${end === "</p>" ? "" : '<p data-markdown="p">'}`;
  });
}
