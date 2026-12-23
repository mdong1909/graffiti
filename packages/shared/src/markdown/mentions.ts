/**
 * Mentions of people and teams in Markdown: `:person[Name]{username="…"}` and
 * `:team[Name]{slug="…"}`, directives Graffiti's `<Markdown>` draws with their photo or mark and
 * their card (`PersonMention`, `TeamMention`). Confluence pages converted on the server mention
 * people this way, and so does the reference linker for a typed `~username` or `+team`, and the
 * editor's `@`. Where they aren't rendered (cfi), `plainMentions` makes them text again.
 */

import type { Nodes, PhrasingContent } from "mdast";

import { nodeText, phrasingToMarkdown, rewriteMarkdown, textNode } from "./markdownTree.ts";

const USERNAME = /^[\w.-]+$/;

/** Someone mentioned by name, as a node; `~username` text when the username can't go in a directive. */
export function personMentionNode(name: string, username: string): PhrasingContent {
  if (!USERNAME.test(username)) {
    return textNode(`~${username}`);
  }
  const label = name.replaceAll(/\s+/g, " ").trim();
  return {
    type: "textDirective",
    name: "person",
    attributes: { username },
    children: [textNode(label || `~${username}`)],
  };
}

/** Someone mentioned by name, as Markdown (`personMentionNode`). */
export function personMention(name: string, username: string): string {
  return phrasingToMarkdown([personMentionNode(name, username)]);
}

/** The username a `:person` directive names, lowercase, or null for any other node. */
export function directiveUsername(node: Nodes): string | null {
  if (node.type !== "textDirective" || node.name !== "person") {
    return null;
  }
  const username = node.attributes?.["username"];
  return username && USERNAME.test(username) ? username.toLowerCase() : null;
}

/**
 * The usernames of the people a Markdown text mentions with `:person` directives, lowercase, each
 * once, in the order written. Mentions in code don't count.
 */
export function mentionedUsernames(markdown: string): Array<string> {
  if (!markdown.includes(":person[")) {
    return [];
  }
  const usernames = new Set<string>();
  rewriteMarkdown(markdown, {
    node: (node) => {
      if (node.type !== "textDirective" || node.name !== "person") {
        return undefined;
      }
      const username = directiveUsername(node);
      if (username) {
        usernames.add(username);
      }
      return false;
    },
  });
  return [...usernames];
}

const SLUG = /^[\w.-]+$/;

/** A team mentioned by name, as a node; `+slug` text when the slug can't go in a directive. */
export function teamMentionNode(name: string, slug: string): PhrasingContent {
  if (!SLUG.test(slug)) {
    return textNode(`+${slug}`);
  }
  const label = name.replaceAll(/\s+/g, " ").trim();
  return {
    type: "textDirective",
    name: "team",
    attributes: { slug },
    children: [textNode(label || `+${slug}`)],
  };
}

/** A team mentioned by name, as Markdown (`teamMentionNode`). */
export function teamMention(name: string, slug: string): string {
  return phrasingToMarkdown([teamMentionNode(name, slug)]);
}

const SIGILS = { person: ["username", "~"], team: ["slug", "+"] } as const;

/**
 * Markdown with each mention as `Name (~username)` or `Name (+slug)`, or just `~username` or
 * `+slug` when that's its name. Everything else stays as written.
 */
export function plainMentions(markdown: string): string {
  if (!markdown.includes(":person[") && !markdown.includes(":team[")) {
    return markdown;
  }
  return rewriteMarkdown(markdown, {
    node: (node) => {
      if (node.type !== "textDirective" || (node.name !== "person" && node.name !== "team")) {
        return undefined;
      }
      const [attribute, sigil] = SIGILS[node.name];
      const id = node.attributes?.[attribute];
      if (!id) {
        return undefined;
      }
      const name = nodeText(node);
      const handle = `${sigil}${id}`;
      return phrasingToMarkdown([textNode(name === handle ? name : `${name} (${handle})`)]);
    },
  });
}
