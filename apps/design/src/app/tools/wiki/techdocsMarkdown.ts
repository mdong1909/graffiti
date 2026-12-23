import { headingIds } from "@graffiti/shared/markdown/headings.ts";

import { graffitiHref } from "../../shared/links.ts";
import { pageMarkdown, parseStorage, storageTreeToMarkdown, textOf } from "./storage.ts";
import type { StorageContext, StorageHeading, StorageNode } from "./storage.ts";

/**
 * TechDocs pages as Markdown, for Graffiti's Markdown renderer. Backstage builds each site with
 * MkDocs and Material; this reads the article it built and rewrites Material's markup into the
 * Confluence storage format's terms (a highlighted block becomes a `code` macro, an admonition
 * a callout, a collapsible block an `expand`), then converts it the way Confluence pages are
 * converted (`storage.ts`), so both get the same code views, diagrams, callouts and headings.
 * Posts from other sites (the news tool's public feeds) go through the same steps
 * (`htmlToMarkdown`).
 */

export interface TechDocsMarkdown {
  /** The page's first `<h1>`, or `fallbackTitle` without one. */
  title: string;
  /** The page as Markdown, its title as the `#` heading. */
  markdown: string;
  headings: Array<StorageHeading>;
  /** Where to edit the page's source, from Material's edit button. */
  editUrl: string | null;
}

export interface TechDocsOptions {
  /**
   * The page's address with `https://techdocs.invalid/wiki/` in place of Graffiti's, which its
   * relative links resolve against: `https://techdocs.invalid/wiki/default/component/x/Guide/`.
   */
  base: string;
  fallbackTitle: string;
}

/** Files a docs page links to that aren't pages: images, PDFs, downloads. */
const ASSET_PATH =
  /\.(png|jpe?g|gif|svg|webp|avif|ico|pdf|txt|csv|json|ya?ml|zip|tar|gz|mp4|webm)$/i;

/** The host `base` uses for Graffiti, so links are resolved without knowing Graffiti's own. */
const BASE_ORIGIN = "https://techdocs.invalid";

/**
 * Material's admonition types as the Confluence panel whose callout matches them by color:
 * Confluence's `info` is a note, its `note` a warning and its `warning` a caution. Unknown
 * types are plain quotes.
 */
const ADMONITIONS = new Map([
  ...["note", "abstract", "summary", "tldr", "info", "todo", "question", "help", "faq"].map(
    (type) => [type, "info"] as const,
  ),
  ...["tip", "hint", "important", "success", "check", "done"].map((type) => [type, "tip"] as const),
  ...["warning", "caution", "attention"].map((type) => [type, "note"] as const),
  ...["danger", "error", "failure", "fail", "missing", "bug"].map(
    (type) => [type, "warning"] as const,
  ),
]);

/** Elements dropped with everything inside them: page chrome, embeds and form controls. */
const DROPPED = new Set([
  "svg",
  "script",
  "style",
  "noscript",
  "template",
  "iframe",
  "object",
  "embed",
  "video",
  "audio",
  "canvas",
  "form",
  "button",
  "input",
  "select",
  "textarea",
  "nav",
]);

/** Sectioning elements that hold blocks, read as a `div`. */
const CONTAINERS = new Set([
  "article",
  "main",
  "header",
  "footer",
  "aside",
  "figure",
  "center",
  "address",
  "hgroup",
]);

/**
 * HTML elements MkDocs writes, kept as they are. Anything else is a tag written straight into
 * the Markdown, like `ssh <hostname>`: browsers hide it, but its author meant it to be read.
 */
const HTML = new Set([
  "a",
  "abbr",
  "b",
  "bdi",
  "bdo",
  "blockquote",
  "br",
  "caption",
  "cite",
  "code",
  "col",
  "colgroup",
  "data",
  "dd",
  "del",
  "details",
  "dfn",
  "div",
  "dl",
  "dt",
  "em",
  "figcaption",
  "font",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "i",
  "img",
  "ins",
  "kbd",
  "label",
  "li",
  "mark",
  "ol",
  "p",
  "picture",
  "pre",
  "q",
  "rp",
  "rt",
  "ruby",
  "s",
  "samp",
  "section",
  "small",
  "source",
  "span",
  "strike",
  "strong",
  "sub",
  "summary",
  "sup",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "time",
  "tr",
  "tt",
  "u",
  "ul",
  "var",
  "wbr",
]);

/** Fence languages that mean no language. */
const PLAIN_LANGUAGES = new Set(["text", "plaintext", "plain", "txt", "none", "nohighlight"]);

type Child = StorageNode | string;

function element(
  name: string,
  attributes: Record<string, string> = {},
  children: Array<Child> = [],
): StorageNode {
  return { name, attributes: new Map(Object.entries(attributes)), children };
}

function classes(node: StorageNode): Array<string> {
  return (node.attributes.get("class") ?? "").split(/\s+/).filter(Boolean);
}

function hasClass(node: StorageNode, name: string): boolean {
  return classes(node).includes(name);
}

function elementsOf(node: StorageNode): Array<StorageNode> {
  return node.children.filter((child): child is StorageNode => typeof child !== "string");
}

/** The first element inside `node`, at any depth, that `test` accepts. */
function findIn(node: StorageNode, test: (node: StorageNode) => boolean): StorageNode | undefined {
  for (const child of elementsOf(node)) {
    const found = test(child) ? child : findIn(child, test);
    if (found) {
      return found;
    }
  }
  return undefined;
}

function plain(text: string): string {
  return text.replaceAll(/[\s ]+/g, " ").trim();
}

/** The language a block names in a `language-*` class, on it or on its `<code>`. */
function fenceLanguage(...nodes: Array<StorageNode | undefined>): string {
  for (const node of nodes) {
    const name = node && classes(node).find((name) => name.startsWith("language-"));
    if (name) {
      const language = name.slice("language-".length).toLowerCase();
      return PLAIN_LANGUAGES.has(language) ? "" : language;
    }
  }
  return "";
}

/** A block's source: its `<code>`, without the line numbers a highlighted table puts beside it. */
function codeSource(node: StorageNode): Array<Child> {
  const cell = findIn(node, (child) => child.name === "td" && hasClass(child, "code")) ?? node;
  const code =
    findIn(cell, (child) => child.name === "code") ??
    findIn(cell, (child) => child.name === "pre") ??
    cell;
  return withoutLineNumbers(code.children);
}

function withoutLineNumbers(children: Array<Child>): Array<Child> {
  return children.flatMap((child): Array<Child> =>
    typeof child === "string"
      ? [child]
      : hasClass(child, "linenos") || hasClass(child, "lineno")
        ? []
        : [{ ...child, children: withoutLineNumbers(child.children) }],
  );
}

function macro(
  name: string,
  parameters: Record<string, string>,
  body: { rich?: Array<Child>; plain?: Array<Child> },
): StorageNode {
  return element("ac:structured-macro", { "ac:name": name }, [
    ...Object.entries(parameters)
      .filter(([, value]) => value)
      .map(([key, value]) => element("ac:parameter", { "ac:name": key }, [value])),
    ...(body.rich ? [element("ac:rich-text-body", {}, body.rich)] : []),
    ...(body.plain ? [element("ac:plain-text-body", {}, body.plain)] : []),
  ]);
}

function codeBlock(node: StorageNode): StorageNode {
  const code = findIn(node, (child) => child.name === "code");
  const language = fenceLanguage(node, code);
  const source = codeSource(node);
  return language === "mermaid" || hasClass(node, "mermaid") || (code && hasClass(code, "mermaid"))
    ? macro("mermaid", {}, { plain: source })
    : macro("code", { language }, { plain: source });
}

/**
 * Rewrites a built article's elements into storage-format terms, and keeps what `toMarkdown`
 * needs beside: the title (its first `<h1>`, taken out) and the edit button's link.
 */
class Adapter {
  title: string | null = null;
  editUrl: string | null = null;

  nodes(children: Array<Child>): Array<Child> {
    return children.flatMap((child) => (typeof child === "string" ? [child] : this.node(child)));
  }

  private node(node: StorageNode): Array<Child> {
    const { name } = node;
    if (DROPPED.has(name)) {
      return [];
    }
    if (name === "a") {
      return this.anchor(node);
    }
    if (/^h[1-6]$/.test(name)) {
      return this.heading(node);
    }
    if (name === "img") {
      return this.image(node);
    }
    if (name === "pre") {
      return [codeBlock(node)];
    }
    if (name === "div") {
      return this.div(node);
    }
    if (name === "details") {
      const summary = elementsOf(node).find((child) => child.name === "summary");
      const title = summary ? plain(textOf(element("span", {}, this.nodes(summary.children)))) : "";
      return [
        macro(
          "expand",
          { title },
          { rich: this.nodes(node.children.filter((child) => child !== summary)) },
        ),
      ];
    }
    if (name === "ul" && hasClass(node, "task-list")) {
      return [this.taskList(node)];
    }
    if (name === "dl") {
      // Each term in bold, its definitions after it.
      return [
        element(
          "div",
          {},
          elementsOf(node).flatMap((child) =>
            child.name === "dt"
              ? [element("p", {}, [element("strong", {}, this.nodes(child.children))])]
              : child.name === "dd"
                ? [element("div", {}, this.nodes(child.children))]
                : [],
          ),
        ),
      ];
    }
    if (name === "figcaption") {
      return [element("p", {}, [element("em", {}, this.nodes(node.children))])];
    }
    if (name === "kbd" || name === "samp") {
      return [element("code", {}, node.children)];
    }
    if (name === "sup" && findIn(node, (child) => hasClass(child, "footnote-ref"))) {
      // Footnote markers read as `[1]`; the notes themselves are listed at the end.
      return [`[${plain(textOf(node))}]`];
    }
    if (name === "aside" && hasClass(node, "md-source-file")) {
      return [];
    }
    if (CONTAINERS.has(name)) {
      return [element("div", {}, this.nodes(node.children))];
    }
    if (!HTML.has(name) && !name.includes(":")) {
      return [`<${name}>`, ...this.nodes(node.children)];
    }
    if (name.includes(":")) {
      // Storage's own elements mean something to its converter; built HTML has none.
      return this.nodes(node.children);
    }
    return [{ ...node, children: this.nodes(node.children) }];
  }

  private anchor(node: StorageNode): Array<Child> {
    if (hasClass(node, "md-content__button")) {
      if (node.attributes.get("title") === "Edit this page") {
        const href = node.attributes.get("href") ?? "";
        this.editUrl ??= /^https:\/\//.test(href) ? href : null;
      }
      return [];
    }
    if (hasClass(node, "headerlink") || hasClass(node, "footnote-backref")) {
      return [];
    }
    const children = this.nodes(node.children);
    const images = children.filter(
      (child) => typeof child !== "string" && child.name === "ac:image",
    );
    // An image wrapped in a link to itself (a lightbox) is just the image.
    if (images.length > 0 && !plain(textOf(element("span", {}, children)))) {
      return images;
    }
    return [{ ...node, children }];
  }

  private heading(node: StorageNode): Array<Child> {
    const level = Number(node.name[1]);
    if (level === 1 && this.title === null) {
      this.title = plain(textOf(element("span", {}, this.nodes(node.children))));
      return [];
    }
    // The title is the page's `#`, so the article's own headings move up a level, as wiki
    // pages' do; storage starts its `h1` a level below the title.
    return [
      {
        name: `h${Math.max(level - 1, 1)}`,
        attributes: node.attributes,
        children: this.nodes(node.children),
      },
    ];
  }

  private image(node: StorageNode): Array<Child> {
    const alt = node.attributes.get("alt") ?? "";
    if (["twemoji", "emojione", "emoji", "gemoji"].some((name) => hasClass(node, name))) {
      return alt ? [alt] : [];
    }
    const src = node.attributes.get("src");
    if (!src) {
      return [];
    }
    const attributes = {
      "ac:alt": alt,
      "ac:width": node.attributes.get("width") ?? "",
      "ac:height": node.attributes.get("height") ?? "",
    };
    return [element("ac:image", attributes, [element("ri:url", { "ri:value": src })])];
  }

  private div(node: StorageNode): Array<Child> {
    if (hasClass(node, "highlight") || hasClass(node, "mermaid")) {
      return [codeBlock(node)];
    }
    if (hasClass(node, "admonition")) {
      return [this.admonition(node)];
    }
    if (hasClass(node, "tabbed-set")) {
      return this.tabs(node);
    }
    return [element("div", {}, this.nodes(node.children))];
  }

  private admonition(node: StorageNode): StorageNode {
    const type = classes(node).find((name) => name !== "admonition") ?? "";
    const heading = elementsOf(node).find((child) => hasClass(child, "admonition-title"));
    const title = heading ? plain(textOf(element("span", {}, this.nodes(heading.children)))) : "";
    const panel = ADMONITIONS.get(type) ?? "panel";
    const body = this.nodes(node.children.filter((child) => child !== heading));
    // A callout says its kind; a title that only repeats it is left out.
    const shown = panel !== "panel" && title.toLowerCase() === type ? "" : title;
    return macro(panel, { title: shown }, { rich: body });
  }

  /** Content tabs, one after another, each under its label in bold. */
  private tabs(node: StorageNode): Array<Child> {
    const labels = findIn(node, (child) => hasClass(child, "tabbed-labels"));
    const content = findIn(node, (child) => hasClass(child, "tabbed-content"));
    if (labels && content) {
      const blocks = elementsOf(content).filter((child) => hasClass(child, "tabbed-block"));
      return elementsOf(labels).flatMap((label, index) => [
        element("p", {}, [element("strong", {}, this.nodes(label.children))]),
        ...this.nodes(blocks[index]?.children ?? []),
      ]);
    }
    // Older pymdownx: each label followed by its content.
    return elementsOf(node).flatMap((child) =>
      child.name === "label"
        ? [element("p", {}, [element("strong", {}, this.nodes(child.children))])]
        : hasClass(child, "tabbed-content")
          ? this.nodes(child.children)
          : [],
    );
  }

  private taskList(node: StorageNode): StorageNode {
    const items = elementsOf(node).filter((child) => child.name === "li");
    if (!items.every((item) => hasClass(item, "task-list-item"))) {
      return { ...node, children: this.nodes(node.children) };
    }
    return element(
      "ac:task-list",
      {},
      items.map((item) => {
        const control = elementsOf(item).find((child) => child.name === "label");
        const box = findIn(item, (child) => child.name === "input");
        const done = box?.attributes.has("checked") ?? false;
        return element("ac:task", {}, [
          element("ac:task-status", {}, [done ? "complete" : "incomplete"]),
          element(
            "ac:task-body",
            {},
            this.nodes(item.children.filter((child) => child !== control && child !== box)),
          ),
        ]);
      }),
    );
  }
}

/**
 * Graffiti's id for each heading MkDocs gave an id, in the order the converter numbers them, so
 * links to a section of this page land on it.
 */
function headingIdMap(root: StorageNode, title: string): Map<string, string> {
  const nextId = headingIds();
  nextId(title);
  const ids = new Map<string, string>();
  const visit = (node: StorageNode) => {
    for (const child of elementsOf(node)) {
      if (/^h[1-6]$/.test(child.name)) {
        const text = plain(textOf(child));
        if (text) {
          const id = nextId(text);
          const own = child.attributes.get("id");
          if (own && !ids.has(own)) {
            ids.set(own, id);
          }
        }
      } else {
        visit(child);
      }
    }
  };
  visit(root);
  return ids;
}

/**
 * Graffiti's id for a heading on another page from MkDocs': MkDocs keeps underscores and numbers
 * repeats `_1` where Graffiti uses `-` for both.
 */
function mkdocsId(id: string): string {
  return id.replaceAll(/[_-]+/g, "-");
}

/** Where a link or image on the page goes: a Graffiti page or file, an outside URL, or `null`. */
type ResolveUrl = (url: string, kind: "link" | "image") => string | null;

/** The converter's context for HTML from a site, which has no Confluence pages, people, or files. */
function siteContext(resolveUrl: ResolveUrl): StorageContext {
  return {
    pageId: "",
    spaceKey: "",
    pageHref: () => null,
    username: () => null,
    rewriteLink: graffitiHref,
    attachmentHref: () => "",
    resolveUrl,
  };
}

/**
 * Any site's article HTML as Markdown, read the way a TechDocs page is, for posts from other
 * sites. `resolveUrl` places every link and image: `null` keeps a link's text and drops an
 * image. The article's first `<h1>` is its title, which the page shows on its own, so it's left
 * out.
 */
export function htmlToMarkdown(html: string, resolveUrl: ResolveUrl): string {
  const root = element("#root", {}, new Adapter().nodes(parseStorage(html).children));
  return storageTreeToMarkdown(root, siteContext(resolveUrl)).markdown;
}

/** Converts the HTML inside a built TechDocs page's `<article>`. */
export function techdocsMarkdown(article: string, options: TechDocsOptions): TechDocsMarkdown {
  const adapter = new Adapter();
  const root = element("#root", {}, adapter.nodes(parseStorage(article).children));
  const title = adapter.title || options.fallbackTitle;
  const ids = headingIdMap(root, title);
  const base = new URL(options.base);

  const fragment = (hash: string): string | null => {
    const id = decodeURIComponent(hash.replace(/^#/, ""));
    // Footnote links point at notes listed further down the same page; their text is enough.
    if (!id || /^fn(ref)?:/.test(id)) {
      return null;
    }
    return `#${encodeURIComponent(ids.get(id) ?? mkdocsId(id))}`;
  };

  const resolveUrl: ResolveUrl = (href, kind) => {
    if (kind === "link" && href.startsWith("#")) {
      return fragment(href);
    }
    if (kind === "link" && /^mailto:/i.test(href)) {
      return href;
    }
    let url: URL;
    try {
      url = new URL(href, base);
    } catch {
      return null;
    }
    if (url.origin === BASE_ORIGIN) {
      if (!url.pathname.startsWith("/wiki/")) {
        return null;
      }
      const rest = url.pathname.slice("/wiki/".length);
      if (kind === "image" || ASSET_PATH.test(url.pathname)) {
        return `/api/wiki/${rest}`;
      }
      const path = url.pathname.replace(/(^|\/)index\.html$/, "$1");
      if (path === base.pathname && !url.search && url.hash) {
        return fragment(url.hash);
      }
      return `${path}${url.search}${url.hash ? (fragment(url.hash) ?? "") : ""}`;
    }
    if (kind === "image") {
      return url.protocol === "https:" ? url.href : null;
    }
    return url.protocol === "https:" || url.protocol === "http:" ? graffitiHref(url.href) : null;
  };

  const { markdown, headings } = storageTreeToMarkdown(root, { ...siteContext(resolveUrl), title });
  return {
    title,
    markdown: pageMarkdown(title, markdown),
    headings,
    editUrl: adapter.editUrl,
  };
}
