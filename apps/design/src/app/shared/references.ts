/**
 * References people type in prose, turned into links: every kind in `REFERENCE_KINDS` that reads
 * inside a sentence, with the same patterns the editor and search read with. That's Jira issues
 * (`RM-2974`), GitLab merge requests and issues (`cloudflare/graffiti!12`), people (`~gregor`,
 * drawn with their photo and name and linking to `/~gregor`; see `mentions.ts`), and teams
 * (`+workers`, when the caller says which exist). Company emoji (`:party-cloud:`) are read in the
 * same pass, drawn as the image when the caller says which exist. It runs on the server, where Markdown
 * is produced and Jira issues' titles and teams can be looked up, so its parser stays out of
 * the browser; the links it writes are left alone after.
 *
 * It parses the Markdown and rewrites only its prose (`rewriteMarkdown`), never code (fenced or
 * inline), existing links, autolinks, URLs or directives, and leaves everything it doesn't
 * rewrite exactly as written. One exception: bare links to things that have previews (`linkPreview`) become directives:
 * a GitHub pull request, issue or repository becomes `:github`, drawn with its title and state,
 * and a wiki page (Confluence, TechDocs, or Graffiti's own `/wiki/` link) becomes `:wiki`, drawn
 * with its title and space. See `docs/inline-references.md`.
 */

import {
  nodeText,
  phrasingToMarkdown,
  rewriteMarkdown,
  textNode,
} from "@graffiti/shared/markdown/markdownTree.ts";
import {
  directiveUsername,
  personMention,
  teamMention,
} from "@graffiti/shared/markdown/mentions.ts";
import { referenceReader } from "@graffiti/shared/markdown/references.ts";
import type { ReferenceKind, ReferenceMatch } from "@graffiti/shared/markdown/references.ts";
import type { Link, Nodes, PhrasingContent } from "mdast";

import { isEmojiName } from "./emoji-name.ts";
import { formatGitHubItemId, parseGitHubItemUrl } from "./github.ts";
import { isWikiHref, wikiLinkPreview } from "./links.ts";
import type { WikiHref } from "./links.ts";
import { jiraIssueUrl } from "./reference-keys.ts";
import { REFERENCE_KINDS } from "./reference-kinds.ts";
import type { RecognizedReference } from "./reference-kinds.ts";

/** What's known about a Jira issue, to say on its link. */
export interface IssueSummary {
  summary: string;
  status: string;
  type: string;
}

/** A company emoji's images, to draw `:name:` with. */
export interface InlineEmoji {
  src: string;
  /** An animation's first frame, for people who ask for less motion. */
  stillSrc: string | null;
}

export interface ReferenceOptions {
  /**
   * Keys looked up already. `null` is one Jira has no issue for (a chipset's `LBG-1`), which stays
   * text, written so a later pass won't link it either. A key that isn't here still links,
   * without a title.
   */
  issues?: ReadonlyMap<string, IssueSummary | null> | undefined;
  /**
   * Teams that exist, by lowercase slug, so `+slug` can link to their page. Without it no
   * `+word` is linked: too much prose starts with a plus to guess.
   */
  teams?: ReadonlySet<string> | undefined;
  /**
   * Company emoji by every name they answer to, so `:name:` can be drawn as the image. Without
   * it no `:name:` is touched: most aren't company emoji.
   */
  emoji?: ReadonlyMap<string, InlineEmoji>;
}

/**
 * A company emoji's `:name:`. It goes nowhere, so only the linker reads it, beside the kinds, so
 * prose is read in one pass and an emoji's name is never read as a reference too.
 */
const EMOJI: ReferenceKind<RecognizedReference> = {
  name: "emoji",
  typed: {
    before: String.raw`(?<![\w:\\])`,
    pattern: String.raw`:(?<name>[a-z0-9]+(?:[-_][a-z0-9]+)*):`,
    after: String.raw`(?![\w:])`,
    read: ({ name }, text) =>
      name
        ? {
            kind: "emoji",
            key: `emoji:${name}`,
            label: text,
            subtitle: "Emoji",
            href: text,
            attrs: { name },
          }
        : null,
  },
};

const prose = referenceReader([...REFERENCE_KINDS, EMOJI]);

/** Every reference in a Markdown text's prose (`rewriteMarkdown`), as written. */
function proseReferences(markdown: string): Array<ReferenceMatch<RecognizedReference>> {
  const found: Array<ReferenceMatch<RecognizedReference>> = [];
  eachProse(markdown, (text) => found.push(...prose.scan(text)));
  return found;
}

/** Calls `prose` on every run of prose in some Markdown (`rewriteMarkdown`), as written. */
function eachProse(markdown: string, prose: (text: string) => void): void {
  rewriteMarkdown(markdown, {
    prose: (text) => {
      prose(text);
      return text;
    },
  });
}

/** A link as Markdown, its label escaped and its title quoted. */
function link(label: string, url: string, title?: string): string {
  const node: Link = { type: "link", url, title: title ?? null, children: [textNode(label)] };
  return phrasingToMarkdown([node]);
}

/** What a Jira issue's link says on hover: its title, type and status. */
export function issueTitle(issue: IssueSummary): string {
  return `${issue.summary} (${issue.type}, ${issue.status})`;
}

/** A reference as a Markdown link or directive, or as it was when it isn't one. */
function referenceLink(
  { text, reference }: ReferenceMatch<RecognizedReference>,
  options: ReferenceOptions,
): string {
  const { attrs } = reference;
  switch (reference.kind) {
    case "jira": {
      const issue = options.issues?.get(text);
      if (issue === null) {
        return text.replace("-", String.raw`\-`);
      }
      return issueLink(text, issue);
    }
    case "person":
      // Drawn with their photo and name once People says it (`PersonMention`).
      return attrs.username ? personMention(text, attrs.username) : text;
    case "team":
      // Drawn with its mark and name once Graffiti has the team (`TeamMention`).
      return attrs.slug && options.teams?.has(attrs.slug) ? teamMention(text, attrs.slug) : text;
    case "emoji": {
      const images = attrs.name ? options.emoji?.get(attrs.name) : undefined;
      return images && attrs.name ? emojiDirective(attrs.name, images) : text;
    }
    default:
      return link(text, reference.href);
  }
}

/** What the `:emoji` directive carries: the name as written, and the images. */
type EmojiDirectiveAttributes = {
  name: string;
  src: string;
  still?: string;
};

/** `:name:` as the directive that draws the company emoji (`InlineEmoji` in the browser). */
function emojiDirective(name: string, images: InlineEmoji): string {
  const attributes: EmojiDirectiveAttributes = { name, src: images.src };
  if (images.stillSrc) {
    attributes.still = images.stillSrc;
  }
  return phrasingToMarkdown([
    { type: "textDirective", name: "emoji", attributes, children: [textNode(`:${name}:`)] },
  ]);
}

/** A Markdown link to a Jira issue, titled with what it is when that's known. */
export function issueLink(key: string, issue?: IssueSummary): string {
  return link(key, jiraIssueUrl(key), issue && issueTitle(issue));
}

/**
 * A bare link (`https://…`, `<https://…>`, or `[https://…](https://…)`) to something with a
 * preview, as the directive that draws it (`linkPreview`). Links someone gave words of their own
 * stay as they are.
 */
function bareLinkPreview(node: Nodes): string | undefined {
  if (node.type !== "link" || nodeText(node) !== node.url) {
    return undefined;
  }
  const preview = linkPreview(node.url);
  return preview && phrasingToMarkdown([preview]);
}

/**
 * The preview for a link: a GitHub pull request, issue or repository as `:github`, drawn with
 * its title and state (`GitHubLink`), or a wiki page as `:wiki`, drawn with its title and space
 * (`WikiLink`). Other links, including other GitHub and wiki links, have none.
 */
function linkPreview(url: string): PhrasingContent | undefined {
  const item = parseGitHubItemUrl(url);
  if (item) {
    const id = formatGitHubItemId(item);
    return {
      type: "textDirective",
      name: "github",
      attributes: { ref: id },
      children: [textNode(id)],
    };
  }
  const wiki = wikiLinkPreview(url);
  if (!wiki) {
    return undefined;
  }
  return {
    type: "textDirective",
    name: "wiki",
    attributes: { ref: wiki.id, href: wiki.href },
    children: [textNode(wiki.label)],
  };
}

/** Markdown with the references in its prose turned into links, and bare links into previews. */
export function linkReferences(markdown: string, options: ReferenceOptions = {}): string {
  return rewriteMarkdown(markdown, {
    prose: (text) => {
      let out = "";
      let last = 0;
      for (const match of prose.scan(text)) {
        out += text.slice(last, match.index) + referenceLink(match, options);
        last = match.index + match.text.length;
      }
      return out + text.slice(last);
    },
    node: bareLinkPreview,
  });
}

/** The Jira issue keys mentioned in a Markdown text's prose, each once. */
export function issueKeys(markdown: string): Array<string> {
  return unique(
    proseReferences(markdown).flatMap(({ text, reference }) =>
      reference.kind === "jira" ? [text] : [],
    ),
  );
}

/** Every `:name:` in a Markdown text's prose that could be a company emoji, each once. */
export function emojiMentions(markdown: string): Array<string> {
  return unique(
    proseReferences(markdown).flatMap(({ reference }) =>
      reference.kind === "emoji" && reference.attrs.name && isEmojiName(reference.attrs.name)
        ? [reference.attrs.name]
        : [],
    ),
  );
}

function unique(values: ReadonlyArray<string>): Array<string> {
  return [...new Set(values)];
}

/**
 * Everyone a Markdown text mentions, by username, lowercase, each once in the order written: a
 * typed `~username` in its prose, and a `:person[Name]{username="…"}` from the editor's `@` or
 * the reference linker. Mentions in code and links don't count.
 */
export function personMentions(markdown: string): Array<string> {
  const usernames = new Set<string>();
  const add = (username: string) => usernames.add(username.toLowerCase());
  rewriteMarkdown(markdown, {
    prose: (text) => {
      for (const { reference } of prose.scan(text)) {
        if (reference.kind === "person" && reference.attrs.username) {
          add(reference.attrs.username);
        }
      }
      return text;
    },
    node: (node) => {
      if (node.type !== "textDirective" || node.name !== "person") {
        return undefined;
      }
      const username = directiveUsername(node);
      if (username) {
        add(username);
      }
      return false;
    },
  });
  return [...usernames];
}

/** Every `+word` in a Markdown text's prose that could be a team, lowercase, each once. */
export function teamMentions(markdown: string): Array<string> {
  return unique(
    proseReferences(markdown).flatMap(({ reference }) =>
      reference.kind === "team" && reference.attrs.slug ? [reference.attrs.slug] : [],
    ),
  );
}

/** Everything in some Markdown that Graffiti draws as a card, each once, as `cardReferences` finds it. */
export interface CardReferences {
  /** Usernames, lowercase. */
  person: Array<string>;
  /** Team slugs, lowercase. */
  team: Array<string>;
  /** Wiki pages by id (`pages/12/`), with the Graffiti page each links to. */
  wiki: Array<{ id: string; href: WikiHref }>;
  /** GitHub pull requests, issues and repositories by id (`owner/name#12`). */
  github: Array<string>;
}

const directiveAttribute = (node: Nodes, name: string): string | null => {
  const value = node.type === "textDirective" ? node.attributes?.[name] : undefined;
  return typeof value === "string" && value !== "" ? value : null;
};

/**
 * What a Markdown text names that has a card: people and teams, typed (`~gregor`, `+workers`) or
 * as the directives the linker and the editor write, and wiki pages and GitHub items, as `:wiki`
 * and `:github` directives or bare links to them. Code and link text don't count. A `+word` may
 * not be a team; the caller reads each one and keeps those that exist.
 */
export function cardReferences(markdown: string): CardReferences {
  const person = new Set<string>();
  const team = new Set<string>();
  const wiki = new Map<string, WikiHref>();
  const github = new Set<string>();
  const addPreview = (preview: PhrasingContent | undefined) => {
    if (preview) {
      addDirective(preview);
    }
  };
  const addDirective = (node: Nodes) => {
    if (node.type !== "textDirective") {
      return;
    }
    const ref = directiveAttribute(node, "ref");
    if (node.name === "person") {
      const username = directiveAttribute(node, "username");
      if (username && /^[\w.-]+$/.test(username)) {
        person.add(username.toLowerCase());
      }
    } else if (node.name === "team") {
      const slug = directiveAttribute(node, "slug");
      if (slug && /^[\w.-]+$/.test(slug)) {
        team.add(slug.toLowerCase());
      }
    } else if (node.name === "wiki" && ref) {
      const href = directiveAttribute(node, "href");
      wiki.set(ref, href && isWikiHref(href) ? href : `/wiki/${ref}`);
    } else if (node.name === "github" && ref) {
      github.add(ref);
    }
  };
  rewriteMarkdown(markdown, {
    prose: (text) => {
      for (const { reference } of prose.scan(text)) {
        if (reference.kind === "person" && reference.attrs.username) {
          person.add(reference.attrs.username.toLowerCase());
        } else if (reference.kind === "team" && reference.attrs.slug) {
          team.add(reference.attrs.slug.toLowerCase());
        }
      }
      return text;
    },
    node: (node) => {
      if (node.type === "textDirective") {
        addDirective(node);
        return false;
      }
      if (node.type === "link" && nodeText(node) === node.url) {
        addPreview(linkPreview(node.url));
      }
      return undefined;
    },
  });
  return {
    person: [...person],
    team: [...team],
    wiki: [...wiki].map(([id, href]) => ({ id, href })),
    github: [...github],
  };
}
